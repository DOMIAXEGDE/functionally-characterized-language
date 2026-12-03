import assert from 'node:assert/strict';
import test from 'node:test';
import { addBlock, addPage, createBook, exportBook, importBook } from '../apps/book-model.js';
import { embedLinkedBookImage, linkedBookImages } from '../apps/book-linked-images.js';

// One transparent pixel.
const pixel = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';

function link(book, page, path) {
    const block = addBlock(book, page.page_id, 'png_image');
    block.properties.path = path;
    return block;
}

test('an attachment repairs the selected references in place and survives a Matrix round trip', () => {
    const book = createBook();
    const page = book.pages[0], later = addPage(book);
    const first = link(book, page, 'D:\\one\\art.png');
    const repeat = link(book, page, first.properties.path);
    const other = link(book, page, 'D:\\two\\art.png');
    const excluded = link(book, later, first.properties.path);
    const before = structuredClone(first);
    const groups = linkedBookImages(book, '1');
    assert.deepEqual(groups.map(g => [g.filename, g.references.length]), [['art.png', 2], ['art.png', 1]]);
    embedLinkedBookImage(book, groups[0], pixel);
    const restored = importBook(exportBook(book));
    assert.equal(restored.pages[0].widgets.length, 3);
    const repaired = restored.pages[0].widgets[0];
    assert.deepEqual(repaired, {...before, modified_at: repaired.modified_at,
        properties: {...before.properties, data_base64:pixel}});
    assert.equal(repeat.properties.data_base64, pixel);
    assert.equal(other.properties.data_base64, '');
    assert.equal(excluded.properties.data_base64, '');
    assert.deepEqual(linkedBookImages(restored, '1').map(g => g.path), [other.properties.path]);
});

test('preflight follows export visibility and range settings and stale selections are atomic', () => {
    const book = createBook();
    const a = link(book, book.pages[0], '/a/image.png');
    const b = link(book, addPage(book), '/a/image.png');
    b.visible = false;
    assert.equal(linkedBookImages(book, '2').length, 0);
    book.export_settings.pdf.exclude_hidden_widgets = false;
    const [group] = linkedBookImages(book, '2-1;1');
    assert.equal(group.references.length, 2);
    assert.throws(() => linkedBookImages(book, '3'), /between/);
    assert.throws(() => linkedBookImages(book, 'a'), /range/);
    b.properties.path = '/b/image.png';
    assert.throws(() => embedLinkedBookImage(book, group, pixel), /changed/);
    assert.equal(a.properties.data_base64, '');
});
