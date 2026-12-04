import { decodeId, encodeString } from '../assets/charset.js';
import { renderData } from './weaver-data.js';
import { createBookEditor } from './book-editor.js';
import { createTerminalShell } from './terminal-shell.js';

import {
    WIDGET_TYPES, WEAVER_LIMITS, createWidget, editableValue, record, text, id, list, integer,
    mapProgram, instantiateWidgetType, validateDataType, readWidgetData, addOperand,
    validateChoices, validateChoiceValue, hasChoices
} from './weaver-widget-types.js';

export {
    ACTION_TYPES, WIDGET_TYPES, WEAVER_LIMITS, createWidget, validateWidgetType, instantiateWidgetType,
    createTypeExample, createTypePreview
} from './weaver-widget-types.js';

export function createExample() {
    return {
        version: 1, id: 'integer-notebook', title: 'Integer notebook',
        description: 'Encode text with the Semantic Integer OS charset.',
        pages: [{
            id: 'main', title: 'Text encoder', widgets: [
                { ...createWidget('input', 'source'), label: 'Source text', value: 'Hello' },
                { ...createWidget('button', 'encode-text'), label: 'Encode text',
                    program: [{ op: 'encode', source: 'source', target: 'result' }] },
                { ...createWidget('output', 'result'), label: 'Integer ID' }
            ]
        }]
    };
}

/** Return a detached definition. Resolve program references after collecting every page and widget. */
export function validateDefinition(input) {
    record(input, 'Application', ['version', 'id', 'title', 'description', 'pages']);
    if (input.version !== 1) throw new Error('Expected application definition version 1.');
    const definition = {
        version: 1,
        id: id(input.id, 'Application ID'),
        title: text(input.title, 'Application title', 100, true),
        description: text(input.description === undefined ? '' : input.description, 'Description', 500),
        pages: []
    };
    const pages = list(input.pages, 'Pages', WEAVER_LIMITS.pages);
    if (!pages.length) throw new Error('An application needs at least one page.');
    const pageIds = new Set();
    const widgets = new Map();
    for (const page of pages) {
        record(page, 'Page', ['id', 'title', 'widgets']);
        const pageId = id(page.id, 'Page ID');
        if (pageIds.has(pageId)) throw new Error('Duplicate page ID "' + pageId + '".');
        pageIds.add(pageId);
        const copy = { id: pageId, title: text(page.title, 'Page title', 100, true), widgets: [] };
        definition.pages.push(copy);
        for (const raw of list(page.widgets, 'Widgets on ' + pageId, WEAVER_LIMITS.widgets)) {
            record(raw, 'Widget', ['id', 'type', 'label', 'value', 'program', 'template', 'bindings', 'dataType', 'choices']);
            const widget = raw.template === undefined
                ? createWidget(raw.type, raw.id)
                : instantiateWidgetType(raw.template, raw.id, raw.bindings);
            if (widget.type !== raw.type) throw new Error('The base type of ' + widget.id + ' must match its template.');
            if (raw.template === undefined && raw.bindings !== undefined) throw new Error('Widget bindings need a type template.');
            if (widgets.has(widget.id)) throw new Error('Duplicate widget ID "' + widget.id + '".');
            widgets.set(widget.id, widget);
            if (widgets.size > WEAVER_LIMITS.widgets) throw new Error('An application can contain up to ' + WEAVER_LIMITS.widgets + ' widgets.');
            widget.label = text(raw.label, widget.id + ' label', 100, true);
            if (raw.value !== undefined) widget.value = text(raw.value, widget.id + ' value', WEAVER_LIMITS.value);
            const role = widget.template?.bookRole;
            if (role && (widget.value || (raw.choices !== undefined && role !== 'insert') || raw.dataType !== undefined)) {
                throw new Error('Book widget values and choices come from the manuscript.');
            }
            if (widget.template?.terminalRole && (widget.value || raw.choices !== undefined || raw.dataType !== undefined)) {
                throw new Error('Terminal widget values and choices come from the event and script catalogs.');
            }
            if (raw.choices !== undefined) widget.choices = validateChoices(raw.choices, widget.type);
            validateChoiceValue(widget, widget.value);
            if (raw.dataType !== undefined) {
                widget.dataType = validateDataType(raw.dataType, widget.type);
                readWidgetData(widget.dataType, widget.value, widget.id + ' initial value');
            } else {
                delete widget.dataType;
            }
            if (widget.type === 'button' && widget.value !== '') throw new Error('Button ' + widget.id + ' uses its label as its caption. Leave its value empty.');
            if (raw.program !== undefined) widget.program = list(raw.program, widget.id + ' program', WEAVER_LIMITS.steps);
            if (widget.program.length && !WIDGET_TYPES[widget.type].event) {
                throw new Error('This widget has no event for its program (' + widget.id + ').');
            }
            copy.widgets.push(widget);
        }
    }
    for (const widget of widgets.values()) {
        widget.program = mapProgram(widget.program, widget.id, (field, value, op, where, step) => {
            if (field === 'value') {
                text(value, where, WEAVER_LIMITS.value);
                const spec = widgets.get(step.target)?.dataType;
                if (op === 'set') validateChoiceValue(widgets.get(step.target), value);
                if (op === 'add') return addOperand(value, spec?.family, where);
                if (spec) readWidgetData(spec, value, where);
                return value;
            }
            if (field === 'page') {
                if (!pageIds.has(value)) throw new Error(where + ' refers to an unknown page "' + value + '".');
            } else if (!editableValue(widgets.get(value)?.type)) {
                throw new Error(where + ' must name an input or output widget, dropdown or search control.');
            } else if (field === 'target' && widgets.get(value).template?.bookRole) {
                throw new Error(where + ' cannot overwrite a manuscript control.');
            } else if (field === 'target' && widgets.get(value).template?.terminalRole) {
                throw new Error(where + ' cannot overwrite a terminal control.');
            }
            return value;
        });
    }
    return definition;
}

