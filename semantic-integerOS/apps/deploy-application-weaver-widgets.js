import { createTypePreview, mountDefinition } from './weaver-runtime.js';
import { MAX_GENERATOR_SOURCE, generateWidgetTypes, generatorExample } from './weaver-type-generator.js';
import { mountDataComposer } from './weaver-data-studio.js';
import { bookTypeGenerator } from './book-weaver-project.js';
import { terminalTypeGenerator } from './terminal-shell-project.js';

const draftKey = 'semantic-integerOS.widget-studio.draft.v1';
const format = value => JSON.stringify(value, null, 2);

export function mount(root, services, payload) {
    root.innerHTML = `
        <div class="widget-studio">
            <div class="ws-bar">
                <select aria-label="Open source" class="ws-library"></select>
                <strong class="ws-name"></strong>
                <button type="button" class="secondary ws-crosswalk" aria-haspopup="dialog">Crosswalk data…</button>
                <button type="button" class="primary ws-generate" aria-keyshortcuts="Control+Enter Meta+Enter">Generate types</button>
            </div>
            <p class="ws-status" role="status"></p>
            <div class="ws-workbench">
                <section class="ws-editor">
                    <h3><label for="ws-source">Generator source</label></h3>
                    <textarea id="ws-source" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off"></textarea>
                    <details class="ws-help">
                        <summary>Generator reference</summary>
                        <p>Enter one type definition, or use <code>forEach</code> and <code>emit</code> to generate a family. Each row provides named string values. In <code>emit</code>, <code>&#36;{name}</code> inserts a row value and <code>$$</code> writes a literal dollar sign.</p>
                        <p>Choose <code>heading</code>, <code>input</code>, <code>dropdown</code>, <code>search</code>, <code>button</code> or <code>output</code> as the base. For a dropdown or search field, supply a <code>choices</code> array. The Book Weaver generator uses <code>bookRole</code> to connect each control to the active manuscript.</p>
                        <p>For a typed input or output, set <code>dataType.family</code> to a crosswalk family or <code>auto</code>, choose <code>dataType.target</code>, and enter the source literal in <code>value</code>. <b>Crosswalk data…</b> builds single widgets or a generator covering all 98 cells.</p>
                        <p>Parameter kinds include <code>text</code>, <code>integer</code>, <code>widget</code>, <code>page</code>, each crosswalk family, and <code>auto</code>. Use <code>{{name}}</code> for an instance binding. An input can refer to its own value with <code>{{self}}</code> in a source or target.</p>
                        <p>Use <code>set</code>, <code>copy</code>, <code>add</code>, <code>encode</code>, <code>decode</code> and <code>go</code> to program button clicks and input changes. Press Ctrl+Enter to generate again.</p>
                    </details>
                </section>
                <section class="ws-results" aria-label="Generated types">
                    <div class="ws-result-head">
                        <h3><label for="ws-result">Generated types</label></h3>
                        <select id="ws-result"></select>
                    </div>
                    <div class="ws-actions">
                        <button type="button" class="secondary ws-deploy">Deploy type</button>
                        <button type="button" class="secondary ws-install-set" hidden>Install generated set</button>
                        <button type="button" class="weaver-link ws-use" hidden>Use in Weaver ↗</button>
                    </div>
                    <div class="ws-test" hidden>
                        <div class="ws-preview-head"><h4>Runtime preview</h4><button type="button" class="weaver-link ws-reset">Reset preview</button></div>
                        <div class="ws-preview" role="region" aria-label="Widget runtime preview"></div>
                        <details class="ws-definition"><summary>Generated definition</summary><pre></pre>
                            <form class="ws-save-file"><label>Workspace filename<input required maxlength="180"></label><button class="secondary" type="submit">Save to My files</button></form>
                        </details>
                    </div>
                </section>
            </div>
            <dialog class="ws-data-dialog" aria-label="Produce crosswalk data"></dialog>
        </div>`;
    const $ = selector => root.querySelector(selector);
    const source = $('#ws-source');
    const library = $('.ws-library');
    const result = $('#ws-result');
    const publish = $('.ws-deploy');
    const installSet = $('.ws-install-set');
    const use = $('.ws-use');
    source.maxLength = MAX_GENERATOR_SOURCE;

    let name = 'Counter generator';
    let changed = false;
    let originals = new Map();
    let types = [];
    let preview;
    let saving = false;
    let disposed = false;
    let saveTimer;
    let preferred = '';

    function report(message, error = false) {
        const status = $('.ws-status');
        status.textContent = message;
        status.classList.toggle('weaver-error', error);
    }

    function save() {
        clearTimeout(saveTimer);
        const draft = { name, source: source.value, changed, originals: [...originals.values()], preferred };
        try { sessionStorage.setItem(draftKey, JSON.stringify(draft)); }
        catch { report('Draft storage is unavailable. Keep this window open to retain the source.', true); }
    }

    function refreshLibrary() {
        library.replaceChildren(new Option('Open source…', ''), new Option('New widget type', 'new'),
            new Option('Counter generator', 'example'), new Option('Book Weaver widget generator', 'book-generator'),
            new Option('Terminal Shell widget generator', 'terminal-generator'));
        const installed = document.createElement('optgroup');
        installed.label = 'Edit deployed type';
        for (const type of services.widgetTypes.list()) installed.append(new Option(type.title + ' · ' + type.id, 'edit/' + type.id));
        if (installed.children.length) library.append(installed);
    }

    function selected() { return types.find(type => type.id === result.value); }

    function updateActions() {
        const type = selected();
        const installed = type && services.widgetTypes.get(type.id);
        const current = installed && JSON.stringify(installed) === JSON.stringify(type);
        publish.disabled = !type || Boolean(current);
        publish.textContent = current ? 'Type deployed' : originals.has(type?.id) ? 'Deploy update' : 'Deploy type';
        installSet.hidden = types.length < 2;
        installSet.textContent = 'Install set (' + types.length + ')';
        use.hidden = !current;
    }

    function clearPreview() {
        preview?.dispose();
        preview = undefined;
        $('.ws-preview').replaceChildren();
    }

    function showType() {
        clearPreview();
        const type = selected();
        updateActions();
        $('.ws-test').hidden = !type;
        if (!type) return;
        preferred = type.id;
        $('.ws-save-file input').value = type.id + '.widget.json';
        $('.ws-definition pre').textContent = format(type);
        try { preview = mountDefinition($('.ws-preview'), createTypePreview(type), { simulation: true }); }
        catch (error) { $('.ws-preview').textContent = 'Preview unavailable. ' + error.message; }
    }

    function clearResults() {
        types = [];
        result.replaceChildren(new Option('Generate types to preview', ''));
        result.disabled = true;
        showType();
    }

    function generate() {
        try {
            types = generateWidgetTypes(source.value);
            result.replaceChildren(...types.map(type => new Option(type.title + ' · ' + type.id, type.id)));
            result.disabled = false;
            if (types.some(type => type.id === preferred)) result.value = preferred;
            showType();
            report(types.length === 1 ? 'Generated 1 widget type.' : 'Generated ' + types.length + ' widget types.');
        } catch (error) {
            clearResults();
            report(error.message, true);
        }
    }

    source.addEventListener('input', () => {
        changed = true;
        if (types.length) clearResults();
        report('Source changed. Generate types to refresh the preview.');
        clearTimeout(saveTimer);
        saveTimer = setTimeout(save, 250);
    });
    source.addEventListener('keydown', event => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            generate();
        }
    });
    function replaceSource(title, next, installed = false) {
        if (changed && !window.confirm('Replace the current generator source?')) return false;
        name = title;
        originals = new Map(installed ? [[next.id, next]] : []);
        source.value = format(next);
        $('.ws-name').textContent = name;
        changed = false;
        preferred = '';
        generate();
        save();
        return true;
    }
    const dialog = $('.ws-data-dialog');
    mountDataComposer(dialog, replaceSource);
    $('.ws-crosswalk').addEventListener('click', () => dialog.showModal());
    library.addEventListener('change', () => {
        const choice = library.value;
        library.value = '';
        if (!choice) return;
        if (choice === 'example') {
            replaceSource('Counter generator', generatorExample());
        } else if (choice === 'book-generator') {
            replaceSource('Book Weaver widget generator', bookTypeGenerator());
        } else if (choice === 'terminal-generator') {
            replaceSource('Terminal Shell widget generator', terminalTypeGenerator());
        } else if (choice === 'new') {
            replaceSource('New widget type', { version: 1, id: 'my-button', title: 'My button', base: 'button',
                label: 'Run', value: '', parameters: [], program: [] });
        } else {
            const next = services.widgetTypes.get(choice.slice(5));
            if (!next) { report('This widget type is unavailable.', true); return; }
            replaceSource(next.title, next, true);
        }
    });
    $('.ws-save-file').addEventListener('submit', async event => {
        event.preventDefault();
        const type = selected();
        if (!type) return;
        try {
            const filename = $('.ws-save-file input').value;
            if (!filename.endsWith('.widget.json')) throw new Error('Choose a filename ending in .widget.json.');
            await services.files.save(filename, format(type));
            services.events.dispatchEvent(new Event('files:changed'));
            if (!disposed) report('Saved ' + filename + ' to My files.');
        } catch (error) { if (!disposed) report(error.message, true); }
    });
    function receive(request) {
        if (request?.widgetDefinition) replaceSource(request.name || 'Workspace widget', request.widgetDefinition);
    }
    result.addEventListener('change', () => { showType(); save(); });
    $('.ws-generate').addEventListener('click', generate);
    $('.ws-reset').addEventListener('click', showType);
    async function deploy(set) {
        const type = selected();
        if (!type || saving) return;
        saving = true;
        $('.widget-studio').inert = true;
        try {
            if (set) await services.widgetTypes.installSet(types);
            else await services.widgetTypes.deploy(type, originals.get(type.id) || null);
            if (disposed) return;
            for (const installed of set ? types : [type]) originals.set(installed.id, installed);
            updateActions();
            report((set ? types.length + ' widget types' : type.title) + ' deployed to the Application Weaver palette.');
            save();
        } catch (error) { if (!disposed) report(error.message, true); }
        finally {
            saving = false;
            if (!disposed) $('.widget-studio').inert = false;
        }
    }
    publish.addEventListener('click', () => deploy(false));
    installSet.addEventListener('click', () => deploy(true));
    use.addEventListener('click', () => {
        const type = selected();
        if (type) services.open('application-weaver', { widgetType: type.id }).catch(error => report(error.message, true));
    });
    function registryChanged() { refreshLibrary(); updateActions(); }
    services.events.addEventListener('widget-types:changed', registryChanged);
    refreshLibrary();
    source.value = format(generatorExample());
    try {
        const saved = JSON.parse(sessionStorage.getItem(draftKey));
        if (saved && typeof saved.source === 'string' && typeof saved.name === 'string' && Array.isArray(saved.originals)) {
            originals = new Map(saved.originals.map(type => [type.id, type]));
            source.value = saved.source;
            name = saved.name;
            changed = Boolean(saved.changed);
            preferred = saved.preferred;
        }
    } catch { /* Start with the example when browser storage is unavailable. */ }
    $('.ws-name').textContent = name;
    generate();
    receive(payload);
    window.addEventListener('pagehide', save);
    return { receive, dispose() {
        disposed = true;
        clearPreview();
        save();
        window.removeEventListener('pagehide', save);
        services.events.removeEventListener('widget-types:changed', registryChanged);
    } };
}
