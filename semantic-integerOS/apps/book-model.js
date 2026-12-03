import { DEFAULT_PAGE, DEFAULT_EXPORT, PAPER_SIZES, TEMPLATES } from './book-matrix-catalog.js';
import { LEGACY_CODE } from './book-legacy-code.js';
export { PAPER_SIZES, TEMPLATES };

const SCHEMA = 'mathematics.whiteboard.session.v1';
const configKinds = new Set(['widget_configuration', 'page_configuration']);
const pageKeys = Object.keys(DEFAULT_PAGE);
const recordKeys = new Set(['name', 'x', 'y', 'width', 'height', 'z', 'locked', 'visible', 'program']);
const uid = prefix => prefix + '_' + crypto.randomUUID().replaceAll('-', '').slice(0, 16);
const timestamp = () => new Date().toISOString();
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const copy = value => structuredClone(value);

function integer(value, field, minimum = Number.MIN_SAFE_INTEGER) {
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum) {
        throw new Error(field + ' must be a whole number' + (minimum > Number.MIN_SAFE_INTEGER ? ' of at least ' + minimum : '') + '.');
    }
    return value;
}

function merge(base, patch) {
    return Object.fromEntries(Object.entries({ ...base, ...patch }).map(([key, value]) => [
        key, Object.hasOwn(patch, key) && Object.hasOwn(base, key) && object(base[key]) && object(value)
            ? merge(base[key], value) : copy(value)
    ]));
}

function same(first, second) {
    if (first === second) return true;
    if (Array.isArray(first) && Array.isArray(second)) return first.length === second.length && first.every((v, i) => same(v, second[i]));
    if (!object(first) || !object(second)) return false;
    const keys = Object.keys(first);
    return keys.length === Object.keys(second).length && keys.every(key => Object.hasOwn(second, key) && same(first[key], second[key]));
}

// Matrix only upgrades a known stock program. Existing placed widget colours
// are retained. New instances get the current palette only for a stock template.
function migrateCode(record, template = false) {
    if (record.kind !== 'code-block') return;
    const current = TEMPLATES['code-block'];
    if (record.program?.replace(/\r\n?/g, '\n') === LEGACY_CODE.program) record.program = current.program;
    if (template && record.program === current.program) {
        const signature = value => Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'program' && key !== 'modified_at'));
        if (same(signature(record), signature(LEGACY_CODE))) {
            record.properties = copy(current.properties);
            record.properties_schema = copy(current.properties_schema);
        }
    }
}

function findPage(book, pageId) {
    const page = book.pages.find(item => item.page_id === pageId);
    if (!page) throw new Error('Page no longer exists.');
    return page;
}

function findWidget(page, widgetId) {
    const widget = page.widgets.find(item => item.widget_id === widgetId);
    if (!widget) throw new Error('Widget no longer exists on this page.');
    return widget;
}

function findTemplate(book, kind) {
    if (Object.hasOwn(book.widget_templates, kind)) return book.widget_templates[kind];
    return Object.hasOwn(TEMPLATES, kind) ? TEMPLATES[kind] : null;
}

export function createBook(title = 'Untitled book') {
    const book = {
        schema: SCHEMA, schema_version: 1, app: 'Book Weaver', session_id: uid('s'), title,
        created_at: timestamp(), modified_at: timestamp(), page_model: copy(DEFAULT_PAGE),
        widget_templates: {}, plugins: {}, export_settings: copy(DEFAULT_EXPORT), pages: []
    };
    addPage(book, 'Page 1');
    return book;
}

export function addPage(book, title = 'Page ' + (book.pages.length + 1)) {
    const page = {
        ...copy(book.page_model), schema_version: 1, page_id: uid('p'), title, widgets: [],
        created_at: timestamp(), modified_at: timestamp()
    };
    book.pages.push(page);
    book.modified_at = timestamp();
    return page;
}

