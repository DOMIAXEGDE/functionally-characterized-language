import test from 'node:test';
import assert from 'node:assert/strict';
import { createBook, addPage, duplicatePage, configurePage, addBlock, configureBlocks, updateBlock,
    applyConfiguration, exportBook, importBook, TEMPLATES } from '../apps/book-model.js';
import { LEGACY_CODE } from '../apps/book-legacy-code.js';

test('matrix pages preserve physical dimensions across DPI, orientation, scaling and new defaults', () => {
    const book = createBook(), original = book.pages[0];
    const text = addBlock(book, original.page_id, 'text');
    const before = structuredClone(text);
    configurePage(book, original.page_id, { dpi:192 }, { setDefaults:true, scaleWidgets:true });
    assert.equal(original.width_mm, 210);
    assert.equal(original.width_px, 1587);
    assert.equal(text.x, Math.round(before.x * 1587 / 794));
    assert.equal(text.properties.font_size, before.properties.font_size);
    assert.equal(addPage(book).dpi, 192);
    configurePage(book, null, {paper:'Letter', orientation:'landscape'});
    assert.deepEqual(book.pages.map(p => [p.width_mm, p.height_mm]), [[279.4, 215.9], [279.4, 215.9]]);
    const unchanged = exportBook(book);
    assert.throws(() => configurePage(book, null, { width_mm: 100, width_px: 17 }), /conflict/);
    assert.equal(exportBook(book), unchanged);
    configurePage(book, null, {});
    assert.equal(exportBook(book), unchanged);
});

test('selective configuration is explicit, atomic and preserves submitted code and locked widgets', () => {
    const book = createBook(), pageId = book.pages[0].page_id;
    const first = addBlock(book, pageId, 'code-block');
    const second = addBlock(book, pageId, 'code-block');
    const card = addBlock(book, pageId, 'widget_configuration');
    const source = 'def code():\n\tprint("()[]")  \n';
    updateBlock(book, pageId, first.widget_id, {properties:{code:source}});
    updateBlock(book, pageId, second.widget_id, {locked:true});
    updateBlock(book, pageId, card.widget_id, {properties:{
        scope:'ids', target_ids:[first.widget_id, second.widget_id],
        property_updates:{font_size:19, metadata:{style:'changed'}, missing:'skip'}
    }});
    const reloaded = importBook(exportBook(book)), restored = reloaded.pages[0].widgets[0];
    assert.notEqual(restored.properties.font_size, 19);
    assert.equal(applyConfiguration(reloaded, pageId, card.widget_id).widgets, 1);
    assert.equal(restored.properties.code, source);
    assert.equal(restored.properties.metadata.style, 'changed');
    assert.equal(restored.properties.font_size, 19);
    assert.equal(restored.properties.missing, undefined);
    assert.notEqual(reloaded.pages[0].widgets[1].properties.font_size, 19);
    assert.equal(applyConfiguration(reloaded, pageId, card.widget_id).widgets, 0);
    const before = exportBook(reloaded);
    assert.throws(() => configureBlocks(reloaded, [first.widget_id, 'missing'], { properties:{font_size:12} }));
    assert.equal(exportBook(reloaded), before);
    const duplicate = duplicatePage(reloaded, pageId);
    assert.deepEqual(duplicate.widgets[2].properties.target_ids, duplicate.widgets.slice(0,2).map(w => w.widget_id));
    assert.equal(duplicate.widgets[0].properties.code, source);
});

test('imports every stock template and upgrades only the original v2 code palette and program', () => {
    const book = createBook();
    for (const kind of Object.keys(TEMPLATES)) addBlock(book, book.pages[0].page_id, kind);
    assert.equal(importBook(exportBook(book)).pages[0].widgets.length, 23);
    const legacy = structuredClone(LEGACY_CODE);
    book.widget_templates['code-block'] = legacy;
    const code = book.pages[0].widgets.find(w => w.kind === 'code-block');
    code.program = legacy.program.replace(/\n/g, '\r\n');
    code.properties = {...legacy.properties, text_fill:'#284b36', code:'if a <= b:\n\tpass'};
    const loaded = importBook(exportBook(book));
    const restored = loaded.pages[0].widgets.find(w => w.kind === 'code-block');
    assert.equal(restored.program, TEMPLATES['code-block'].program);
    assert.equal(restored.properties.text_fill, '#284b36');
    assert.equal(restored.properties.code, code.properties.code);
    assert.equal(addBlock(loaded, loaded.pages[0].page_id, 'code-block').properties.background, '#fff7e6');
    legacy.properties.font_size = 21;
    assert.equal(importBook(exportBook(book)).widget_templates['code-block'].properties.background, '#ffffff');
    code.program += '\n# custom';
    assert.equal(importBook(exportBook(book)).pages[0].widgets.find(w => w.kind === 'code-block').program, code.program);
});