function startSession(definition) {
    const pages = new Map(definition.pages.map(page => [page.id, page]));
    const widgets = new Map(definition.pages.flatMap(page => page.widgets.map(widget => [widget.id, widget])));
    let pageId = definition.pages[0].id;
    const initialValues = Object.create(null), initialData = Object.create(null);
    const specs = new Map();
    for (const page of pages.values()) {
        for (const widget of page.widgets) {
            initialValues[widget.id] = widget.value;
            if (widget.dataType) {
                specs.set(widget.id, widget.dataType);
                initialData[widget.id] = readWidgetData(widget.dataType, widget.value, widget.id);
            }
        }
    }
    let values = Object.freeze(initialValues);
    let typedValues = Object.freeze(initialData);
    return {
        get pageId() { return pageId; },
        get values() { return values; },
        get typedValues() { return typedValues; },
        navigate(nextId) {
            if (!pages.has(nextId)) throw new Error('Unknown page "' + nextId + '".');
            pageId = nextId;
            return { widgetId: null, event: 'navigate', pageId, steps: 0, error: null };
        },
        dispatch(widgetId, input, readManagedValue) {
            const widget = pages.get(pageId).widgets.find(item => item.id === widgetId);
            if (!widget) throw new Error('Widget "' + widgetId + '" is not on the current page.');
            const event = WIDGET_TYPES[widget.type].event;
            if (!event) throw new Error('Widget "' + widgetId + '" has no event program.');
            const next = Object.assign(Object.create(null), values);
            const data = Object.assign(Object.create(null), typedValues);
            function write(target, source, carried) {
                next[target] = text(source, target, WEAVER_LIMITS.value);
                validateChoiceValue(widgets.get(target), source);
                const spec = specs.get(target);
                if (spec) {
                    data[target] = carried && (spec.family === 'auto' || spec.family === carried.family)
                        ? carried : readWidgetData(spec, source, target);
                }
            }
            function read(source) {
                const field = widgets.get(source);
                if ((field.template?.bookRole || field.template?.terminalRole) && source !== widgetId) {
                    return readManagedValue?.(field) ?? next[source];
                }
                return data[source]?.value ?? next[source];
            }
            let nextPage = pageId;
            if (event === 'change') {
                if (widget.template?.bookRole || widget.template?.terminalRole) {
                    if (typeof input !== 'string') throw new Error('Expected widget text.');
                    next[widgetId] = input;
                } else write(widgetId, input);
            }
            for (const [index, step] of widget.program.entries()) {
                try {
                    const target = step.target;
                    switch (step.op) {
                        case 'go': nextPage = step.page; continue;
                        case 'set': write(target, step.value); break;
                        case 'copy': write(target, read(step.source), data[step.source]); break;
                        case 'encode': write(target, encodeString(read(step.source))); break;
                        case 'decode': write(target, decodeId(read(step.source))); break;
                        case 'add': {
                            const current = data[target];
                            const family = current?.family;
                            const operand = addOperand(step.value, family, target);
                            let sum;
                            if (family === 'F32' || family === 'F64') {
                                const addend = readWidgetData({ family }, operand, target);
                                let result = Number(current.value) + Number(addend.value);
                                if (family === 'F32') result = Math.fround(result);
                                sum = Object.is(result, -0) ? '-0' : String(result);
                            } else {
                                sum = (BigInt(integer(current?.value ?? next[target], target)) + BigInt(operand)).toString();
                            }
                            const result = current && readWidgetData({ family }, sum, target);
                            write(target, result?.value ?? sum, result);
                            break;
                        }
                    }
                } catch (error) {
                    throw new Error(widgetId + ' step ' + (index + 1) + ' (' + step.op + '): ' + error.message);
                }
            }
            // Publish once. A failed later step must also roll back its preceding steps and navigation.
            values = Object.freeze(next);
            typedValues = Object.freeze(data);
            pageId = nextPage;
            return { widgetId, event, pageId, steps: widget.program.length, error: null };
        }
    };
}