export function duplicatePage(book, pageId) {
    const original = findPage(book, pageId);
    const page = copy(original);
    page.page_id = uid('p');
    page.title += ' copy';
    page.created_at = page.modified_at = timestamp();
    const replacements = new Map([[pageId, page.page_id]]);
    for (const widget of page.widgets) {
        const id = uid('w');
        replacements.set(widget.widget_id, id);
        widget.widget_id = id;
        widget.created_at = widget.modified_at = page.created_at;
    }
    for (const widget of page.widgets) {
        if (configKinds.has(widget.kind) && Array.isArray(widget.properties.target_ids)) {
            widget.properties.target_ids = widget.properties.target_ids.map(id => replacements.get(id) ?? id);
        }
    }
    book.pages.splice(book.pages.indexOf(original) + 1, 0, page);
    book.modified_at = timestamp();
    return page;
}

export function deletePage(book, pageId) {
    if (book.pages.length <= 1) throw new Error('Keep at least one page in the book.');
    const index = book.pages.indexOf(findPage(book, pageId));
    book.pages.splice(index, 1);
    book.modified_at = timestamp();
    return book.pages[Math.max(0, index - 1)];
}

export function movePage(book, pageId, offset) {
    const page = findPage(book, pageId);
    const index = book.pages.indexOf(page);
    const target = Math.max(0, Math.min(index + integer(offset, 'Offset'), book.pages.length - 1));
    if (index === target) return page;
    book.pages.splice(index, 1);
    book.pages.splice(target, 0, page);
    book.modified_at = timestamp();
    return page;
}

function color(value) {
    if (typeof value !== 'string' || !value.trim() || (globalThis.CSS && !CSS.supports('color', value))) {
        throw new Error('Choose a valid colour.');
    }
    return value;
}

function pageSettings(base, patch) {
    if (!object(patch)) throw new Error('Page settings must be an object.');
    const result = merge(base, Object.fromEntries(Object.entries(patch).filter(([key]) => pageKeys.includes(key) || key === 'title')));
    const changed = key => Object.hasOwn(patch, key) && patch[key] !== base[key];
    const dpi = integer(result.dpi, 'DPI', 1);
    if (!Object.hasOwn(PAPER_SIZES, result.paper) && result.paper !== 'Custom') throw new Error('Unknown paper size.');
    if (!['portrait', 'landscape'].includes(result.orientation)) throw new Error('Choose portrait or landscape.');
    const named = changed('paper') && result.paper !== 'Custom';
    const physical = {};
    for (const [axis, position] of [['width', 0], ['height', 1]]) {
        const mm = axis + '_mm', px = axis + '_px';
        let length = result[mm];
        if (named) {
            length = PAPER_SIZES[result.paper][result.orientation === 'landscape' ? 1 - position : position];
            if (changed(mm) && Math.abs(length - result[mm]) > 0.01) throw new Error('Custom dimensions conflict with the selected paper size.');
        } else if (changed(px) && !changed(mm)) {
            length = integer(result[px], axis + ' in pixels', 16) * 25.4 / dpi;
        }
        if (!Number.isFinite(length) || length <= 0) throw new Error('Page dimensions must be positive finite numbers.');
        physical[axis] = length;
    }
    let { width, height } = physical;
    const resized = ['width_mm', 'height_mm', 'width_px', 'height_px'].some(changed);
    if (Object.hasOwn(patch, 'orientation') || !resized) {
        if ((result.orientation === 'portrait' && width > height) || (result.orientation === 'landscape' && height > width)) [width, height] = [height, width];
    } else result.orientation = width > height ? 'landscape' : 'portrait';
    for (const [axis, length] of [['width', width], ['height', height]]) {
        const px = axis + '_px', mm = axis + '_mm';
        const pixels = Math.round(length * dpi / 25.4);
        integer(pixels, axis + ' in pixels', 16);
        if (changed(px) && (changed(mm) || named) && result[px] !== pixels) throw new Error('Millimetres and pixel dimensions conflict.');
        result[mm] = length;
        result[px] = pixels;
    }
    if (result.paper !== 'Custom') {
        const [short, long] = PAPER_SIZES[result.paper];
        if (Math.abs(Math.min(width, height) - short) > .01 || Math.abs(Math.max(width, height) - long) > .01) result.paper = 'Custom';
    }
    if (!object(result.grid) || typeof result.grid.enabled !== 'boolean') throw new Error('Invalid page grid.');
    color(result.background);
    color(result.grid.fill);
    integer(result.grid.spacing, 'Grid spacing', 1);
    if (Object.hasOwn(result, 'title') && typeof result.title !== 'string') throw new Error('Page title must be text.');
    return result;
}

