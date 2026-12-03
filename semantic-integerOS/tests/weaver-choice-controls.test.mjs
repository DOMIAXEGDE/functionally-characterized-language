import assert from 'node:assert/strict';
import test from 'node:test';
import { generateWidgetTypes } from '../apps/weaver-type-generator.js';
import { createExample, createSession, instantiateWidgetType, validateDefinition, validateWidgetType } from '../apps/weaver-runtime.js';

const [selector, finder] = generateWidgetTypes(JSON.stringify({
    forEach: [{ base: 'dropdown' }, { base: 'search' }],
    emit: {
        version: 1, id: 'choose-${base}', base: '${base}', title: 'Chapter', label: 'Find a chapter',
        choices: ['{{first}}', 'Appendix'], parameters: [{ name: 'first', kind: 'text', default: 'Preface' }],
        value: '{{first}}', program: [{ op: 'copy', source: '{{self}}', target: 'result' }]
    }
}));

test('generated dropdowns enforce their choices and search accepts free text', () => {
    const project = createExample();
    const menu = instantiateWidgetType(selector, 'menu', {first: 'Chapter one'});
    const search = instantiateWidgetType(finder, 'lookup');
    project.pages[0].widgets.push(menu, search);
    const session = createSession(JSON.parse(JSON.stringify(project)));
    session.dispatch('menu', 'Appendix');
    assert.equal(session.values.result, 'Appendix');
    const before = session.values;
    assert.throws(() => session.dispatch('menu', 'Missing'), /choices/);
    assert.equal(session.values, before);
    session.dispatch('lookup', 'half a title');
    assert.equal(session.values.result, 'half a title');
    menu.choices.push('Appendix');
    assert.throws(() => validateDefinition(project), /unique/);
});

test('manuscript roles validate their bases, run authored actions and retain long text', () => {
    const type = { version: 1, id: 'my-editor', title: 'Writer', label: 'Paragraph',
        base: 'input', bookRole: 'body', program: [{op: 'copy', source: '{{self}}', target: 'result'}] };
    assert.throws(() => validateWidgetType({...type, base: 'button'}), /base/);
    assert.throws(() => validateWidgetType({...type, bookRole: 'unknown'}), /role/);
    const project = createExample();
    const editor = instantiateWidgetType(type, 'paragraph');
    project.pages[0].widgets.push(editor);
    const session = createSession(project);
    session.dispatch('paragraph', 'Written into the manuscript');
    assert.equal(session.values.result, session.values.paragraph);
    editor.program = [];
    const longText = 'paragraph\n'.repeat(2000);
    const long = createSession(project);
    long.dispatch('paragraph', longText);
    assert.equal(long.values.paragraph, longText);
    project.pages[0].widgets[1].program = [{op: 'set', target: 'paragraph', value: 'replace'}];
    assert.throws(() => validateDefinition(project), /manuscript control/);
});
