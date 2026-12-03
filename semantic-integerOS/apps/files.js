import { encodeString } from '../assets/charset.js';
import { validateWidgetType } from './weaver-widget-types.js';

const titles = {
    'functionally-characterized-language.txt': 'Functionally characterized language',
    'f1_00000_system-of-facts-1.txt': 'System of facts',
    'i1_00000_system-of-intent-1.txt': 'System of intent',
    'x1_00000_widget-system-1.txt': 'Hard-barrier widget',
    'x1_00001_widget-system-1.txt': 'Functional-character widget',
    'x1_00002_widget-system-1.txt': 'Pointer widget',
    'x1_00003_widget-system-1.txt': 'Configuration widget',
    'x1_00004_widget-system-1.txt': 'System-object widget',
    'y1_00001_keyword-system-1.txt': 'Keyword system',
    'z1_00000_semantic-system-1.txt': 'Semantic system'
};

// Textarea entry uses LF. Windows text editors may have converted a whole
// downloaded record, including its delimiter and body, to CRLF.
function parseRecord(content) {
    const normalized = content.replaceAll('\r\n', '\n');
    const match = /^(\d+)\t\n\n/.exec(normalized);
    if (!match) return { text: normalized, status: 'Plain text' };
    const id = match[1];
    const text = normalized.slice(match[0].length);
    let verified = false;
    try { verified = encodeString(text) === id; } catch { /* Keep the original text available for inspection. */ }
    return { id, text, verified, status: verified ? 'Verified record' : 'ID and text do not match' };
}

export function mount(root, services) {
    root.innerHTML = `
        <div class="file-app">
            <div class="file-toolbar">
                <div class="file-tabs" role="group" aria-label="File collection">
                    <button type="button" data-collection="library">Library</button>
                    <button type="button" data-collection="workspace">My files</button>
                </div>
                <label class="file-import">Import text file<input type="file" accept=".txt,.widget.json,application/json,text/plain"></label>
            </div>
            <div class="file-layout">
                <div class="file-list" aria-label="Records"></div>
                <article class="file-preview" aria-label="File contents">
                    <h3 class="file-title">Select a file</h3>
                    <p class="file-path"></p>
                    <p class="record-status" role="status"></p>
                    <div class="file-body" hidden>
                        <h4>Source text</h4><pre class="source-text"></pre>
                        <div class="stored-id"><h4>Stored integer</h4><pre></pre></div>
                        <div class="file-actions">
                            <button type="button" class="primary" data-open="text">Open text in Charset</button>
                            <button type="button" class="secondary" data-open="id">Decode stored ID</button>
                            <button type="button" class="secondary" data-open="widget" hidden>Open in Widget Studio</button>
                        </div>
                    </div>
                </article>
            </div>
        </div>`;
    const $ = selector => root.querySelector(selector);
    const list = $('.file-list');
    const title = $('.file-title');
    const status = $('.record-status');
    const defaultFile = 'x1_00002_widget-system-1.txt';
    let collection = 'library';
    let selected = '';
    let record;
    let listingVersion = 0;
    let readingVersion = 0;
    let disposed = false;

    function clearPreview(message) {
        record = undefined;
        title.textContent = message;
        $('.file-path').textContent = '';
        status.textContent = '';
        status.removeAttribute('data-verified');
        $('.file-body').hidden = true;
    }

    async function select(name) {
        const version = ++readingVersion;
        selected = name;
        for (const button of list.children) {
            button.setAttribute('aria-pressed', String(button.dataset.name === name));
        }
        clearPreview('Reading file…');
        try {
            const content = await services.files.read(collection, name);
            if (disposed || version !== readingVersion) return;
            record = parseRecord(content);
            if (collection === 'workspace' && name.endsWith('.widget.json')) {
                try {
                    record.widget = validateWidgetType(JSON.parse(content));
                    record.status = 'Weaver widget type · ' + record.widget.title;
                } catch (error) { record.status = 'Invalid widget definition. ' + error.message; }
            }
            title.textContent = collection === 'library' ? titles[name] || name : name;
            $('.file-path').textContent = name;
            status.textContent = record.status;
            if ('verified' in record) status.dataset.verified = String(record.verified);
            $('.source-text').textContent = record.text;
            $('.stored-id').hidden = !record.id;
            $('.stored-id pre').textContent = record.id || '';
            $('[data-open="id"]').hidden = !record.id;
            $('[data-open="widget"]').hidden = !record.widget;
            $('.file-body').hidden = false;
        } catch (error) {
            if (version === readingVersion) clearPreview(error.message);
        }
    }

    async function refresh(preferred = selected) {
        const version = ++listingVersion;
        ++readingVersion;
        for (const tab of root.querySelectorAll('[data-collection]')) {
            tab.setAttribute('aria-pressed', String(tab.dataset.collection === collection));
        }
        list.replaceChildren();
        clearPreview('Loading files…');
        try {
            const names = await services.files.list(collection);
            if (disposed || version !== listingVersion) return;
            for (const name of names) {
                const button = document.createElement('button');
                button.className = 'file-row';
                button.type = 'button';
                button.dataset.name = name;
                button.title = name;
                button.textContent = collection === 'library' ? titles[name] || name : name;
                button.addEventListener('click', () => select(name));
                list.append(button);
            }
            if (names.length) await select(names.includes(preferred) ? preferred : names[0]);
            else clearPreview('Save a Charset result or import a text file to see it here.');
        } catch (error) {
            if (version === listingVersion) clearPreview(error.message);
        }
    }

    for (const tab of root.querySelectorAll('[data-collection]')) {
        tab.addEventListener('click', () => {
            collection = tab.dataset.collection;
            refresh(collection === 'library' ? defaultFile : undefined);
        });
    }
    for (const button of root.querySelectorAll('[data-open]')) {
        button.addEventListener('click', () => {
            if (!record) return;
            if (button.dataset.open === 'widget') {
                services.open('deploy-application-weaver-widgets', { widgetDefinition: record.widget, name: selected });
            } else services.open('charset', { [button.dataset.open]: record[button.dataset.open], name: selected });
        });
    }
    const importField = $('.file-import input');
    importField.addEventListener('change', async () => {
        const file = importField.files[0];
        if (!file) return;
        try {
            await services.files.save(file.name, await file.text());
            services.events.dispatchEvent(new Event('files:changed'));
            if (!disposed) {
                collection = 'workspace';
                await refresh(file.name);
            }
            services.notify('Imported ' + file.name);
        } catch (error) {
            services.notify(error.message);
        } finally {
            importField.value = '';
        }
    });
    function onChange() { if (collection === 'workspace') refresh(); }
    services.events.addEventListener('files:changed', onChange);
    refresh(defaultFile);
    return {
        dispose() {
            disposed = true;
            services.events.removeEventListener('files:changed', onChange);
        }
    };
}
