import assert from 'node:assert/strict';
import test from 'node:test';
import { createSession, createTypePreview } from '../apps/weaver-runtime.js';
import { generateWidgetTypes, generatorExample } from '../apps/weaver-type-generator.js';

test('one source produces distinct, runnable widget types with per-instance bindings', () => {
    const [up, down] = generateWidgetTypes(JSON.stringify(generatorExample()));
    assert.deepEqual([up.id, down.id], ['counter-up', 'counter-down']);
    assert.equal(up.program[0].target, '{{total}}');
    for (const [type, expected] of [[up, '1'], [down, '-1']]) {
        const definition = createTypePreview(type);
        const instance = definition.pages[0].widgets.find(widget => widget.template);
        const session = createSession(definition);
        session.dispatch(instance.id);
        assert.equal(session.values.total, expected);
    }
    up.program.length = 0;
    assert.equal(down.program.length, 1);
});

test('generator substitution preserves literal data and escaped markers', () => {
    const spec = generatorExample();
    spec.forEach = [{ direction: 'up', step: '1', text: 'abc\n\t"${unexpanded}"' }];
    spec.emit.label = 'Cost $$5 · $${literal} · ${text}';
    const [type] = generateWidgetTypes(JSON.stringify(spec));
    assert.equal(type.label, 'Cost $5 · ${literal} · abc\n\t"${unexpanded}"');
    assert.deepEqual(generateWidgetTypes(JSON.stringify(type)), [type]);
});

test('bad rows reject an entire generation and identify the offending row', () => {
    const spec = generatorExample();
    spec.forEach[1].direction = 'up';
    assert.throws(() => generateWidgetTypes(JSON.stringify(spec)), /row 2.*Duplicate/);
    delete spec.forEach[1].step;
    assert.throws(() => generateWidgetTypes(JSON.stringify(spec)), /row 2.*Missing.*step/);
    spec.forEach[1].step = '1.5';
    assert.throws(() => generateWidgetTypes(JSON.stringify(spec)), /row 2.*integer/);
    spec.forEach[1].step = 2;
    assert.throws(() => generateWidgetTypes(JSON.stringify(spec)), /row 2.*string/);
    for (const source of ['{', '[]', '{"emit":{}}', '{"forEach":[]}']) {
        assert.throws(() => generateWidgetTypes(source));
    }
});