export function configurePage(book, pageId, patch, { setDefaults = false, scaleWidgets = false } = {}) {
    const ids = pageId === null ? book.pages.map(p => p.page_id) : Array.isArray(pageId) ? pageId : [pageId];
    const prepared = [...new Set(ids)].map(id => {
        const page = findPage(book, id);
        const oldSettings = Object.fromEntries([...pageKeys, 'title'].map(key => [key, page[key]]));
        const settings = pageSettings(oldSettings, patch);
        const sx = settings.width_px / page.width_px, sy = settings.height_px / page.height_px;
        const bounds = scaleWidgets && (sx !== 1 || sy !== 1) ? page.widgets.map(widget => ({
            x: Math.round(widget.x * sx), y: Math.round(widget.y * sy),
            width: Math.max(16, Math.round(widget.width * sx)), height: Math.max(16, Math.round(widget.height * sy))
        })) : [];
        return { page, settings, bounds, changed:!same(oldSettings, settings) };
    });
    const defaults = setDefaults && pageSettings(book.page_model, Object.fromEntries(Object.entries(patch).filter(([key]) => pageKeys.includes(key))));
    for (const { page, settings, bounds, changed } of prepared) {
        if (!changed) continue;
        Object.assign(page, settings, { modified_at: timestamp() });
        bounds.forEach((box, i) => Object.assign(page.widgets[i], box, { modified_at: timestamp() }));
        book.modified_at = timestamp();
    }
    if (setDefaults && !same(book.page_model, defaults)) {
        book.page_model = defaults;
        book.modified_at = timestamp();
    }
    return prepared[0]?.page;
}

export function addBlock(book, pageId, kind) {
    const page = findPage(book, pageId);
    const template = findTemplate(book, kind);
    if (!template) throw new Error('Unknown widget type.');
    const x = Math.min(48, Math.floor(page.width_px / 12));
    const width = Math.max(16, Math.min(template.width, page.width_px - 2 * x));
    const height = Math.max(16, Math.min(template.height, page.height_px - 2 * x));
    const prior = page.widgets.at(-1);
    const after = prior ? prior.y + prior.height + 16 : x;
    const y = after + height <= page.height_px ? after : x;
    const widget = {
        schema_version: 1, widget_id: uid('w'), kind, name: template.name, x, y, width, height,
        z: Math.max(-1, ...page.widgets.map(w => w.z)) + 1, locked: false, visible: true,
        properties: copy(template.properties), program: template.program,
        template_version: template.template_version ?? 1, template_source: copy(template.source ?? {kind:'session'}),
        created_at: timestamp(), modified_at: timestamp()
    };
    page.widgets.push(widget);
    book.modified_at = page.modified_at = timestamp();
    return widget;
}

function validateProperty(name, value, descriptor) {
    switch (descriptor?.type) {
    case 'int': case 'integer': integer(value, name); break;
    case 'number': case 'float': if (!Number.isFinite(value)) throw new Error(name + ' must be a number.'); break;
    case 'boolean': case 'bool': if (typeof value !== 'boolean') throw new Error(name + ' must be true or false.'); break;
    case 'object': case 'dict': if (!object(value)) throw new Error(name + ' must be an object.'); break;
    case 'array': case 'list': if (!Array.isArray(value)) throw new Error(name + ' must be an array.'); break;
    case 'str': case 'string': if (typeof value !== 'string') throw new Error(name + ' must be text.'); break;
    }
    if (descriptor?.choices && !descriptor.choices.includes(value)) throw new Error('Invalid choice for ' + name + '.');
    if (typeof value === 'number' && (value < descriptor?.min || value > descriptor?.max)) throw new Error(name + ' is out of range.');
}

