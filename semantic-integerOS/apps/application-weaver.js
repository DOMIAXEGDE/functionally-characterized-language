import { ACTION_TYPES, WEAVER_LIMITS, WIDGET_TYPES, createExample, createWidget, instantiateWidgetType, mountDefinition, validateDefinition } from './weaver-runtime.js';
import { DATA_EXAMPLES, DATA_FAMILIES, DATA_TARGETS, produceData, renderData } from './weaver-data.js';
import { editableValue, hasChoices } from './weaver-widget-types.js';
import { BOOK_BLOCK_CONTROLS } from './book-palette.js';
import { designBookWeaver } from './book-weaver-project.js';
import { designTerminalShell } from './terminal-shell-project.js';

const draftKey = 'semantic-integerOS.weaver.draft.v1';
const actionChoices = Object.entries(ACTION_TYPES).map(([op, spec]) => [op, spec.title]);

function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function button(text, action, className = 'secondary') {
    const control = node('button', className, text);
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
}

function select(choices, value, change) {
    const control = node('select');
    for (const [key, title] of choices) control.add(new Option(title, key));
    if (![...control.options].some(option => option.value === value)) {
        control.add(new Option(value ? 'Missing · ' + value : 'Choose a target', value));
    }
    control.value = value;
    control.addEventListener('change', () => change(control.value));
    return control;
}

function field(label, control) {
    const wrapper = node('label', 'weaver-field');
    control.setAttribute('aria-label', label);
    wrapper.append(node('span', '', label), control);
    return wrapper;
}

function nextId(prefix, reserved) {
    const ids = new Set(reserved);
    let suffix = 1;
    for (;;) {
        const ending = '-' + suffix++;
        const id = prefix.slice(0, 48 - ending.length) + ending;
        if (!ids.has(id)) return id;
    }
}

function actionFields(operation, targets, pageId) {
    const source = targets[0]?.[0] || '';
    const target = targets.find(([id]) => id !== source)?.[0] || source;
    if (operation === 'go') return { op: operation, page: pageId };
    if (operation === 'set' || operation === 'add') {
        return { op: operation, target, value: operation === 'add' ? '1' : '' };
    }
    return { op: operation, source, target };
}