export function createSession(definition) {
    return startSession(validateDefinition(definition));
}

/** Mount the same program interpreter and controls in a simulator panel or desktop window. */
let nextListId = 0;
export function mountDefinition(root, input, { onEvent, simulation = false, services } = {}) {
    const definition = validateDefinition(input);
    const session = startSession(definition);
    const doc = root.ownerDocument;
    function element(tag, className, content) {
        const node = doc.createElement(tag);
        if (className) node.className = className;
        if (content !== undefined) node.textContent = content;
        return node;
    }
    const app = element('div', 'woven-app');
    const section = element('section', 'woven-content charset-form');
    const title = element('h2', 'woven-page-title charset-heading');
    title.tabIndex = -1;
    const widgets = element('div', 'woven-widgets');
    const status = element('p', 'woven-error charset-status');
    status.setAttribute('role', 'status');
    status.dataset.state = 'error';
    const nav = element('nav', 'woven-pages charset-tabs');
    nav.setAttribute('aria-label', 'Application pages');
    if (definition.pages.length > 1) {
        for (const page of definition.pages) {
            const button = element('button', 'secondary', page.title);
            button.type = 'button';
            button.dataset.page = page.id;
            nav.append(button);
        }
        app.append(nav);
    }
    section.append(title, widgets, status);
    app.append(section);

    const bindings = new Map();
    function readManagedValue(widget) {
        return widget.template?.terminalRole ? terminal?.readValue(widget) : book?.readValue(widget);
    }
    function managedEvent(entry) {
        return run(entry.widgetId, entry.event, () => {
            if (entry.error) throw new Error(entry.error);
            const widget = definition.pages.find(page => page.id === session.pageId).widgets.find(item => item.id === entry.widgetId);
            if (!widget || !WIDGET_TYPES[widget.type].event) {
                return { widgetId: entry.widgetId, event: entry.event, pageId: session.pageId, steps: 0, error: null };
            }
            return session.dispatch(entry.widgetId, entry.value ?? '', readManagedValue);
        });
    }
    const book = definition.pages.some(page => page.widgets.some(widget => widget.template?.bookRole))
        ? createBookEditor({ root, definition, services, simulation, getPageId: () => session.pageId, onEvent: managedEvent }) : null;
    const terminal = definition.pages.some(page => page.widgets.some(widget => widget.template?.terminalRole))
        ? createTerminalShell({root, definition, services, simulation, onEvent: managedEvent}) : null;
    function synchronize() {
        for (const [widgetId, binding] of bindings) {
            const { row, control, widget, caption, preview } = binding;
            const source = session.values[widgetId];
            if (!widget.dataType || widget.type !== 'output') {
                if (control.value !== source) control.value = source;
            }
            const data = session.typedValues[widgetId];
            if (data && data !== binding.lastData) {
                const rendered = renderData(data, widget.dataType.target);
                row.dataset.family = rendered.family;
                row.dataset.target = rendered.target;
                row.dataset.crosswalkId = rendered.id;
                caption.textContent = rendered.family + ' · ' + rendered.target + ' · ' + rendered.label +
                    ' (#' + rendered.id + ', ' + rendered.classification + ')';
                caption.title = rendered.note;
                if (preview) preview.textContent = rendered.text;
                else control.value = rendered.text;
                binding.lastData = data;
            }
        }
    }
    function renderPage() {
        const page = definition.pages.find(item => item.id === session.pageId);
        book?.resetPage?.();
        terminal?.resetPage();
        widgets.classList.toggle('terminal-shell', page.widgets.some(widget => widget.template?.terminalRole));
        widgets.classList.toggle('book-editor', page.widgets.some(widget => widget.template?.bookRole));
        title.textContent = page.title;
        for (const button of nav.children) {
            if (button.dataset.page === page.id) button.setAttribute('aria-current', 'page');
            else button.removeAttribute('aria-current');
        }
        widgets.replaceChildren();
        bindings.clear();
        for (const widget of page.widgets) {
            let row;
            if (widget.template?.bookRole) {
                row = book.render(widget);
                row.dataset.bookRole = widget.template.bookRole;
            } else if (widget.template?.terminalRole) {
                row = terminal.render(widget);
                row.dataset.terminalRole = widget.template.terminalRole;
            } else if (editableValue(widget.type)) {
                row = element('label', 'charset-field');
                const tag = { input: 'textarea', output: 'output', dropdown: 'select', search: 'input' }[widget.type];
                const control = element(tag, widget.type === 'output' ? 'charset-output' : '');
                row.append(element('span', '', widget.label), control);
                if (widget.type !== 'output') {
                    control.dataset.change = widget.id;
                    if (widget.type === 'input') control.rows = 3;
                    if (widget.type !== 'dropdown') control.maxLength = WEAVER_LIMITS.value;
                }
                if (hasChoices(widget.type)) {
                    const options = widget.type === 'dropdown' ? control : element('datalist');
                    if (widget.type === 'search') {
                        control.type = 'search';
                        options.id = 'woven-search-' + ++nextListId;
                        control.setAttribute('list', options.id);
                        row.append(options);
                    } else {
                        const placeholder = element('option', '', 'Choose…');
                        placeholder.value = '';
                        options.append(placeholder);
                    }
                    for (const choice of widget.choices || []) {
                        const option = element('option', '', choice);
                        option.value = choice;
                        options.append(option);
                    }
                }
                let caption, preview;
                if (widget.dataType) {
                    caption = element('small', 'woven-data-cell');
                    row.append(caption);
                    if (widget.type !== 'output') {
                        preview = element('pre', 'woven-data-preview charset-output');
                        row.append(preview);
                    }
                    control.setAttribute('aria-label', widget.label);
                }
                bindings.set(widget.id, { row, control, widget, caption, preview });
            } else if (widget.type === 'heading') {
                row = element('section');
                row.append(element('h3', '', widget.label));
                if (widget.value) row.append(element('p', '', widget.value));
            } else {
                row = element('button', 'primary', widget.label);
                row.type = 'button';
                row.dataset.click = widget.id;
            }
            row.dataset.widgetId = widget.id;
            row.dataset.widgetType = widget.type;
            if (widget.template) row.dataset.customType = widget.template.id;
            widgets.append(row);
        }
        synchronize();
        book?.refresh?.();
    }
    function run(widgetId, event, action) {
        const previous = session.pageId;
        let entry;
        try {
            entry = action();
        } catch (error) {
            entry = { widgetId, event, pageId: previous, steps: 0, error: error.message };
        }
        status.textContent = entry.error || '';
        if (session.pageId !== previous) {
            renderPage();
            title.focus();
        } else {
            synchronize();
        }
        onEvent?.(entry);
        return entry;
    }
    function onClick({ target }) {
        const button = target.closest('button');
        if (button?.dataset.page) run(null, 'navigate', () => session.navigate(button.dataset.page));
        if (button?.dataset.click) run(button.dataset.click, 'click', () => session.dispatch(button.dataset.click, undefined, readManagedValue));
    }
    function onChange({ target }) {
        const widgetId = target.dataset.change;
        if (widgetId) run(widgetId, 'change', () => session.dispatch(widgetId, target.value, readManagedValue));
    }
    app.addEventListener('click', onClick);
    app.addEventListener('change', onChange);
    renderPage();
    root.replaceChildren(app);
    function openPage(pageId) {
        const entry = run(null, 'navigate', () => session.navigate(pageId));
        if (entry.error) throw new Error(entry.error);
        return entry;
    }
    function currentValue(widget) {
        return widget.template?.terminalRole || widget.template?.bookRole ? readManagedValue(widget) : session.values[widget.id];
    }
    return {
        session,
        openPage,
        manuscript: book?.manuscript,
        snapshot() {
            const values = Object.fromEntries(definition.pages.flatMap(page => page.widgets.map(widget => [widget.id, currentValue(widget)])));
            return {pageId:session.pageId, values, typedValues:{...session.typedValues}};
        },
        async useWidget(pageId, widgetId, args) {
            const widget = definition.pages.find(page => page.id === pageId)?.widgets.find(item => item.id === widgetId);
            if (!widget) throw new Error('Unknown widget: ' + widgetId);
            const writing = Object.hasOwn(args, 'value');
            if (!writing && widget.type !== 'button') return currentValue(widget);
            if (writing && (!WIDGET_TYPES[widget.type].event || widget.type === 'button' || typeof args.value !== 'string')) {
                throw new Error('Supply a string value for an editable widget.');
            }
            if (session.pageId !== pageId) openPage(pageId);
            let entry;
            if (widget.template?.bookRole) entry = await book.invokeWidget(widget, args.value);
            else if (widget.template?.terminalRole) entry = await terminal.invokeWidget(widget, args.value);
            else entry = run(widgetId, WIDGET_TYPES[widget.type].event, () => session.dispatch(widgetId, args.value, readManagedValue));
            if (!entry) throw new Error('Widget closed before its event finished.');
            if (entry.error) throw new Error(entry.error);
            return entry;
        },
        dispose() {
            book?.dispose();
            terminal?.dispose();
            app.removeEventListener('click', onClick);
            app.removeEventListener('change', onChange);
            app.remove();
        }
    };
}