function stagedBlock(book, widget, patch, onlyExisting) {
    if (!object(patch)) throw new Error('Widget settings must be an object.');
    const updates = {};
    for (const [key, value] of Object.entries(patch)) {
        if (key === 'properties') {
            if (!object(value)) throw new Error('Properties must be an object.');
            const schema = findTemplate(book, widget.kind)?.properties_schema ?? {};
            const accepted = Object.entries(value).filter(([name]) => !onlyExisting || Object.hasOwn(widget.properties, name) || Object.hasOwn(schema, name));
            for (const [name, v] of accepted) validateProperty(name, v, Object.hasOwn(schema, name) ? schema[name] : undefined);
            updates.properties = merge(widget.properties, Object.fromEntries(accepted));
        } else {
            if (!recordKeys.has(key)) throw new Error('Unknown widget setting ' + key + '.');
            if (['x', 'y', 'z', 'width', 'height'].includes(key)) integer(value, key, ['width','height'].includes(key) ? 16 : undefined);
            if (['name','program'].includes(key) && typeof value !== 'string') throw new Error(key + ' must be text.');
            if (['visible','locked'].includes(key) && typeof value !== 'boolean') throw new Error(key + ' must be true or false.');
            updates[key] = value;
        }
    }
    return updates;
}

export function configureBlocks(book, widgetIds, patch, { onlyExisting = false } = {}) {
    const wanted = new Set(widgetIds);
    const changes = [];
    for (const page of book.pages) for (const widget of page.widgets) {
        if (!wanted.delete(widget.widget_id)) continue;
        const update = stagedBlock(book, widget, patch, onlyExisting);
        if (Object.entries(update).some(([key, value]) => !same(widget[key], value))) changes.push([page, widget, update]);
    }
    if (wanted.size) throw new Error('A target widget no longer exists.');
    for (const [page, widget, update] of changes) {
        Object.assign(widget, update);
        book.modified_at = page.modified_at = widget.modified_at = timestamp();
    }
    return changes.map(([,widget]) => widget);
}

export function updateBlock(book, pageId, widgetId, patch) {
    const widget = findWidget(findPage(book, pageId), widgetId);
    configureBlocks(book, [widgetId], patch);
    return widget;
}

export function deleteBlock(book, pageId, widgetId) {
    const page = findPage(book, pageId);
    const widget = findWidget(page, widgetId);
    page.widgets.splice(page.widgets.indexOf(widget), 1);
    book.modified_at = page.modified_at = timestamp();
}

export function applyConfiguration(book, pageId, widgetId) {
    const owner = findPage(book, pageId), card = findWidget(owner, widgetId), p = card.properties;
    if (!configKinds.has(card.kind)) throw new Error('Select a configuration card.');
    if (!p.enabled) return { widgets: 0, pages: 0, message: 'Configuration is disabled.' };
    if (!['page', 'session', 'ids'].includes(p.scope)) throw new Error('Invalid configuration scope.');
    const pages = p.scope === 'page' ? [owner] : book.pages;
    const ids = new Set(p.target_ids);
    if (card.kind === 'page_configuration') {
        const targets = p.scope === 'ids' ? [...ids] : pages.map(page => page.page_id);
        configurePage(book, targets, p.page_updates, {setDefaults:p.set_defaults, scaleWidgets:p.scale_widgets});
        return {widgets:0, pages:targets.length, message:'Updated ' + targets.length + ' page(s).'};
    }
    const targets = pages.flatMap(page => page.widgets).filter(widget => !configKinds.has(widget.kind)
        && (p.include_locked || !widget.locked) && (!p.kind_filter || widget.kind === p.kind_filter)
        && (p.scope !== 'ids' || ids.has(widget.widget_id)));
    const changed = configureBlocks(book, targets.map(w => w.widget_id), {...p.record_updates, properties:p.property_updates}, {onlyExisting:p.only_existing});
    return {widgets:changed.length, pages:0, message:'Updated ' + changed.length + ' widget(s).'};
}

