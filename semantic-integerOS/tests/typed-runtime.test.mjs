import assert from 'node:assert/strict';
import test from 'node:test';
import { DATA_EXAMPLES, DATA_FAMILIES } from '../apps/weaver-data.js';
import { createSession, createTypePreview, createWidget, instantiateWidgetType, validateDefinition, validateWidgetType } from '../apps/weaver-runtime.js';

function application(widgets, program = []) {
    return { version: 1, id: 'test-app', title: 'Test', pages: [{ id: 'main', title: 'Main', widgets: [
        ...widgets, { ...createWidget('button', 'run'), program }
    ] }] };
}

function dataWidget(id, family, value, base = 'output') {
    return { ...createWidget(base, id), value, dataType: { family, target: 'Container' } };
}

test('copy carries the source family to inferred destinations and validates explicit conversions atomically', () => {
    const source = dataWidget('source', 'F64', '1', 'input');
    const output = dataWidget('output', 'auto', 'false');
    const constrained = dataWidget('small', 'U8', '5');
    source.program = [{ op: 'copy', source: 'source', target: 'output' }, { op: 'copy', source: 'output', target: 'small' }];
    const run = createSession(application([source, output, constrained]));
    run.dispatch('source', '24.0');
    assert.equal(run.values.source, '24.0');
    assert.deepEqual(run.typedValues.output, { family: 'F64', value: '24' });
    assert.deepEqual(run.typedValues.small, { family: 'U8', value: '24' });
    const snapshot = run.typedValues, literals = run.values;
    assert.throws(() => run.dispatch('source', '257.0'), /U8/);
    assert.equal(run.typedValues, snapshot);
    assert.equal(run.values, literals);
    assert(Object.isFrozen(run.typedValues.output));
});

test('a 16-octet Bytes copy keeps its family and a subsequent literal set triggers inference', () => {
    const source = dataWidget('source', 'Bytes', DATA_EXAMPLES.V128, 'input');
    const destination = dataWidget('dest', 'auto', '0');
    source.program = [{ op: 'copy', source: 'source', target: 'dest' }];
    const run = createSession(application([source, destination], [{ op: 'set', target: 'dest', value: DATA_EXAMPLES.V128 }]));
    run.dispatch('source', DATA_EXAMPLES.V128);
    assert.equal(run.typedValues.dest.family, 'Bytes');
    run.dispatch('run');
    assert.equal(run.typedValues.dest.family, 'V128');
});

test('typed addition preserves 64-bit precision, checks boundaries and rounds binary32', () => {
    const large = dataWidget('large', 'U64', '18446744073709551614');
    const small = dataWidget('small', 'F32', '16777216');
    const draft = application([large, small], [
        { op: 'add', target: 'small', value: '1.5' }, { op: 'add', target: 'large', value: '0x1' }
    ]);
    const run = createSession(draft);
    run.dispatch('run');
    assert.deepEqual(run.typedValues.small, { family: 'F32', value: '16777218' });
    assert.equal(run.values.large, '18446744073709551615');
    const snapshot = run.typedValues;
    assert.throws(() => run.dispatch('run'), /range of U64/);
    assert.equal(run.typedValues, snapshot);
    draft.pages[0].widgets[2].program = [{ op: 'add', target: 'large', value: '-1' }];
    const subtract = createSession(draft);
    subtract.dispatch('run');
    assert.equal(subtract.values.large, '18446744073709551613');
});

test('named and inferred parameter kinds validate defaults and bindings and preserve source literals', () => {
    const type = { version: 1, id: 'typed-input', title: 'Typed input', label: 'Data', base: 'input',
        value: '{{initial}}', dataType: { family: 'auto', target: 'Python' } };
    for (const family of [...DATA_FAMILIES, 'auto']) {
        const literal = family === 'auto' ? '1.0' : DATA_EXAMPLES[family];
        const template = { ...type, dataType: { family, target: 'Python' }, parameters: [{ name: 'initial', kind: family }] };
        const instance = instantiateWidgetType(template, 'field', { initial: literal });
        assert.equal(instance.value, literal);
        assert.equal(instance.bindings.initial, literal);
        assert.deepEqual(instance.dataType, template.dataType);
        assert.notEqual(instance.template.dataType, instance.dataType);
        assert.doesNotThrow(() => createSession(createTypePreview(template)));
        const saved = validateDefinition(JSON.parse(JSON.stringify(application([instance]))));
        assert.equal(createSession(saved).typedValues.field.family, family === 'auto' ? 'F32' : family);
        assert.throws(() => instantiateWidgetType(template, 'field', { initial: '???' }));
        assert.throws(() => validateWidgetType({ ...template, parameters: [{ name: 'initial', kind: family, default: '???' }] }));
    }
});

test('numeric parameter kinds supply arithmetic operands and reject a nonnumeric inferred binding', () => {
    const template = { version: 1, id: 'float-step', title: 'Float step', base: 'input', label: 'Value', value: '0.1',
        dataType: { family: 'F64', target: 'Wasm' }, parameters: [{ name: 'step', kind: 'F32', default: '1.25' }],
        program: [{ op: 'add', target: '{{self}}', value: '{{step}}' }] };
    const session = createSession(createTypePreview(template));
    session.dispatch('preview-widget', '0.25');
    assert.equal(session.typedValues['preview-widget'].value, '1.5');
    template.parameters = [{ name: 'step', kind: 'auto', default: 'false' }];
    assert.throws(() => validateWidgetType(template), /numeric default/);
    delete template.parameters[0].default;
    assert.throws(() => instantiateWidgetType(template, 'value', { step: '&handle' }), /numeric binding/);
    template.parameters[0].kind = 'U16';
    const instance = instantiateWidgetType(template, 'value', { step: '0xff' });
    assert.equal(instance.bindings.step, '0xff');
    assert.equal(instance.program[0].value, '255');
});

test('descriptor, initial value and constant writes are checked before launch', () => {
    assert.throws(() => validateDefinition(application([dataWidget('field', 'S8', '300')])), /S8/);
    assert.throws(() => validateDefinition(application([dataWidget('field', 'Bytes', '[]', 'heading')])), /input and output/);
    assert.throws(() => validateDefinition(application([dataWidget('field', 'unknown', '0')])), /family/);
    const field = dataWidget('field', 'Pointer', '&host');
    assert.throws(() => validateDefinition(application([field], [{ op: 'set', target: 'field', value: 'invalid' }])));
    assert.throws(() => validateDefinition(application([field], [{ op: 'add', target: 'field', value: '1' }])), /numeric/);
    const implicit = dataWidget('field', 'auto', 'true');
    const run = createSession(application([implicit], [{ op: 'add', target: 'field', value: '1' }]));
    assert.throws(() => run.dispatch('run'), /numeric/);
    assert.equal(run.typedValues.field.value, 'true');
});