export function mount(root, services, payload) {
    root.innerHTML = `
        <div class="weaver">
            <div class="weaver-bar">
                <select class="weaver-project" aria-label="Project actions"></select>
                <strong class="weaver-project-title"></strong>
                <div class="weaver-tools">
                    <button type="button" class="secondary" data-work="edit" hidden>Back to design</button>
                    <button type="button" class="secondary" data-work="simulate">Simulate</button>
                    <button type="button" class="primary" data-work="deploy">Deploy</button>
                </div>
            </div>
            <div class="weaver-feedback">
                <p role="status" aria-live="polite"></p>
                <button type="button" class="weaver-link" data-work="launch" hidden>Open deployed app ↗</button>
            </div>
            <div class="weaver-design">
                <aside class="weaver-sidebar" aria-label="Application outline">
                    <div class="weaver-section-head"><h3>Outline</h3><button type="button" class="weaver-link" data-work="add-page">Add page</button></div>
                    <nav class="weaver-outline" aria-label="Pages and widgets"></nav>
                    <div class="weaver-palette">
                        <label for="weaver-widget-type">Widget type</label>
                        <div><select id="weaver-widget-type"></select><button type="button" class="secondary" data-work="add-widget">Add widget</button></div>
                        <section class="weaver-type-insertion"></section>
                    </div>
                </aside>
                <section class="weaver-inspector" aria-label="Properties"></section>
            </div>
            <div class="weaver-simulation" hidden>
                <section class="weaver-preview" aria-label="Simulated application"></section>
                <aside class="weaver-trace"><h3>Event log</h3><p>Interact with the application to record events.</p><ol aria-live="polite"></ol></aside>
            </div>
        </div>`;
    const $ = selector => root.querySelector(selector);
    const work = name => $('[data-work="' + name + '"]');
    const project = $('.weaver-project');
    const inspector = $('.weaver-inspector');
    const status = $('.weaver-feedback p');
    const palette = $('#weaver-widget-type');
    let templates = new Map();
    let pendingBindings = {};

    let draft = createExample();
    let original = null;
    let dirty = false;
    let restoreMessage = '';
    try {
        const saved = JSON.parse(sessionStorage.getItem(draftKey));
        if (saved && saved.draft?.version === 1 && saved.draft.pages?.length &&
            saved.draft.pages.every(page => Array.isArray(page.widgets) &&
                page.widgets.every(widget => Object.hasOwn(WIDGET_TYPES, widget.type) && Array.isArray(widget.program)))) {
            draft = saved.draft;
            original = saved.original;
            dirty = saved.dirty;
        }
    } catch { restoreMessage = 'The draft could not be restored.'; }

    let page = draft.pages[0];
    let widget = page.widgets.find(item => item.type === 'button') || null;
    let editingApp = false;
    let simulation = null;
    let deploying = false;
    let disposed = false;
    let saveTimer;

    function report(message, error = false) {
        status.textContent = message;
        status.classList.toggle('weaver-error', error);
    }

    function saveDraft() {
        clearTimeout(saveTimer);
        try { sessionStorage.setItem(draftKey, JSON.stringify({ draft, original, dirty })); }
        catch { report('Draft storage is unavailable. Keep this window open while editing.', true); }
    }

    function updateBar() {
        $('.weaver-project-title').textContent = draft.title || 'Untitled application';
        const isRevision = original && draft.id === original.id;
        work('deploy').textContent = isRevision ? 'Deploy update' : 'Deploy';
        work('launch').hidden = !isRevision;
    }

    function changed() {
        dirty = true;
        updateBar();
        report('Draft changed');
        clearTimeout(saveTimer);
        saveTimer = setTimeout(saveDraft, 250);
    }

    function refreshProjects() {
        project.replaceChildren(new Option('Project…', ''), new Option('New application', 'new'),
            new Option('Open example', 'example'), new Option('Build Book Weaver from palette', 'book-design'),
            new Option('Build Terminal Shell from palette', 'terminal-design'));
        const group = node('optgroup');
        group.label = 'Edit deployed application';
        for (const app of services.applications.list()) group.append(new Option(app.title + ' · ' + app.id, 'edit/' + app.id));
        if (group.children.length) project.append(group);
        project.value = '';
    }

    function refreshPalette() {
        const selected = palette.value;
        const previous = templates.get(selected);
        templates = new Map(services.widgetTypes.list().map(type => [type.id, type]));
        palette.replaceChildren();
        for (const [type, spec] of Object.entries(WIDGET_TYPES)) palette.add(new Option(spec.title, type));
        if (templates.size) {
            const custom = node('optgroup');
            custom.label = 'Deployed widget types';
            for (const type of templates.values()) custom.append(new Option(type.title + ' · ' + type.id, type.id));
            palette.append(custom);
        }
        if (Object.hasOwn(WIDGET_TYPES, selected) || templates.has(selected)) palette.value = selected;
        if (JSON.stringify(templates.get(palette.value)) !== JSON.stringify(previous)) pendingBindings = {};
        renderInsertion();
    }

    function referenceChoices(kind, candidate) {
        if (kind === 'page') return draft.pages.map(owner => [owner.id, (owner.title || owner.id) + ' · ' + owner.id]);
        const widgets = draft.pages.flatMap(owner => owner.widgets);
        if (candidate && !widgets.some(item => item.id === candidate.id)) widgets.push(candidate);
        return widgets.filter(item => editableValue(item.type))
            .map(item => [item.id, (item.label || item.id) + ' · ' + item.id]);
    }

    function bindingFields(type, candidate, bindings, legend) {
        const group = node('fieldset', 'weaver-type-parameters');
        group.append(node('legend', '', legend));
        for (const parameter of type.parameters) {
            const { name, kind } = parameter;
            let control;
            if (kind === 'widget' || kind === 'page') {
                const choices = referenceChoices(kind, candidate);
                if (!Object.hasOwn(bindings, name)) bindings[name] = parameter.default ?? choices[0]?.[0] ?? '';
                control = select(choices, bindings[name], value => { bindings[name] = value; });
            } else {
                if (!Object.hasOwn(bindings, name)) {
                    const suggested = kind === 'auto' ? DATA_EXAMPLES.U8 : DATA_EXAMPLES[kind];
                    bindings[name] = parameter.default ?? suggested ?? '';
                }
                const multiline = ['text', 'auto', 'Bytes', 'V128'].includes(kind);
                control = node(multiline ? 'textarea' : 'input');
                if (multiline) control.rows = 2;
                control.maxLength = WEAVER_LIMITS.value;
                control.value = bindings[name];
                control.addEventListener('input', () => { bindings[name] = control.value; });
            }
            group.append(field(name + ' (' + kind + ')', control));
        }
        return group;
    }

    function renderInsertion() {
        const panel = $('.weaver-type-insertion');
        panel.replaceChildren();
        const type = templates.get(palette.value);
        if (type?.parameters.length) {
            const candidate = { id: allocateId(type.id), type: type.base, label: type.title };
            panel.append(bindingFields(type, candidate, pendingBindings, 'New widget parameters'));
        }
    }

    function buildInstance(type, widgetId, bindings) {
        const candidate = { id: widgetId, type: type.base, label: type.title };
        for (const { name, kind } of type.parameters) {
            if ((kind === 'widget' || kind === 'page') &&
                !referenceChoices(kind, candidate).some(([id]) => id === bindings[name])) {
                throw new Error('Choose an existing ' + kind + ' for the parameter "' + name + '".');
            }
        }
        return instantiateWidgetType(type, widgetId, bindings);
    }

    function editText(label, record, key, { multiline = false, limit, outline = false } = {}) {
        const control = node(multiline ? 'textarea' : 'input');
        if (multiline) control.rows = 3;
        if (limit) control.maxLength = limit;
        control.value = record[key];
        control.addEventListener('input', () => {
            record[key] = control.value;
            changed();
            if (outline) renderOutline();
        });
        return field(label, control);
    }

    function choose(owner, item = null, app = false) {
        page = owner;
        widget = item;
        editingApp = app;
        renderDesign();
        inspector.querySelector('h2').focus({ preventScroll: true });
    }

    function outlineRow(title, icon, active, action, kind) {
        const row = button('', action, 'weaver-row ' + kind);
        const mark = node('span', 'weaver-mark', icon);
        mark.setAttribute('aria-hidden', 'true');
        row.append(mark, node('span', '', title));
        if (active) row.setAttribute('aria-current', 'true');
        return row;
    }

    function renderOutline() {
        const nav = $('.weaver-outline');
        nav.replaceChildren(outlineRow('Application settings', '⚙', editingApp, () => choose(page, null, true), 'app-row'));
        const marks = { heading: 'H', input: 'T', button: 'ƒ', output: '=', dropdown: '▾', search: '⌕' };
        for (const owner of draft.pages) {
            nav.append(outlineRow(owner.title || owner.id, '▤', !editingApp && !widget && owner === page, () => choose(owner), 'page-row'));
            for (const item of owner.widgets) {
                nav.append(outlineRow(item.label || item.id, marks[item.type], item === widget, () => choose(owner, item), 'widget-row'));
            }
        }
    }

    function heading(title, id) {
        const header = node('header', 'weaver-inspector-head');
        const h2 = node('h2', '', title);
        h2.tabIndex = -1;
        header.append(h2);
        if (id) header.append(node('code', '', id));
        return header;
    }

    function renderProgram(item) {
        const section = node('section', 'weaver-program');
        const header = node('div', 'weaver-section-head');
        const title = WIDGET_TYPES[item.type].event === 'click' ? 'On click' : 'On change';
        header.append(node('h3', '', title));
        const sources = referenceChoices('widget');
        const managed = new Set(draft.pages.flatMap(owner => owner.widgets
            .filter(w => w.template?.bookRole || w.template?.terminalRole).map(w => w.id)));
        const targets = sources.filter(([id]) => !managed.has(id));
        function programChanged() { changed(); renderInspector(); }
        const add = button('Add action', () => {
            item.program.push(actionFields(targets.length ? 'set' : 'go', targets, page.id));
            programChanged();
            inspector.querySelector('.weaver-step:last-child select')?.focus();
        }, 'weaver-link');
        add.disabled = item.program.length >= WEAVER_LIMITS.steps;
        header.append(add);
        section.append(header);
        if (!item.program.length) section.append(node('p', 'weaver-hint', 'This event has no actions.'));
        for (const [index, step] of item.program.entries()) {
            const group = node('fieldset', 'weaver-step');
            group.append(node('legend', '', 'Action ' + (index + 1)));
            const line = node('div', 'weaver-step-head');
            line.append(field('Operation', select(actionChoices, step.op, op => {
                item.program[index] = actionFields(op, targets, page.id);
                programChanged();
            })));
            line.append(button('Remove action', () => { item.program.splice(index, 1); programChanged(); }, 'weaver-link'));
            group.append(line);
            const args = node('div', 'weaver-args');
            function reference(label, key, choices) {
                args.append(field(label, select(choices, step[key], id => { step[key] = id; changed(); })));
            }
            if ('source' in step) reference('Read from', 'source', sources);
            if ('target' in step) reference('Write to', 'target', targets);
            if ('page' in step) reference('Page', 'page', draft.pages.map(owner => [owner.id, owner.title || owner.id]));
            if ('value' in step) args.append(editText(step.op === 'add' ? 'Number to add' : 'Value', step, 'value',
                { multiline: step.op === 'set', limit: WEAVER_LIMITS.value }));
            group.append(args);
            if (item.program.length > 1) {
                const order = node('div', 'weaver-step-order');
                for (const [label, offset] of [['Earlier', -1], ['Later', 1]]) {
                    const move = button(label, () => {
                        item.program.splice(index, 1);
                        item.program.splice(index + offset, 0, step);
                        programChanged();
                    }, 'weaver-link');
                    move.disabled = index + offset < 0 || index + offset >= item.program.length;
                    order.append(move);
                }
                group.append(order);
            }
            section.append(group);
        }
        return section;
    }

    function dataFields(item) {
        const group = node('fieldset', 'weaver-data-fields');
        group.append(node('legend', '', 'Widget value'));
        const initial = editText('Initial value', item, 'value', { multiline: true, limit: WEAVER_LIMITS.value });
        const source = initial.querySelector('textarea');
        const type = select([
            ['', 'Plain text'], ['auto', 'Infer from value'], ...DATA_FAMILIES.map(family => [family, family])
        ], item.dataType?.family ?? '', chooseType);
        const target = select(DATA_TARGETS.map(name => [name, name]), item.dataType?.target ?? 'Wasm', chooseType);
        const targetField = field('Target', target);
        const selectors = node('div', 'weaver-data-selectors');
        selectors.append(field('Data type', type), targetField);
        const resolution = node('p', 'weaver-data-resolution');
        resolution.setAttribute('role', 'status');
        const example = button('Use example value', () => {
            const family = type.value === 'auto' ? 'Boolean' : type.value;
            source.value = DATA_EXAMPLES[family];
            source.dispatchEvent(new Event('input', { bubbles: true }));
            source.focus();
        }, 'weaver-link');
        function chooseType() {
            if (type.value) item.dataType = { family: type.value, target: target.value };
            else delete item.dataType;
            changed();
            resolve();
        }
        function resolve() {
            const enabled = Boolean(item.dataType);
            targetField.hidden = !enabled;
            resolution.hidden = !enabled;
            example.hidden = !enabled;
            source.removeAttribute('aria-invalid');
            if (!enabled) return;
            try {
                const value = produceData(item.value, item.dataType.family);
                const view = renderData(value, item.dataType.target);
                resolution.textContent = value.family + ' · #' + view.id + ' ' + view.label + ' · ' + view.classification;
                resolution.classList.remove('weaver-error');
            } catch (error) {
                source.setAttribute('aria-invalid', 'true');
                resolution.textContent = error.message;
                resolution.classList.add('weaver-error');
            }
        }
        source.addEventListener('input', resolve);
        group.append(selectors, initial, resolution, example);
        resolve();
        return group;
    }

    function renderInspector() {
        inspector.replaceChildren();
        if (editingApp) {
            inspector.append(heading('Application settings'), editText('Application title', draft, 'title', { limit: 100 }),
                editText('Application ID', draft, 'id', { limit: 48 }),
                node('p', 'weaver-hint', 'Start the ID with a lowercase letter. Use lowercase letters, digits and hyphens.'),
                editText('Description', draft, 'description', { multiline: true, limit: 500 }));
            return;
        }
        if (!widget) {
            inspector.append(heading('Page settings', page.id), editText('Page title', page, 'title', { limit: 100, outline: true }));
            if (draft.pages.length > 1) {
                inspector.append(button('Remove page', () => {
                    if (page.widgets.length && !window.confirm('Remove this page and its widgets from the draft?')) return;
                    draft.pages.splice(draft.pages.indexOf(page), 1);
                    changed(); choose(draft.pages[0]);
                }, 'secondary'));
            }
            return;
        }
        inspector.append(heading(widget.template?.title ?? WIDGET_TYPES[widget.type].title, widget.id),
            editText('Widget label', widget, 'label', { limit: 100, outline: true }));
        if (widget.template?.bookRole) {
            if (widget.template.bookRole === 'insert') {
                const menu = node('select');
                menu.multiple = true;
                menu.size = 8;
                for (const { kind, label } of BOOK_BLOCK_CONTROLS) {
                    menu.add(new Option(label, kind, false, (widget.choices || []).includes(kind)));
                }
                menu.addEventListener('change', () => {
                    widget.choices = Array.from(menu.selectedOptions, option => option.value);
                    changed();
                });
                inspector.append(field('Book block types in the Insert menu', menu));
            } else {
                inspector.append(node('p', 'weaver-hint', 'This control reads or edits the active manuscript.'));
            }
        } else if (widget.template?.terminalRole) {
            inspector.append(node('p', 'weaver-hint', 'This control uses the active terminal session.'));
        } else if (editableValue(widget.type)) {
            inspector.append(dataFields(widget));
            if (hasChoices(widget.type)) {
                const choices = node('textarea');
                choices.rows = 4;
                choices.value = (widget.choices || []).join('\n');
                choices.addEventListener('input', () => {
                    widget.choices = choices.value.split(/\r?\n/).filter(Boolean);
                    changed();
                });
                inspector.append(field('Choices (one per line)', choices));
            }
        }
        if (widget.type === 'heading') inspector.append(editText('Body text', widget, 'value',
            { multiline: true, limit: WEAVER_LIMITS.value }));
        if (WIDGET_TYPES[widget.type].event) inspector.append(renderProgram(widget));
        if (widget.template?.parameters.length) {
            const bindings = { ...widget.bindings };
            const parameters = bindingFields(widget.template, widget, bindings, 'Instance parameters');
            parameters.append(node('p', 'weaver-hint', 'Regenerate this widget from its saved type and the parameters above.'),
                button('Regenerate widget', () => {
                    try {
                        const instance = buildInstance(widget.template, widget.id, bindings);
                        page.widgets[page.widgets.indexOf(widget)] = instance;
                        widget = instance;
                        changed();
                        renderDesign();
                        report('Widget regenerated from ' + widget.template.title + '.');
                    } catch (error) { report(error.message, true); }
                }));
            inspector.append(parameters);
        }
        const actions = node('div', 'weaver-widget-actions');
        const index = page.widgets.indexOf(widget);
        for (const [label, offset] of [['Move up', -1], ['Move down', 1]]) {
            const move = button(label, () => {
                page.widgets.splice(index, 1);
                page.widgets.splice(index + offset, 0, widget);
                changed(); renderDesign();
            }, 'weaver-link');
            move.disabled = index + offset < 0 || index + offset >= page.widgets.length;
            actions.append(move);
        }
        actions.append(button('Remove widget', () => {
            page.widgets.splice(index, 1);
            changed(); choose(page);
        }, 'weaver-link'));
        inspector.append(actions);
    }

    function renderDesign() {
        renderOutline();
        renderInspector();
        renderInsertion();
        work('add-page').disabled = draft.pages.length >= WEAVER_LIMITS.pages;
        work('add-widget').disabled = draft.pages.reduce((n, owner) => n + owner.widgets.length, 0) >= WEAVER_LIMITS.widgets;
        work('add-widget').title = 'Add a widget to ' + page.title;
    }

    function endSimulation() {
        simulation?.dispose();
        simulation = null;
        $('.weaver-simulation').hidden = true;
        $('.weaver-design').hidden = false;
        work('edit').hidden = true;
        work('simulate').textContent = 'Simulate';
    }

    function simulate() {
        try {
            const definition = validateDefinition(draft);
            endSimulation();
            const log = $('.weaver-trace ol');
            log.replaceChildren();
            $('.weaver-trace p').hidden = false;
            simulation = mountDefinition($('.weaver-preview'), definition, { services, simulation: true, onEvent(event) {
                $('.weaver-trace p').hidden = true;
                const entry = node('li');
                entry.append(node('strong', '', event.widgetId || event.pageId),
                    node('span', '', event.error || (event.event + ' · ' + event.steps + (event.steps === 1 ? ' action' : ' actions'))));
                if (event.error) entry.className = 'weaver-error';
                log.prepend(entry);
                if (log.children.length > 50) log.lastElementChild.remove();
            } });
            $('.weaver-design').hidden = true;
            $('.weaver-simulation').hidden = false;
            work('edit').hidden = false;
            work('simulate').textContent = 'Restart simulation';
            report('Simulation running');
        } catch (error) { report(error.message, true); }
    }

    async function deploy() {
        if (deploying) return;
        deploying = true;
        $('.weaver').inert = true;
        try {
            const definition = validateDefinition(draft);
            const expected = original?.id === definition.id ? original : null;
            await services.applications.deploy(definition, expected);
            if (disposed) return;
            original = definition;
            dirty = false;
            updateBar();
            report(definition.title + ' deployed to this desktop.');
            saveDraft();
        } catch (error) {
            if (!disposed) report(error.message, true);
        } finally {
            deploying = false;
            if (!disposed) $('.weaver').inert = false;
        }
    }

    services.events.addEventListener('applications:changed', refreshProjects);
    services.events.addEventListener('widget-types:changed', refreshPalette);
    project.addEventListener('change', () => {
        const action = project.value;
        project.value = '';
        if (!action || (dirty && !window.confirm('Replace the current draft and its undeployed changes?'))) return;
        let next, installed = null;
        if (action === 'new') {
            const id = nextId('my-app', services.applications.list().map(app => app.id));
            next = { version: 1, id, title: 'Untitled application', description: '',
                pages: [{ id: 'main', title: 'Main page', widgets: [] }] };
        } else if (action === 'example') next = createExample();
        else if (action === 'book-design' || action === 'terminal-design') {
            const build = action === 'book-design' ? designBookWeaver : designTerminalShell;
            try { next = build(services.widgetTypes.list()); }
            catch (error) { report(error.message, true); return; }
            installed = services.applications.get(next.id) || null;
        }
        else {
            installed = services.applications.get(action.slice(5));
            if (!installed) { report('This deployment is unavailable.', true); return; }
            next = structuredClone(installed);
        }
        endSimulation();
        draft = next; original = installed;
        const built = action === 'book-design' || action === 'terminal-design';
        dirty = built && JSON.stringify(next) !== JSON.stringify(installed);
        pendingBindings = {};
        choose(draft.pages[0], null, true);
        updateBar();
        report(built ? next.title + ' built from the deployed widget palette.' :
            installed ? 'Editing a deployed application' : 'Application draft');
        saveDraft();
    });
    // Reserve dangling references too, so a replacement widget or page cannot inherit an old program by accident.
    function allocateId(type, isPage = false) {
        const widgets = draft.pages.flatMap(owner => owner.widgets);
        const reserved = (isPage ? draft.pages : widgets).map(item => item.id);
        for (const item of widgets) {
            for (const step of item.program) {
                if (isPage) reserved.push(step.page);
                else reserved.push(step.source, step.target);
            }
            for (const parameter of item.template?.parameters || []) {
                if (parameter.kind === (isPage ? 'page' : 'widget')) reserved.push(item.bindings[parameter.name]);
            }
        }
        return nextId(type, reserved);
    }
    work('add-page').addEventListener('click', () => {
        const added = { id: allocateId('page', true), title: 'New page', widgets: [] };
        draft.pages.push(added);
        changed(); choose(added);
    });
    work('add-widget').addEventListener('click', () => {
        const type = palette.value;
        try {
            const id = allocateId(type);
            const template = templates.get(type);
            const added = template ? buildInstance(template, id, pendingBindings) : createWidget(type, id);
            page.widgets.push(added);
            pendingBindings = {};
            changed(); choose(page, added);
        } catch (error) { report(error.message, true); }
    });
    palette.addEventListener('change', () => { pendingBindings = {}; renderInsertion(); });
    function receive(request) {
        if (!request || typeof request.widgetType !== 'string') return;
        if (!templates.has(request.widgetType)) { report('This widget type is unavailable.', true); return; }
        if (simulation) endSimulation();
        palette.value = request.widgetType;
        pendingBindings = {};
        renderInsertion();
        palette.focus();
        report('Add ' + templates.get(request.widgetType).title + ' to ' + page.title + '.');
    }
    work('edit').addEventListener('click', () => { endSimulation(); report('Application draft'); });
    work('simulate').addEventListener('click', simulate);
    work('deploy').addEventListener('click', deploy);
    work('launch').addEventListener('click', () => services.open(original.id).catch(error => report(error.message, true)));
    refreshProjects();
    refreshPalette();
    renderDesign();
    updateBar();
    report(restoreMessage || (dirty ? 'Restored draft' : 'Application draft'), Boolean(restoreMessage));
    receive(payload);
    window.addEventListener('pagehide', saveDraft);
    return { receive, dispose() {
        disposed = true;
        endSimulation();
        saveDraft();
        services.events.removeEventListener('applications:changed', refreshProjects);
        services.events.removeEventListener('widget-types:changed', refreshPalette);
        window.removeEventListener('pagehide', saveDraft);
    } };
}