export function importBook(json) {
    const book = JSON.parse(json);
    if (!object(book) || book.schema !== SCHEMA || !Array.isArray(book.pages) || !book.pages.length || typeof book.title !== 'string') {
        throw new Error('Expected a PDF Widget Matrix session with a title and at least one page.');
    }
    book.widget_templates ??= {};
    if (!object(book.widget_templates)) throw new Error('Invalid widget template registry.');
    for (const [kind, template] of Object.entries(book.widget_templates)) {
        if (!object(template) || !object(template.properties) || typeof template.program !== 'string' || !template.name) throw new Error('Invalid template ' + kind + '.');
        migrateCode(template, true);
    }
    function readSettings(raw) {
        const settings = merge(DEFAULT_PAGE, Object.fromEntries(Object.entries(raw ?? {}).filter(([key]) => pageKeys.includes(key))));
        if (!raw?.orientation && settings.width_mm > settings.height_mm) settings.orientation = 'landscape';
        return pageSettings(settings, {});
    }
    book.page_model = readSettings(book.page_model);
    book.export_settings = merge(DEFAULT_EXPORT, book.export_settings ?? {});
    const ids = new Set();
    function unique(id) {
        if (typeof id !== 'string' || !id || ids.has(id)) throw new Error('Pages and widgets require unique IDs.');
        ids.add(id);
    }
    for (const [index, page] of book.pages.entries()) {
        if (!object(page) || !Array.isArray(page.widgets)) throw new Error('Invalid page.');
        unique(page.page_id);
        Object.assign(page, readSettings(page));
        page.title ??= 'Page ' + (index + 1);
        if (typeof page.title !== 'string') throw new Error('Page title must be text.');
        for (const [i, widget] of page.widgets.entries()) {
            if (!object(widget) || typeof widget.kind !== 'string' || !object(widget.properties)) throw new Error('Invalid book widget.');
            unique(widget.widget_id);
            const template = findTemplate(book, widget.kind);
            widget.name ??= template?.name ?? widget.kind;
            widget.x ??= 80; widget.y ??= 80;
            widget.width ??= template?.width ?? 240; widget.height ??= template?.height ?? 160;
            widget.z ??= i; widget.locked ??= false; widget.visible ??= true;
            widget.program ??= template?.program ?? '';
            migrateCode(widget);
            for (const key of ['x','y','width','height','z']) integer(widget[key], key, ['width','height'].includes(key) ? 16 : undefined);
            if (typeof widget.name !== 'string' || typeof widget.program !== 'string'
                || typeof widget.locked !== 'boolean' || typeof widget.visible !== 'boolean') throw new Error('Invalid widget record.');
        }
    }
    return book;
}

export function exportBook(book) {
    // Matrix replaces its registry when loading a saved session with any
    // template records. Include installed types alongside session overrides.
    return JSON.stringify({...book, widget_templates:{...TEMPLATES, ...book.widget_templates}}, null, 2);
}

export async function compileBook(book, options = {}) {
    const response = await fetch(new URL('./book-compile.php', import.meta.url), {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ book, options: { ...options, one_file_per_page:false } })
    });
    if (!response.ok || response.headers.get('Content-Type')?.split(';')[0] !== 'application/pdf') {
        const detail = await response.json().catch(() => ({}));
        throw new Error(detail.error || 'PDF compilation requires the Semantic Integer OS PHP server.');
    }
    return response.blob();
}
