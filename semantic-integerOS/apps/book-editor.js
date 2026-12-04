import { BOOK_CONTROLS } from './book-controls.js';
import { BOOK_BLOCK_CONTROLS } from './book-palette.js';
import { embedLinkedBookImage, linkedBookImages } from './book-linked-images.js';
import { BOOK_PROPERTY_CONTROLS } from './book-property-controls.js';
import { createPropertyEditor } from './book-property-editor.js';
import {
    TEMPLATES, createBook, addPage, duplicatePage, deletePage, movePage, configurePage,
    addBlock, updateBlock, deleteBlock, applyConfiguration, configureBlocks, importBook, exportBook, compileBook
} from './book-model.js';

const catalog = new Map([...BOOK_CONTROLS, ...BOOK_BLOCK_CONTROLS].map(control => [control.role, control]));
const propertyRoles = new Set(BOOK_PROPERTY_CONTROLS.map(control => control.role));
const writeOrder = BOOK_CONTROLS.filter(control => control.page === 'write').map(control => control.role).join(',');
const options = (...pairs) => pairs;
const pretty = value => JSON.stringify(value, null, 2);
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const geometry = ['name', 'x', 'y', 'width', 'height', 'z', 'visible', 'locked', 'properties'];
const axes = ['x', 'y', 'width', 'height'];
const paperFields = ['width_mm', 'height_mm', 'dpi', 'background', 'grid'];
const pick = (source, fields) => Object.fromEntries(fields.filter(key => own(source, key)).map(key => [key, source[key]]));

function parseObject(source) {
    const value = JSON.parse(source);
    if (!object(value)) throw new Error('Enter a JSON object.');
    return value;
}

// Shared settings only patch fields that the designer actually edited.
function changes(before, after) {
    const patch = {};
    for (const [key, value] of Object.entries(after)) {
        if (JSON.stringify(before?.[key]) === JSON.stringify(value)) continue;
        Object.defineProperty(patch, key, {
            value: object(value) && object(before?.[key]) ? changes(before[key], value) : value,
            writable: true, enumerable: true, configurable: true
        });
    }
    return patch;
}

function contentKey(block) {
    if (!block) return null;
    const preferred = { text: 'text', 'code-block': 'code', formula: 'formula' }[block.kind];
    if (preferred) return preferred;
    return ['text', 'body', 'notes', 'label', 'title'].find(key => typeof block.properties[key] === 'string') || null;
}

function blockText(block) {
    if (!block) return '';
    const key = contentKey(block);
    return key ? String(block.properties[key] ?? '') : pretty(editableProperties(block));
}

function editableProperties(block) {
    if (block.kind !== 'png_image') return block.properties;
    const {data_base64, ...properties} = block.properties;
    return properties;
}

function containsText(properties, term) {
    const values = [properties];
    while (values.length) {
        const value = values.pop();
        if (typeof value === 'string' && value.toLocaleLowerCase().includes(term)) return true;
        if (value && typeof value === 'object') {
            for (const [key, entry] of Object.entries(value)) if (key !== 'data_base64') values.push(entry);
        }
    }
    return false;
}

function safeFilename(title) {
    return String(title || 'Book').replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '-').replace(/[. ]+$/g, '').slice(0, 120) || 'Book';
}

