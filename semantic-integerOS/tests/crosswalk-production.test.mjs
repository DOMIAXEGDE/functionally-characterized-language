import assert from 'node:assert/strict';
import test from 'node:test';
import { DATA_EXAMPLES, DATA_FAMILIES, DATA_TARGETS, crosswalkCell, renderData } from '../apps/weaver-data.js';
import { crosswalkGenerator, dataWidgetSource } from '../apps/weaver-data-studio.js';
import { generateWidgetTypes } from '../apps/weaver-type-generator.js';
import { createSession, createTypePreview } from '../apps/weaver-runtime.js';

for (const implicit of [false, true]) {
    const mode = implicit ? 'inferred' : 'explicit';
    test('Studio generates and reopens every ' + mode + ' crosswalk cell as a runnable widget', () => {
        for (const base of ['input', 'output']) {
            const generated = generateWidgetTypes(JSON.stringify(crosswalkGenerator(implicit, base)));
            assert.equal(generated.length, 98);
            assert.equal(new Set(generated.map(type => type.id)).size, 98);
            const cells = new Set();
            for (const type of generated) {
                const app = JSON.parse(JSON.stringify(createTypePreview(type)));
                const instance = app.pages[0].widgets.find(widget => widget.template);
                const session = createSession(app);
                const { family, target } = instance.dataType;
                const actual = session.typedValues[instance.id];
                const expectedFamily = type.label.split(' ')[0];
                assert.equal(family, implicit ? 'auto' : expectedFamily);
                assert.equal(actual.family, expectedFamily);
                assert.equal(renderData(actual, target).id, crosswalkCell(expectedFamily, target).id);
                if (base === 'input') {
                    session.dispatch(instance.id, DATA_EXAMPLES[expectedFamily]);
                    assert.deepEqual(session.typedValues[instance.id], actual);
                }
                const single = dataWidgetSource(type.value, family, target, base);
                const [singleType] = generateWidgetTypes(JSON.stringify(single));
                assert.deepEqual(singleType, type);
                cells.add([expectedFamily, target].join('/'));
            }
            for (const family of DATA_FAMILIES) for (const target of DATA_TARGETS) assert.ok(cells.has(family + '/' + target));
        }
    });
}

test('direct production keeps the authored literal and reports invalid data before generating a type', () => {
    const input = dataWidgetSource('1.0', 'auto', 'Python', 'input');
    assert.equal(input.value, '1.0');
    assert.equal(createSession(createTypePreview(input)).typedValues['preview-widget'].family, 'F32');
    assert.throws(() => dataWidgetSource('256', 'U8', 'C', 'input'), /range/);
    assert.throws(() => dataWidgetSource('1', 'U8', 'unknown', 'output'), /target/);
});
