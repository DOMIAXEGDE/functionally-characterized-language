import { configureBlocks } from './book-model.js';

function selectedPages(book, pageRange) {
    const range = String(pageRange ?? 'all').trim().toLowerCase();
    if (range === 'all' || range === '') return book.pages;
    const numbers = new Set();
    for (const part of range.split(/[,;]/).map(part => part.trim()).filter(Boolean)) {
        const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
        if (!match) throw new Error('Enter a page range such as 1-3, 5.');
        const start = Number(match[1]), end = Number(match[2] ?? match[1]);
        const low = Math.min(start, end), high = Math.max(start, end);
        if (low < 1 || high > book.pages.length) throw new Error('Choose pages between 1 and ' + book.pages.length + '.');
        for (let n = low; n <= high; n++) numbers.add(n);
    }
    if (!numbers.size) throw new Error('The page range did not match any pages.');
    return book.pages.filter((_, i) => numbers.has(i + 1));
}

/** A local path in a Matrix record identifies an asset. The browser supplies its bytes. */
export function linkedBookImages(book, pageRange = 'all') {
    const paths = new Map();
    const skipHidden = book.export_settings?.pdf?.exclude_hidden_widgets ?? true;
    for (const page of selectedPages(book, pageRange)) {
        for (const widget of page.widgets) {
            if (widget.kind !== 'png_image' || (skipHidden && widget.visible === false)) continue;
            const { path, data_base64 } = widget.properties;
            if (typeof path !== 'string' || !path || data_base64) continue;
            if (!paths.has(path)) paths.set(path, { path, filename: path.split(/[\\/]/).pop() || path, references: [] });
            paths.get(path).references.push({
                pageId: page.page_id, widgetId: widget.widget_id, pageTitle: page.title, blockName: widget.name
            });
        }
    }
    return [...paths.values()];
}

export function embedLinkedBookImage(book, group, base64) {
    if (typeof base64 !== 'string' || !base64.startsWith('iVBORw0KGgo')) throw new Error('Choose a PNG image.');
    const pages = new Map(book.pages.map(page => [page.page_id, page]));
    const ids = [];
    for (const { pageId, widgetId } of group.references) {
        const block = pages.get(pageId)?.widgets.find(widget => widget.widget_id === widgetId);
        if (block?.kind !== 'png_image' || block.properties.path !== group.path ||
            (block.properties.data_base64 && block.properties.data_base64 !== base64)) {
            throw new Error('The linked image changed. Select the file again.');
        }
        ids.push(widgetId);
    }
    // configureBlocks validates every update before committing any of them.
    return configureBlocks(book, ids, { properties: { data_base64: base64 } });
}