export function createBookEditor({root, definition, simulation = false, onEvent}) {
    const doc = root.ownerDocument;
    const view = doc.defaultView;
    const key = 'semantic-integerOS.book-weaver.' + definition.id + '.v1';
    const mounted = new Map();
    let saved = null, storageIssue = '', pendingSave = 0, dirty = false, closed = false;
    let book = createBook();
    if (simulation && definition.id === 'widget-preview') addBlock(book, book.pages[0].page_id, 'text');
    if (!simulation) {
        try {
            saved = view.localStorage.getItem(key);
            if (saved) book = importBook(saved);
        } catch (error) { storageIssue = 'Could not restore the manuscript. ' + error.message; }
    }
    let pageId = book.pages[0].page_id, blockId = book.pages[0].widgets[0]?.widget_id;
    let query = '', typeQuery = '', inspector = 'page', exportMode = 'all', range = '1', grid = false;
    let paperDraft, blockDraft, programDraft, codeDraft = null, proofUrl = null, compiling = false, revision = 0;
    let feedback = '', feedbackRole = '', feedbackError = false;

    const page = () => book.pages.find(item => item.page_id === pageId) || book.pages[0];
    const block = () => page().widgets.find(item => item.widget_id === blockId);
    const types = () => ({ ...TEMPLATES, ...book.widget_templates });
    const blockLabel = item => item.name || types()[item.kind]?.name || item.kind;
    const properties = createPropertyEditor({
        root, doc, getBlock: block, getTemplate: () => block() && types()[block().kind], onEvent,
        apply(patch, scope) {
            const selected = block();
            if (!selected || selected.locked) throw new Error('Select an unlocked block.');
            if (scope === 'same') {
                const ids = page().widgets.filter(item => item.kind === selected.kind && !item.locked).map(item => item.widget_id);
                configureBlocks(book, ids, patch, {onlyExisting:true});
            } else { updateBlock(book, pageId, selected.widget_id, patch); }
            blockDraft = undefined;
            changed();
            refresh();
        }
    });

    function element(tag, className, text) {
        const el = doc.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined) el.textContent = text;
        return el;
    }
    function releaseProof() {
        if (proofUrl) URL.revokeObjectURL(proofUrl);
        proofUrl = null;
        revision++;
    }
    function exportRange() {
        if (exportMode === 'current') return String(book.pages.indexOf(page()) + 1);
        return exportMode === 'range' ? range.trim() : 'all';
    }
    async function readPng(file) {
        const header = new Uint8Array(await file.slice(0, 24).arrayBuffer());
        if (header.length < 24 || ![137,80,78,71,13,10,26,10].every((byte, index) => header[index] === byte) ||
            String.fromCharCode(...header.slice(12,16)) !== 'IHDR') throw new Error('Choose a PNG image.');
        const dimensions = new DataView(header.buffer);
        const pixels = dimensions.getUint32(16) * dimensions.getUint32(20);
        if (!pixels || pixels > 24_000_000) throw new Error('Choose a PNG of up to 24 megapixels.');
        const base64 = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
            reader.onerror = () => reject(new Error('Could not read the PNG.'));
            reader.readAsDataURL(file);
        });
        const image = element('img');
        image.src = 'data:image/png;base64,' + base64;
        try { await image.decode(); }
        catch { throw new Error('The selected PNG could not be decoded. Choose an intact image.'); }
        return { base64, image };
    }
    function flush() {
        clearTimeout(pendingSave);
        if (simulation || !dirty) return;
        try {
            if (view.localStorage.getItem(key) !== saved) throw new Error('A newer draft exists in another window. Export this manuscript as JSON to keep your edits.');
            const source = JSON.stringify(book);
            view.localStorage.setItem(key, source);
            dirty = false;
            saved = source;
            storageIssue = '';
        } catch (error) {
            storageIssue = 'Draft could not be saved. ' + error.message;
        }
        if (!closed) refresh();
    }
    function changed() {
        releaseProof();
        dirty = true;
        if (!simulation) {
            clearTimeout(pendingSave);
            pendingSave = setTimeout(flush, 220);
        }
    }
    function selectPage(id, selectedBlock) {
        const target = book.pages.find(item => item.page_id === id);
        if (!target) throw new Error('Choose a page in this manuscript.');
        if (id !== pageId && exportMode === 'current') releaseProof();
        pageId = id;
        selectBlock(selectedBlock ?? target.widgets[0]?.widget_id);
        paperDraft = undefined;
    }
    function selectBlock(id) {
        blockId = id;
        blockDraft = undefined;
        programDraft = undefined;
        codeDraft = null;
    }
    function load(next) {
        book = next;
        query = typeQuery = '';
        selectPage(book.pages[0].page_id);
        changed();
    }
    function indicate(role, message, error = false) {
        feedbackRole = role;
        feedback = message;
        feedbackError = error;
    }
    function download(blob, filename) {
        const url = URL.createObjectURL(blob);
        const link = element('a');
        link.href = url;
        link.download = filename;
        doc.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1200);
    }
    function bookJson() {
        download(new Blob([exportBook(book)], {type: 'application/json'}), safeFilename(book.title) + '.json');
        return 'Manuscript exported.';
    }
    function currentPaper() {
        paperDraft ??= {
            paper: page().paper, orientation: page().orientation, source: pretty(pick(page(), paperFields))
        };
        return paperDraft;
    }
    function currentSettings() {
        return blockDraft ?? pretty(block() ? {...pick(block(), geometry), properties: editableProperties(block())} : {});
    }
    function updateBody(value) {
        const target = block() || insertProse();
        if (target.locked) throw new Error('Unlock this block in Design to edit its content.');
        const key = contentKey(target);
        updateBlock(book, pageId, blockId, { properties: key ? { [key]: value } : parseObject(value) });
        codeDraft = null;
        blockDraft = undefined;
        changed();
    }
    function insertProse() {
        const target = addBlock(book, pageId, 'text');
        selectBlock(target.widget_id);
        return updateBlock(book, pageId, blockId, {
            width: Math.max(16, page().width_px - 2 * target.x), properties: { text: '', font_size: 12 }
        });
    }
    function submitBody() {
        if (codeDraft === null) return 'Content is up to date.';
        updateBody(codeDraft);
        return 'Content submitted.';
    }
    function matches() {
        const term = query.trim().toLocaleLowerCase();
        if (!term) return [];
        const results = [];
        book.pages.forEach((owner, index) => {
            const prefix = (index + 1) + '. ' + owner.title;
            if (owner.title.toLocaleLowerCase().includes(term)) results.push([JSON.stringify([owner.page_id]), prefix]);
            for (const item of owner.widgets) {
                if (containsText([item.name, item.kind, item.properties], term)) {
                    results.push([JSON.stringify([owner.page_id, item.widget_id]), prefix + ' / ' + blockLabel(item)]);
                }
            }
        });
        return results;
    }
    const pageOptions = () => book.pages.map((item, i) => [item.page_id, (i + 1) + '. ' + item.title]);
    const blockOptions = () => page().widgets.map((item, i) => [item.widget_id, (i + 1) + '. ' + blockLabel(item)]);
    function selectOptions(row) {
        const {role, spec, widget} = row;
        if (spec.kind) {
            const template = types()[spec.kind];
            return [['', 'Choose an action…'], [spec.kind, 'Insert ' + template.name],
                ...(spec.kind === 'png_image' ? [['@png', 'Embed PNG from file…']] : [])];
        }
        switch (role) {
            case 'project': return options(['', 'File…'], ['new', 'New manuscript'], ['open', 'Open manuscript JSON…'], ['save', 'Download manuscript JSON']);
            case 'page': case 'layout-page': return pageOptions();
            case 'block': case 'layout-block': return blockOptions().length ? blockOptions() : [['', 'No blocks on this page']];
            case 'pages': return options(['', 'Page actions…'], ['add', 'Add page'], ['duplicate', 'Duplicate page'], ['earlier', 'Move earlier'], ['later', 'Move later'], ['delete', 'Delete page']);
            case 'blocks': return options(['', 'Choose an action…'], ['submit', 'Submit content'], ['discard', 'Discard unsubmitted content'], ['run', 'Apply configuration card'], ['delete', 'Delete block']);
            case 'matches': {
                const results = matches();
                return [['', query.trim() ? (results.length ? results.length + (results.length === 1 ? ' match' : ' matches') : 'No matches') : 'Enter a search term'], ...results];
            }
            case 'insert': {
                const term = typeQuery.trim().toLocaleLowerCase();
                const allowed = widget.choices ?? (simulation && definition.id === 'widget-preview' ? Object.keys(TEMPLATES) : []);
                const choices = Object.entries(types()).filter(([kind]) =>
                    allowed.includes(kind) || !own(TEMPLATES, kind)).filter(([kind, record]) =>
                    [kind, record.name, record.description].some(value => String(value || '').toLocaleLowerCase().includes(term))
                ).map(([kind, record]) => [kind, record.name || kind]).sort((a, b) => a[1].localeCompare(b[1]));
                const image = 'Embed PNG from file…';
                if (allowed.includes('png_image') && (!term || image.toLowerCase().includes(term))) choices.unshift(['@png', image]);
                return [['', choices.length ? 'Choose a block type…' : 'No matching types'], ...choices];
            }
            case 'inspector': return options(['page', 'Paper and grid'], ['block', 'Block properties'], ['program', 'Drawing program']);
            case 'paper': return ['A3', 'A4', 'A5', 'A6', 'Letter', 'Legal', 'Tabloid', 'Custom'].map(name => [name, name]);
            case 'orientation': return options(['portrait', 'Portrait'], ['landscape', 'Landscape']);
            case 'apply-page': return options(['', 'Choose a scope…'], ['page', 'This page'], ['scaled', 'This page and scale blocks'], ['all', 'All pages'], ['defaults', 'This page and new-page defaults']);
            case 'apply-block': return options(['', 'Choose a scope…'], ['block', 'This block'], ['same', 'Changed settings to matching blocks on page'], ['run', 'Run configuration card']);
            case 'export-mode': return options(['all', 'Entire book'], ['current', 'Current page'], ['range', 'Page range']);
            case 'grid': return options(['off', 'Omit grid'], ['on', 'Include enabled page grids']);
            case 'export': return options(['', compiling ? 'Compiling…' : 'Choose output…'], ['preview', 'Preview PDF'], ['download', 'Download PDF'], ['json', 'Download manuscript JSON']);
            default: return [];
        }
    }
    function valueOf(role) {
        switch (role) {
            case 'title': return book.title;
            case 'page-title': return page().title;
            case 'find': return query;
            case 'find-type': return typeQuery;
            case 'page': case 'layout-page': return pageId;
            case 'block': case 'layout-block': return blockId || '';
            case 'body': return codeDraft ?? blockText(block());
            case 'inspector': return inspector;
            case 'paper': case 'orientation': return currentPaper()[role];
            case 'page-settings': return currentPaper().source;
            case 'block-name': return block()?.name || '';
            case 'x': case 'y': case 'width': case 'height': return String(block()?.[role] ?? '');
            case 'block-settings': return currentSettings();
            case 'program-source': return programDraft ?? block()?.program ?? '';
            case 'export-mode': return exportMode;
            case 'range': return range;
            case 'grid': return grid ? 'on' : 'off';
            case 'layout': return block() ? JSON.stringify(pick(block(), ['widget_id', ...axes])) : '';
            case 'proof': return proofUrl ? book.title + ' PDF' : '';
            default: return '';
        }
    }
    function pageAction(value) {
        switch (value) {
            case 'add': selectPage(addPage(book, 'Page ' + (book.pages.length + 1)).page_id); break;
            case 'duplicate': selectPage(duplicatePage(book, pageId).page_id); break;
            case 'earlier': case 'later': movePage(book, pageId, value === 'earlier' ? -1 : 1); break;
            case 'delete': {
                if (book.pages.length === 1) throw new Error('Keep at least one page in the manuscript.');
                const index = book.pages.indexOf(page());
                if (!view.confirm('Delete “' + page().title + '” and its blocks?')) return;
                deletePage(book, pageId);
                selectPage(book.pages[Math.min(index, book.pages.length - 1)].page_id);
                break;
            }
            default: return;
        }
        changed();
        return page().title;
    }
    function blockAction(value) {
        if (!block()) throw new Error('Select a block first.');
        if (value === 'submit') return submitBody();
        if (value === 'discard') { codeDraft = null; return 'Draft discarded.'; }
        if (value === 'run') {
            if (!['widget_configuration', 'page_configuration'].includes(block().kind)) throw new Error('Select a configuration card first.');
            const applied = applyConfiguration(book, pageId, blockId);
            paperDraft = blockDraft = undefined;
            if (applied.widgets || applied.pages) changed();
            return applied.message;
        }
        if (value === 'delete') {
            if (!view.confirm('Delete “' + blockLabel(block()) + '”?')) return;
            deleteBlock(book, pageId, blockId);
            selectBlock(page().widgets[0]?.widget_id);
            changed();
            return 'Block removed.';
        }
    }
    function applyPaper(value) {
        const draft = currentPaper();
        const patch = changes(pick(page(), paperFields), parseObject(draft.source));
        if (draft.paper !== page().paper) patch.paper = draft.paper;
        if (draft.orientation !== page().orientation) patch.orientation = draft.orientation;
        // Applying to every page/defaults must include the chosen settings, even when unchanged on the source.
        const configuration = value === 'all' || value === 'defaults'
            ? { ...parseObject(draft.source), paper: draft.paper, orientation: draft.orientation } : patch;
        if (draft.paper !== 'Custom' && (draft.paper !== page().paper || draft.orientation !== page().orientation)) {
            for (const field of ['width_mm','height_mm']) if (!own(patch, field)) delete configuration[field];
        }
        configurePage(book, value === 'all' ? null : pageId, configuration, { setDefaults: value === 'defaults', scaleWidgets: value === 'scaled' });
        paperDraft = undefined;
        changed();
        return 'Page settings applied.';
    }
    function applyBlock(value) {
        if (!block()) throw new Error('Select a block first.');
        if (value === 'run') return blockAction('run');
        const patch = changes(pick(block(), geometry), parseObject(currentSettings()));
        if (value === 'same') {
            const ids = page().widgets.filter(item => item.kind === block().kind && !item.locked).map(item => item.widget_id);
            if (!ids.length) throw new Error('No matching unlocked blocks on this page.');
            configureBlocks(book, ids, patch);
        } else { updateBlock(book, pageId, blockId, patch); }
        blockDraft = undefined;
        changed();
        return 'Block settings applied.';
    }
    async function publish(value) {
        if (value === 'json') return bookJson();
        if (compiling) throw new Error('A PDF is already compiling.');
        const pageRange = exportRange();
        if (!pageRange) throw new Error('Enter a page range such as 1-3, 5.');
        const missing = linkedBookImages(book, pageRange);
        if (missing.length) {
            throw new Error('Choose and embed ' + missing.map(group => group.filename).join(', ') + ' in the PDF proof before compiling.');
        }
        const token = revision;
        const filename = safeFilename(book.title) + '.pdf';
        compiling = true;
        refresh();
        try {
            const blob = await compileBook(book, {page_range: pageRange, include_grid: grid});
            if (closed) return;
            if (token !== revision) throw new Error('The manuscript or export selection changed. Compile again.');
            if (value === 'download') download(blob, filename);
            else {
                if (proofUrl) URL.revokeObjectURL(proofUrl);
                proofUrl = URL.createObjectURL(blob);
            }
            return value === 'download' ? 'PDF downloaded.' : 'PDF proof ready.';
        } finally {
            compiling = false;
            if (!closed) refresh();
        }
    }
    function handle(role, value, row) {
        switch (role) {
            case 'project':
                if (value === 'save') return bookJson();
                if (value === 'open') { row.file.click(); return; }
                if (value === 'new') {
                    if (!view.confirm('Start a new manuscript? Download the current manuscript first to keep a copy.')) return;
                    load(createBook());
                    return 'New manuscript started.';
                }
                break;
            case 'title':
                if (!value.trim()) throw new Error('Enter a book title.');
                book.title = value;
                book.modified_at = new Date().toISOString();
                changed(); break;
            case 'page-title':
                if (!value.trim()) throw new Error('Enter a page title.');
                configurePage(book, pageId, {title: value}); changed(); break;
            case 'find': query = value; break;
            case 'find-type': typeQuery = value; break;
            case 'matches': if (value) selectPage(...JSON.parse(value)); break;
            case 'page': case 'layout-page': selectPage(value); break;
            case 'block': case 'layout-block': selectBlock(value); break;
            case 'pages': return pageAction(value);
            case 'blocks': return blockAction(value);
            case 'insert': {
                if (value === '@png') { row.file.click(); return; }
                const item = value === 'text' && !own(book.widget_templates, 'text') ? insertProse() : addBlock(book, pageId, value);
                selectBlock(item.widget_id);
                changed();
                return blockLabel(item) + ' inserted.';
            }
            case 'body':
                if (block() && (block().kind === 'code-block' || !contentKey(block()))) {
                    codeDraft = value;
                    return 'Unsubmitted draft. Ctrl+Enter to submit, Esc to discard.';
                }
                updateBody(value);
                break;
            case 'inspector': inspector = value; break;
            case 'paper': case 'orientation': currentPaper()[role] = value; break;
            case 'page-settings': currentPaper().source = value; break;
            case 'apply-page': return applyPaper(value);
            case 'block-name':
                updateBlock(book, pageId, blockId, {name: value});
                blockDraft = undefined; changed(); break;
            case 'block-settings': blockDraft = value; break;
            case 'program-source': programDraft = value; break;
            case 'submit-program':
                if (!block() || block().locked) throw new Error('Select an unlocked block.');
                updateBlock(book, pageId, blockId, {program: programDraft ?? block().program});
                programDraft = undefined; changed();
                return 'Drawing program saved.';
            case 'x': case 'y': case 'width': case 'height': {
                if ((!value.trim()) || !Number.isSafeInteger(Number(value))) throw new Error('Enter a whole number of pixels.');
                if (!block() || block().locked) throw new Error('Select an unlocked block.');
                updateBlock(book, pageId, blockId, {[role]: Number(value)});
                blockDraft = undefined; changed(); break;
            }
            case 'apply-block': return applyBlock(value);
            case 'export-mode': exportMode = value; releaseProof(); break;
            case 'range': range = value; releaseProof(); break;
            case 'grid': grid = value === 'on'; releaseProof(); break;
            case 'export': return publish(value);
        }
    }

    function drawLayout(row) {
        const owner = page();
        const signature = [revision, owner.page_id, blockId].join('/');
        if (signature === row.signature) return;
        row.signature = signature;
        const paper = element('div', 'book-paper');
        paper.style.aspectRatio = owner.width_px + ' / ' + owner.height_px;
        paper.style.backgroundColor = owner.background;
        if (owner.grid?.enabled) {
            paper.classList.add('with-grid');
            paper.style.setProperty('--book-grid-x', (100 * owner.grid.spacing / owner.width_px) + '%');
            paper.style.setProperty('--book-grid-y', (100 * owner.grid.spacing / owner.height_px) + '%');
            paper.style.setProperty('--book-grid-ink', owner.grid.fill);
        }
        const visible = owner.widgets.filter(item => item.visible !== false).sort((a, b) => a.z - b.z);
        for (const item of visible) {
            const box = element('button', 'book-paper-block', blockLabel(item));
            box.type = 'button';
            box.dataset.block = item.widget_id;
            box.setAttribute('aria-label', blockLabel(item) + (item.locked ? ', locked' : ''));
            box.setAttribute('aria-pressed', String(item.widget_id === blockId));
            if (item.widget_id === blockId) box.classList.add('selected');
            for (const [key, extent, scale] of [['left','x',owner.width_px], ['top','y',owner.height_px], ['width','width',owner.width_px], ['height','height',owner.height_px]]) {
                box.style[key] = (100 * item[extent] / scale) + '%';
            }
            if (item.kind === 'png_image' && item.properties.data_base64) {
                const image = element('img');
                image.alt = ''; image.draggable = false;
                image.src = 'data:image/png;base64,' + item.properties.data_base64;
                box.append(image);
            }
            paper.append(box);
        }
        const caption = element('figcaption', '', owner.title + ' · ' + owner.width_mm + ' × ' + owner.height_mm + ' mm · ' +
            visible.length + (visible.length === 1 ? ' visible block' : ' visible blocks'));
        row.control.replaceChildren(paper, caption);
    }
    function bindLayout(row) {
        let drag;
        const focusSelected = () => [...row.control.querySelectorAll('[data-block]')].find(box => box.dataset.block === blockId)?.focus({preventScroll:true});
        function place(id, x, y) {
            const target = page().widgets.find(item => item.widget_id === id);
            if (!target) return;
            if (target.widget_id !== blockId) selectBlock(id);
            if (!target.locked && x !== undefined) {
                updateBlock(book, pageId, id, {
                    x: Math.max(0, Math.min(Math.round(x), Math.max(0, page().width_px - target.width))),
                    y: Math.max(0, Math.min(Math.round(y), Math.max(0, page().height_px - target.height)))
                });
                blockDraft = undefined;
                changed();
            }
            refresh();
            focusSelected();
            if (row.widget.type === 'input') return onEvent?.({ widgetId: row.widget.id, event: 'change', value: valueOf('layout') });
        }
        row.place = place;
        row.control.addEventListener('click', event => {
            const id = event.target.closest('[data-block]')?.dataset.block;
            if (id && id !== blockId) place(id);
        });
        row.control.addEventListener('keydown', event => {
            const delta = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]}[event.key];
            const id = event.target.closest('[data-block]')?.dataset.block;
            if (!id || !delta) return;
            event.preventDefault();
            const target = page().widgets.find(item => item.widget_id === id);
            const step = event.shiftKey ? 10 : 1;
            place(id, target.x + delta[0] * step, target.y + delta[1] * step);
        });
        row.control.addEventListener('pointerdown', event => {
            const box = event.target.closest('[data-block]');
            if (!box || event.button !== 0 || !event.isPrimary) return;
            const target = page().widgets.find(item => item.widget_id === box.dataset.block);
            if (target.locked) return;
            const bounds = box.parentElement.getBoundingClientRect();
            if (!bounds.width || !bounds.height) return;
            drag = { target, box, pointer: event.pointerId, x: event.clientX, y: event.clientY, bounds };
            box.setPointerCapture(event.pointerId);
        });
        row.control.addEventListener('pointermove', event => {
            if (!drag || drag.pointer !== event.pointerId) return;
            drag.box.style.transform = 'translate(' + (event.clientX - drag.x) + 'px,' + (event.clientY - drag.y) + 'px)';
        });
        row.control.addEventListener('pointercancel', () => {
            if (drag) drag.box.style.transform = '';
            drag = null;
        });
        row.control.addEventListener('pointerup', event => {
            if (!drag || drag.pointer !== event.pointerId) return;
            const {target, box, x, y, bounds} = drag;
            drag = null;
            box.style.transform = '';
            if (event.clientX === x && event.clientY === y) return;
            place(target.widget_id, target.x + (event.clientX - x) * page().width_px / bounds.width,
                target.y + (event.clientY - y) * page().height_px / bounds.height);
        });
        row.hint.textContent = 'Drag a block to position it. Arrow keys move one pixel, Shift+arrow moves ten.';
    }
    function drawProof(row) {
        const signature = JSON.stringify([revision, proofUrl]);
        if (row.signature === signature) return;
        row.signature = signature;
        let missing;
        try {
            const selection = exportRange();
            if (!selection) throw new Error('Enter a page range such as 1-3, 5.');
            missing = linkedBookImages(book, selection);
        } catch (error) {
            row.control.replaceChildren(element('p', 'book-proof-hint', error.message));
            return;
        }
        if (missing.length) {
            const intro = element('p', 'book-proof-hint', 'Embed the linked images for the selected pages.');
            // Resolving one path must keep the other file selections and previews in this manuscript.
            const next = new Map();
            for (const group of missing) {
                const key = JSON.stringify([group.path, group.references]);
                const existing = row.pickerBook === book && row.pickers?.get(key);
                next.set(key, existing || linkedImagePicker(group, row));
            }
            row.pickerBook = book;
            row.pickers = next;
            row.control.replaceChildren(intro, ...next.values());
            return;
        }
        row.pickers = undefined;
        if (!proofUrl) {
            row.control.replaceChildren(element('p', 'book-proof-hint', 'Choose Preview PDF to check the compiled pages.'));
            return;
        }
        const frame = element('iframe', 'book-proof');
        frame.title = 'Compiled PDF of ' + book.title;
        frame.src = proofUrl;
        const open = element('a', 'book-proof-open', 'Open PDF in a new tab');
        open.href = proofUrl;
        open.target = '_blank';
        open.rel = 'noopener';
        row.control.replaceChildren(frame, open);
    }
    function linkedImagePicker(group, row) {
        const panel = element('fieldset', 'book-linked-png');
        panel.dataset.sourcePath = group.path;
        panel.append(element('legend', '', group.filename), element('code', '', group.path));
        const uses = element('ul');
        for (const item of group.references) uses.append(element('li', '', item.pageTitle + ' · ' + item.blockName));
        panel.append(uses);
        const label = element('label', 'book-caption', 'Choose PNG for ' + group.filename);
        const file = element('input');
        file.type = 'file'; file.accept = '.png,image/png';
        label.append(file);
        const details = element('div', 'book-linked-selection');
        const message = element('p', 'book-hint');
        message.setAttribute('role', 'status');
        panel.append(label, details, message);
        let request = 0;
        file.addEventListener('change', async () => {
            const selected = file.files[0];
            const ticket = ++request;
            const current = () => !closed && ticket === request && mounted.get(row.widget.id) === row &&
                row.control.contains(panel);
            details.replaceChildren();
            message.textContent = '';
            if (!selected) return;
            try {
                const {base64, image} = await readPng(selected);
                if (!current()) return;
                image.alt = 'Selected image ' + selected.name;
                const name = element('p', '', selected.name + ' · ' + image.naturalWidth + ' × ' + image.naturalHeight + ' px');
                if (selected.name !== group.filename) {
                    name.append(element('strong', '', 'Selected for the link “' + group.filename + '”.'));
                }
                const attach = element('button', 'primary', 'Embed PNG');
                attach.type = 'button';
                attach.addEventListener('click', () => {
                    if (!current()) return;
                    try {
                        embedLinkedBookImage(book, group, base64);
                        blockDraft = undefined;
                        changed();
                        indicate('proof', 'Embedded ' + selected.name + ' in ' + group.references.length +
                            (group.references.length === 1 ? ' block.' : ' blocks.'));
                        refresh();
                    } catch (error) { message.textContent = error.message; }
                });
                details.append(image, name, attach);
            } catch (error) {
                if (current()) message.textContent = error.message;
            }
        });
        return panel;
    }
    function refresh() {
        let warningShown = false;
        const container = mounted.values().next().value?.wrapper.parentElement;
        if (container) {
            const order = Array.from(container.children, row => row.dataset.bookRole || '').join(',');
            container.classList.toggle('book-write-grid', order === writeOrder);
        }
        const hasInspector = [...mounted.values()].some(row => row.role === 'inspector');
        for (const row of mounted.values()) {
            const { role, spec, wrapper, control } = row;
            // Standalone templates in Studio have no inspector to switch their section.
            wrapper.hidden = (hasInspector && ((spec.section === 'paper' && inspector !== 'page') ||
                (spec.section === 'object' && inspector !== 'block') || (spec.section === 'program' && inspector !== 'program'))) || (role === 'range' && exportMode !== 'range' &&
                [...mounted.values()].some(other => other.role === 'export-mode'));
            if (propertyRoles.has(role)) continue;
            if (role === 'layout') drawLayout(row);
            else if (role === 'proof') drawProof(row);
            else {
                if (spec.base === 'dropdown') {
                    const pairs = selectOptions(row);
                    const signature = JSON.stringify(pairs);
                    if (signature !== row.signature) {
                        const items = pairs.map(([value, label]) => {
                            const option = element('option', '', label);
                            option.value = value;
                            return option;
                        });
                        control.replaceChildren(...items);
                        row.signature = signature;
                    }
                }
                const next = valueOf(role);
                if (!row.editing && control.value !== next) control.value = next;
                control.disabled = (role === 'export' && compiling) || (role === 'body' && Boolean(block()?.locked)) ||
                    (['block-name','program-source','submit-program', ...axes].includes(role) && (!block() || block().locked)) ||
                    (['apply-block','block-settings','blocks'].includes(role) && !block()) ||
                    (role === 'matches' && control.options.length <= 1);
                if (role === 'body') {
                    control.placeholder = block() ? 'Write here…' : 'Begin writing on this page…';
                    const isCode = block()?.kind === 'code-block';
                    control.classList.toggle('book-code', isCode || (block() && !contentKey(block())));
                    control.spellcheck = !isCode;
                    row.hint.textContent = isCode || (block() && !contentKey(block())) ? 'Ctrl+Enter submits. Esc discards unsubmitted edits.' : '';
                }
            }
            const showWarning = storageIssue && !warningShown && !wrapper.hidden;
            const message = showWarning ? storageIssue : feedbackRole === role ? feedback : '';
            if (showWarning) warningShown = true;
            if (row.report.textContent !== message) row.report.textContent = message;
            row.report.classList.toggle('book-error', Boolean(showWarning || feedbackError));
        }
        properties.refresh();
    }
    function render(widget) {
        const role = widget.template.bookRole;
        const spec = catalog.get(role);
        if (propertyRoles.has(role)) {
            const wrapper = properties.render(widget);
            wrapper.dataset.bookSection = spec.section;
            mounted.set(widget.id, {role, spec, wrapper});
            return wrapper;
        }
        const wrapper = element('div', 'book-field');
        wrapper.dataset.bookSection = spec.section || 'content';
        wrapper.style.setProperty('--book-area', role);
        const label = element('label', 'book-caption', widget.label);
        const control = element(spec.base === 'button' ? 'button' : spec.base === 'dropdown' ? 'select' :
            spec.base === 'output' || role === 'layout' ? 'figure' :
            ['body','page-settings','block-settings','program-source'].includes(role) ? 'textarea' : 'input');
        control.setAttribute('aria-label', widget.label);
        if (spec.base === 'search') {
            control.type = 'search';
            control.autocomplete = 'off';
            control.placeholder = role === 'find' ? 'Find a page or passage…' : 'Search available block types…';
        } else if (role === 'range') control.placeholder = '1-3, 5';
        else if (axes.includes(role)) {
            control.type = 'number'; control.step = '1';
            if (role === 'width' || role === 'height') control.min = '16';
        }
        if (control.tagName === 'TEXTAREA') {
            control.rows = role === 'body' ? 12 : 9;
            control.spellcheck = role === 'body';
        }
        if (spec.base === 'button') {
            control.type = 'button'; control.className = 'primary'; control.textContent = widget.label;
            wrapper.append(control);
        } else if (spec.base === 'output' || role === 'layout') wrapper.append(label, control);
        else { label.append(control); wrapper.append(label); }
        const hint = element('small', 'book-hint');
        const report = element('small', 'book-result');
        report.setAttribute('role', 'status');
        wrapper.append(hint, report);
        const row = {widget, role, spec, wrapper, control, hint, report};
        mounted.set(widget.id, row);
        if (role === 'layout') bindLayout(row);
        if (role === 'program-source') hint.textContent = 'The browser compiler accepts drawing calls and property lookups. Export JSON to run full Python hooks in PDF Widget Matrix.';
        if (role === 'project' && !simulation) hint.textContent = 'Draft saves in this browser. Download JSON to keep a copy.';
        function finish(eventValue, result, error) {
            if (closed || mounted.get(widget.id) !== row) return;
            indicate(role, error?.message || result || '', Boolean(error));
            refresh();
            return onEvent?.({widgetId: widget.id, event: spec.base === 'button' ? 'click' : 'change', value: eventValue, error: error?.message || null});
        }
        function interact(value, action = () => handle(spec.kind ? 'insert' : role, value, row)) {
            try {
                const result = action();
                if (result && typeof result.then === 'function') return result.then(message => finish(value, message), error => finish(value, '', error));
                return finish(value, result);
            } catch (error) { return finish(value, '', error); }
        }
        row.interact = interact;
        if (role === 'project' || role === 'insert' || spec.kind === 'png_image') {
            const embedsImage = role !== 'project';
            const file = element('input');
            file.type = 'file';
            file.accept = embedsImage ? '.png,image/png' : '.json,application/json';
            file.hidden = true;
            file.addEventListener('change', () => {
                const selected = file.files[0];
                if (!selected) return;
                file.value = '';
                const prior = revision;
                if (embedsImage) {
                    const targetPage = pageId;
                    interact('@png', async () => {
                        const {base64} = await readPng(selected);
                        if (closed || mounted.get(widget.id) !== row) return;
                        if (prior !== revision || pageId !== targetPage) throw new Error('The page changed while importing. Choose the image again.');
                        const image = addBlock(book, pageId, 'png_image');
                        updateBlock(book, pageId, image.widget_id, {name: selected.name, properties: {path: '', data_base64: base64}});
                        selectBlock(image.widget_id);
                        changed();
                        return 'Embedded ' + selected.name + '.';
                    });
                    return;
                }
                interact('open', async () => {
                    const imported = importBook(await selected.text());
                    if (closed || mounted.get(widget.id) !== row) return;
                    if (revision !== prior) throw new Error('The manuscript changed while opening. Choose the file again.');
                    if (dirty || saved) {
                        if (!view.confirm('Replace the current manuscript with “' + imported.title + '”?')) return;
                    }
                    load(imported);
                    return 'Opened ' + imported.title + '.';
                });
            });
            wrapper.append(file);
            row.file = file;
        }
        if (role === 'body') {
            control.addEventListener('keydown', event => {
                if (codeDraft === null) return;
                if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                    event.preventDefault();
                    interact(control.value, submitBody);
                } else if (event.key === 'Escape') {
                    event.preventDefault();
                    interact(blockText(block()), () => { codeDraft = null; return 'Draft discarded.'; });
                }
            });
        }
        if (spec.base !== 'output' && role !== 'layout') {
            const live = spec.base === 'search' || ['body','page-settings','block-settings','program-source','range'].includes(role);
            if (!live && control.tagName === 'INPUT') control.addEventListener('input', () => { row.editing = true; });
            control.addEventListener(spec.base === 'button' ? 'click' : live ? 'input' : 'change', () => {
                row.editing = false;
                interact(control.value);
            });
        }
        return wrapper;
    }
    if (!simulation) view?.addEventListener('pagehide', flush);
    return {
        render, refresh, readValue: widget => propertyRoles.has(widget.template.bookRole) ? properties.readValue(widget) : valueOf(widget.template.bookRole),
        manuscript(source) {
            if (source !== undefined) {
                load(importBook(typeof source === 'string' ? source : JSON.stringify(source)));
                refresh();
            }
            return JSON.parse(exportBook(book));
        },
        invokeWidget(widget, value) {
            const row = mounted.get(widget.id);
            if (!row) throw new Error('Book control is no longer mounted.');
            if (propertyRoles.has(row.role)) return properties.invokeWidget(widget, value);
            if (row.control.disabled) throw new Error(widget.label + ' is disabled.');
            if (row.role === 'layout') {
                const {widget_id, x, y} = JSON.parse(value);
                if (!page().widgets.some(item => item.widget_id === widget_id)) throw new Error('Unknown layout block.');
                if ((x !== undefined || y !== undefined) && ![x,y].every(Number.isFinite)) throw new Error('Expected layout coordinates x and y.');
                return row.place(widget_id, x, y);
            }
            if (row.control.options && !Array.from(row.control.options).some(option => option.value === value)) {
                throw new Error('Choose an available value for ' + widget.label + '.');
            }
            row.editing = false;
            return row.interact(value ?? '');
        },
        resetPage() {
            flush();
            properties.resetPage();
            mounted.clear();
            feedback = '';
            codeDraft = null;
        },
        dispose() {
            closed = true;
            if (!simulation) view?.removeEventListener('pagehide', flush);
            flush();
            releaseProof();
            properties.resetPage();
            mounted.clear();
        }
    };
}
