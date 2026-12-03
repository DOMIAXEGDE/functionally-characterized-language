import assert from 'node:assert/strict';
import test from 'node:test';
import { createExample, createSession, createWidget, validateDefinition } from '../apps/weaver-runtime.js';

test('an authored application runs from the same initial state in each session', () => {
    const draft = createExample();
    const preview = createSession(draft);
    preview.dispatch('source', 'AA');
    preview.dispatch('encode-text');
    assert.equal(preview.values.result, '1152195');
    assert.equal(draft.pages[0].widgets[0].value, 'Hello');
    const launch = createSession(JSON.parse(JSON.stringify(validateDefinition(draft))));
    assert.equal(launch.values.result, '');
    assert.equal(launch.values.source, 'Hello');
    launch.dispatch('source', 'AA');
    launch.dispatch('encode-text');
    assert.deepEqual(launch.values, preview.values);
});

test('programs can change values across pages, navigate and add exact integers', () => {
    const draft = createExample();
    const total = createWidget('output', 'total');
    draft.pages.push({ id: 'summary', title: 'Summary', widgets: [total] });
    draft.pages[0].widgets[1].program = [
        { op: 'copy', source: 'source', target: 'total' },
        { op: 'add', target: 'total', value: '-9007199254740992' },
        { op: 'go', page: 'summary' }
    ];
    const session = createSession(draft);
    session.dispatch('source', '9007199254740993');
    const event = session.dispatch('encode-text');
    assert.equal(event.steps, 3);
    assert.equal(session.pageId, 'summary');
    assert.equal(session.values.total, '1');
    assert.throws(() => session.dispatch('encode-text'), /current page/);
    session.navigate('main');
    assert.equal(session.values.source, '9007199254740993');
});

test('input events preserve literal content and can write decoded values', () => {
    const draft = createExample();
    const source = draft.pages[0].widgets[0];
    const literal = '  <output>\n\t"quoted"  ';
    source.program = [{ op: 'set', target: 'result', value: literal }];
    draft.pages[0].widgets[1].program = [{ op: 'decode', source: 'source', target: 'result' }];
    const definition = validateDefinition(JSON.parse(JSON.stringify(draft)));
    source.program[0].value = 'Changed in editor';
    const run = createSession(definition);
    run.dispatch('source', '1152195');
    assert.equal(run.values.result, literal);
    run.dispatch('encode-text');
    assert.equal(run.values.result, 'AA');
});

test('a failed later step rolls back pending input, output and navigation together', () => {
    const draft = createExample();
    draft.pages.push({ id: 'next', title: 'Next', widgets: [] });
    draft.pages[0].widgets[0].program = [
        { op: 'set', target: 'result', value: 'written' },
        { op: 'go', page: 'next' },
        { op: 'add', target: 'result', value: '1' }
    ];
    const run = createSession(draft);
    const before = run.values;
    assert.throws(() => run.dispatch('source', 'new text'), /source step 3/);
    assert.equal(run.values, before);
    assert.equal(run.pageId, 'main');
    assert.equal(run.values.source, 'Hello');
});

test('definitions reject invalid identities, event programs and unresolved references', () => {
    const cases = [
        d => d.version++,
        d => { d.id = 'not an id'; },
        d => d.pages.push(structuredClone(d.pages[0])),
        d => d.pages[0].widgets.push(createWidget('button', 'source')),
        d => { d.pages[0].widgets[0].type = 'other'; },
        d => { d.pages[0].widgets[1].program[0].target = 'missing'; },
        d => { d.pages[0].widgets[1].program = [{ op: 'go', page: 'missing' }]; },
        d => { d.pages[0].widgets[1].program = [{ op: 'add', target: 'result', value: '1.5' }]; },
        d => { d.pages[0].widgets[1].program = [{ op: 'run' }]; },
        d => { d.pages[0].widgets[2].program = [{ op: 'set', target: 'source', value: 'text' }]; }
    ];
    for (const edit of cases) {
        const draft = createExample();
        edit(draft);
        const before = structuredClone(draft);
        assert.throws(() => validateDefinition(draft));
        assert.deepEqual(draft, before);
    }
});
