import assert from 'node:assert/strict';
import test from 'node:test';
import {
    createExample, createSession, createTypeExample, createTypePreview, instantiateWidgetType,
    validateDefinition, validateWidgetType
} from '../apps/weaver-runtime.js';

test('widget type validation rejects malformed or wrongly typed templates before installation', () => {
    const changes = [
        t => { t.version = 2; },
        t => { t.id = 'output'; },
        t => { t.base = 'unknown'; },
        t => { t.base = 'heading'; },
        t => { t.value = 'unused caption'; },
        t => { t.label = 'Add {{missing}}'; },
        t => { t.label = 'Add {{step'; },
        t => { t.parameters[0].name = 'self'; },
        t => t.parameters.push({ ...t.parameters[0] }),
        t => { t.parameters[1].default = '1.5'; },
        t => { t.program[0].target = '{{step}}'; },
        t => { t.program[0].target = '{{self}}'; },
        t => { t.program[0].target = 'prefix-{{total}}'; },
        t => { t.program[0].value = '{{total}}'; },
        t => { t.program = [{ op: 'go', page: '{{total}}' }]; },
        t => { t.program[0].op = 'unknown'; }
    ];
    for (const change of changes) {
        const type = createTypeExample();
        change(type);
        const before = structuredClone(type);
        assert.throws(() => validateWidgetType(type));
        assert.deepEqual(type, before);
    }
});

test('bindings are typed strings and substitutions preserve literal parameter content', () => {
    const type = {
        version: 1, id: 'echo-input', title: 'Echo input', base: 'input',
        label: 'Echo {{caption}}', value: '{{caption}}',
        parameters: [{ name: 'caption', kind: 'text' }, { name: 'out', kind: 'widget' }],
        program: [
            { op: 'set', target: '{{out}}', value: '{{caption}} from {{self}}' },
            { op: 'copy', source: '{{out}}', target: '{{self}}' }
        ]
    };
    assert.throws(() => instantiateWidgetType(type, 'sender'), /caption/);
    const args = { caption: '{{out}}', out: 'result' };
    assert.throws(() => instantiateWidgetType(type, 'sender', { ...args, unknown: 'value' }), /unknown/);
    assert.throws(() => instantiateWidgetType(type, 'sender', { ...args, out: 3 }), /lowercase/);
    assert.throws(() => instantiateWidgetType(type, 'sender', { ...args, caption: 'A'.repeat(100) }), /100 characters/);
    const sender = instantiateWidgetType(type, 'sender', args);
    assert.equal(sender.value, '{{out}}');
    assert.equal(sender.label, 'Echo {{out}}');
    assert.deepEqual(sender.program, [
        { op: 'set', target: 'result', value: '{{out}} from sender' },
        { op: 'copy', source: 'result', target: 'sender' }
    ]);
    const draft = createExample();
    draft.pages[0].widgets.push(sender);
    const run = createSession(draft);
    run.dispatch('sender', 'sent');
    assert.equal(run.values.sender, '{{out}} from sender');
    assert.equal(run.values.result, run.values.sender);
});

test('instances keep distinct template snapshots and concrete edits across JSON round trips', () => {
    const type = createTypeExample();
    const project = createExample();
    const output = project.pages[0].widgets[2];
    output.value = '9007199254740993';
    const first = instantiateWidgetType(type, 'first', { total: output.id });
    type.title = 'Revision two';
    type.parameters[1].default = '-2';
    const second = instantiateWidgetType(type, 'second', { total: output.id });
    project.pages[0].widgets.push(first, second);
    first.label = 'Independent label';
    first.program[0].value = '3';
    const saved = validateDefinition(JSON.parse(JSON.stringify(project)));
    const [copy, revision] = saved.pages[0].widgets.slice(-2);
    assert.equal(copy.template.title, 'Counter up');
    assert.equal(copy.label, 'Independent label');
    assert.equal(copy.bindings.step, '1');
    assert.equal(revision.template.title, 'Revision two');
    assert.equal(revision.bindings.step, '-2');
    assert.notEqual(copy.template.parameters, first.template.parameters);
    const run = createSession(saved);
    run.dispatch('first');
    assert.equal(run.values.result, '9007199254740996');
    run.dispatch('second');
    assert.equal(run.values.result, '9007199254740994');
});

test('preview supplies editable reference fixtures and matches an ordinary app session', () => {
    const type = createTypeExample();
    type.parameters.push({ name: 'destination', kind: 'page' });
    type.program.push({ op: 'go', page: '{{destination}}' });
    // The fixture uses the normal preview widget ID, so the instance must receive a different one.
    const preview = createTypePreview(type, { total: 'preview-widget' });
    assert.deepEqual(validateDefinition(preview), preview);
    const [fixture, custom] = preview.pages[0].widgets;
    assert.equal(fixture.type, 'input');
    assert.equal(fixture.value, '0');
    assert.notEqual(fixture.id, custom.id);
    const session = createSession(preview);
    session.dispatch(fixture.id, '11');
    session.dispatch(custom.id);
    assert.equal(session.values[fixture.id], '12');
    assert.equal(session.pageId, 'destination');
});

test('old definitions keep their v1 representation and malformed embedded types cannot run', () => {
    const legacy = createExample();
    assert.deepEqual(validateDefinition(legacy), legacy);
    const orphan = structuredClone(legacy);
    orphan.pages[0].widgets[0].bindings = {};
    assert.throws(() => validateDefinition(orphan), /bindings need/);
    const project = createTypePreview(createTypeExample());
    const instance = project.pages[0].widgets.at(-1);
    instance.type = 'heading';
    assert.throws(() => validateDefinition(project), /base type/);
    instance.type = 'button';
    instance.bindings.total = 'nonexistent';
    // An edited program can stop using a historical binding. Active references still need to resolve.
    assert.doesNotThrow(() => validateDefinition(project));
    instance.program[0].target = 'nonexistent';
    assert.throws(() => validateDefinition(project), /input or output/);
});
