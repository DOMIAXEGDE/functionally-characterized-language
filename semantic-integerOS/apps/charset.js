import {
    RADIX, encodeString, decodeId, countText, colorGrid, optimalVariables,
    combinationPlan, generateCombinations
} from '../assets/charset.js';

const modes = [
    ['encode', 'Encode'], ['decode', 'Decode'],
    ['combinations', 'Generate'], ['variables', 'Find variables']
];
let nextInstance = 0;

function download(name, data) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// An unavailable module worker can fall back to the same chunked generator.
async function runGeneration(width, background, onProgress, signal) {
    if (background && typeof Worker === 'function') {
        let worker;
        let abort;
        try {
            worker = new Worker(new URL('../assets/combinations-worker.js', import.meta.url), { type: 'module' });
            const result = await new Promise((resolve, reject) => {
                abort = () => {
                    reject(new DOMException('Generation cancelled.', 'AbortError'));
                    worker.postMessage({ type: 'cancel' });
                };
                signal.addEventListener('abort', abort, { once: true });
                worker.onerror = event => {
                    event.preventDefault();
                    resolve(null);
                };
                worker.onmessage = ({ data }) => {
                    if (data.type === 'progress') onProgress(data);
                    if (data.type === 'done') resolve(data);
                    if (data.type === 'error') reject(new Error(data.message));
                    if (data.type === 'cancelled') reject(new DOMException('Generation cancelled.', 'AbortError'));
                };
                worker.postMessage({ type: 'generate', width });
            });
            if (result) return result;
        } catch (error) {
            if (worker || error.name === 'AbortError') throw error;
        } finally {
            if (abort) signal.removeEventListener('abort', abort);
            worker?.terminate();
        }
    }
    signal.throwIfAborted();
    return generateCombinations(width, { onProgress, signal });
}

export function mount(root, services, payload) {
    const prefix = `charset-${++nextInstance}-`;
    const id = key => prefix + key;
    const el = key => root.querySelector('#' + id(key));
    const listen = (key, event, fn) => el(key).addEventListener(event, fn);
    const setText = (key, value) => { el(key).textContent = value; };
    const headings = {
        encode: 'Calculate string ID', decode: 'Decode ID to string',
        combinations: 'Generate combinations', variables: 'Find optimal variables'
    };
    const outputTitles = {
        encode: 'Integer ID', decode: 'Decoded text',
        combinations: 'Generation results', variables: 'Variable preview'
    };
    const decimalField = (key, label) => `
        <label class="charset-field" for="${id(key)}"><span>${label}</span>
            <textarea id="${id(key)}" rows="4" inputmode="numeric" spellcheck="false" required></textarea>
        </label>`;
    const nameField = (key, label, value) => `
        <label class="charset-field" for="${id(key)}"><span>${label}</span>
            <input id="${id(key)}" type="text" value="${value}" autocomplete="off" spellcheck="false">
        </label>`;
    const button = (key, label, style = 'secondary', type = 'button') =>
        `<button id="${id(key)}" type="${type}" class="${style}">${label}</button>`;
    const forms = {
        encode: `
            <label class="charset-field" for="${id('source')}"><span>Source text</span>
                <textarea id="${id('source')}" rows="5" spellcheck="false" required></textarea>
            </label>
            <p class="charset-counts" id="${id('counts')}"></p>
            <div class="charset-actions">
                ${button('calculate', 'Calculate ID', 'primary', 'submit')}
                ${button('open-files', 'Open file')}
            </div>`,
        decode: `
            ${decimalField('decimal', 'Decimal integer ID')}
            <p class="charset-hint">Decoding returns the shortest text for the ID. Leading spaces have zero value.</p>
            <div class="charset-actions">${button('decode-go', 'Decode ID', 'primary', 'submit')}</div>`,
        combinations: `
            <label class="charset-field" for="${id('width')}"><span>Characters per combination</span>
                <input id="${id('width')}" type="number" min="1" max="1024" step="1" value="1" required>
            </label>
            ${nameField('comb-name', 'Download filename', 'combinations.txt')}
            <label class="charset-check"><input id="${id('background')}" type="checkbox" checked> Use background worker</label>
            <p class="charset-hint" id="${id('plan')}"></p>
            <div class="charset-actions">
                ${button('generate', 'Generate &amp; download', 'primary', 'submit')}
                ${button('cancel', 'Cancel')}
            </div>`,
        variables: `
            ${decimalField('multiple', 'Positive integer')}
            ${nameField('var-name', 'Download filename', 'optimal_variables.txt')}
            <p class="charset-hint">Decode the first 100 positive multiples and export their text.</p>
            <div class="charset-actions">${button('find', 'Find &amp; download', 'primary', 'submit')}</div>`
    };
    const results = {
        encode: `<div id="${id('encoded')}" hidden>
            <pre class="charset-output" id="${id('integer')}"></pre>
            <dl class="charset-metrics">
                <div><dt>Decimal digits</dt><dd id="${id('digits')}"></dd></div>
                <div><dt>Color indexes</dt><dd id="${id('color-count')}"></dd></div>
                <div><dt>Color grid</dt><dd id="${id('grid')}"></dd></div>
            </dl>
            <div class="charset-swatches" id="${id('colors')}" aria-hidden="true"></div>
            <div class="charset-actions">
                ${button('use-decoder', 'Open in decoder')}
                ${button('download-record', 'Download record')}
            </div>
            <div class="charset-save">
                ${nameField('record-name', 'Workspace filename', 'semantic-record.txt')}
                ${button('save-record', 'Save to workspace')}
            </div>
        </div>`,
        decode: `<pre id="${id('decoded')}" class="charset-output" hidden></pre>`,
        combinations: `<progress id="${id('progress')}" aria-label="Generation progress" value="0" max="1" hidden></progress>
            <div class="charset-actions" id="${id('comb-actions')}" hidden>${button('download-comb', 'Download again')}</div>`,
        variables: `<div id="${id('var-results')}" hidden>
            <div class="charset-table-wrap"><table class="charset-table"><caption>First 10 of 100 variables</caption>
                <thead><tr><th scope="col">Variable</th><th scope="col">Text</th><th scope="col">Length</th></tr></thead>
                <tbody id="${id('var-rows')}"></tbody>
            </table></div>
            <div class="charset-actions">${button('download-vars', 'Download all 100')}</div>
        </div>`
    };
    root.innerHTML = `<div class="charset-app">
        <nav class="charset-tabs" role="tablist" aria-label="Charset tools">${modes.map(([key, label]) =>
            `<button type="button" class="charset-tab" role="tab" id="${id(key+'-tab')}"
                aria-controls="${id(key+'-panel')}">${label}</button>`).join('')}</nav>
        ${modes.map(([key]) => `<section class="charset-panel" id="${id(key+'-panel')}" role="tabpanel" aria-labelledby="${id(key+'-tab')}" hidden>
            <div class="charset-layout">
                <form class="charset-form" id="${id(key+'-form')}">
                    <h2 class="charset-heading">${headings[key]}</h2>${forms[key]}
                </form>
                <section class="charset-result" aria-labelledby="${id(key+'-title')}">
                    <h3 class="charset-heading" id="${id(key+'-title')}">${outputTitles[key]}</h3>
                    <p class="charset-status" role="status" id="${id(key+'-status')}"></p>
                    ${results[key]}
                </section>
            </div>
        </section>`).join('')}
    </div>`;

    let record;
    let combinationFile;
    let variableFile;
    let job;
    let disposed = false;
    function status(mode, message, state = '') {
        const line = el(mode+'-status');
        line.dataset.state = state;
        line.textContent = message;
    }
    function activate(key, focus = false) {
        for (const [mode] of modes) {
            const active = mode === key;
            const tab = el(mode+'-tab');
            tab.setAttribute('aria-selected', String(active));
            tab.tabIndex = active ? 0 : -1;
            el(mode+'-panel').hidden = !active;
            if (active && focus) tab.focus();
        }
    }
    for (const [index, [key]] of modes.entries()) {
        listen(key+'-tab', 'click', () => activate(key));
        listen(key+'-tab', 'keydown', event => {
            const positions = {
                ArrowLeft: (index + modes.length - 1) % modes.length,
                ArrowRight: (index + 1) % modes.length, Home: 0, End: modes.length - 1
            };
            if (!(event.key in positions)) return;
            event.preventDefault();
            activate(modes[positions[event.key]][0], true);
        });
    }
    function onSubmit(mode, action) {
        listen(mode+'-form', 'submit', async event => {
            event.preventDefault();
            try { await action(); }
            catch (error) { if (!disposed) status(mode, error.message, 'error'); }
        });
    }
    function updateCounts() {
        const { characters, words } = countText(el('source').value);
        setText('counts', `${characters.toLocaleString()} character${characters === 1 ? '' : 's'} · ${words.toLocaleString()} word${words === 1 ? '' : 's'}`);
    }
    function calculate() {
        const source = el('source').value;
        if (!source.trim()) throw new Error('Enter text containing at least one non-whitespace character.');
        const integer = encodeString(source);
        const { indexes, valid } = colorGrid(integer);
        record = { integer, content: integer + '\t\n\n' + source, downloadName: indexes.length + '.txt' };
        setText('integer', integer);
        setText('digits', integer.length.toLocaleString());
        setText('color-count', indexes.length.toLocaleString());
        const gridStatus = valid ? 'Valid square' : indexes.some(value => value === 0) ? 'Zero index' : 'Non-square';
        setText('grid', gridStatus);
        el('grid').dataset.valid = String(valid);
        el('grid').title = 'A square number of seven-digit groups with color indexes from 1 to 16,777,216.';
        const strip = el('colors');
        strip.replaceChildren();
        for (const value of indexes.slice(0, 64)) {
            const swatch = document.createElement('span');
            swatch.style.backgroundColor = value > 0 ? '#' + (value - 1).toString(16).padStart(6, '0') : 'transparent';
            strip.append(swatch);
        }
        strip.title = `First ${strip.childElementCount} of ${indexes.length} color indexes`;
        el('encoded').hidden = false;
        status('encode', `Base ${RADIX.toLocaleString()} · positional encoding`);
    }
    function newSource(source, filename) {
        el('source').value = source;
        el('record-name').value = filename || 'semantic-record.txt';
        record = undefined;
        el('encoded').hidden = true;
        updateCounts();
        status('encode', 'Calculate the ID to view and save this record.');
    }
    function newDecimal(value) {
        el('decimal').value = value;
        el('decoded').hidden = true;
        status('decode', 'Decode the integer to view its text.');
    }
    onSubmit('encode', calculate);
    listen('source', 'input', () => {
        updateCounts();
        record = undefined;
        el('encoded').hidden = true;
        status('encode', 'Text changed. Calculate its new ID.');
    });
    listen('open-files', 'click', () => services.open('files'));
    listen('download-record', 'click', () => { if (record) download(record.downloadName, record.content); });
    listen('save-record', 'click', async () => {
        if (!record) return;
        const name = el('record-name').value.trim();
        if (!name) {
            status('encode', 'Enter a workspace filename.', 'error');
            el('record-name').focus();
            return;
        }
        const snapshot = record;
        el('save-record').disabled = true;
        try {
            await services.files.save(name, snapshot.content);
            services.events.dispatchEvent(new Event('files:changed'));
            services.notify(`Saved ${name} to the workspace.`);
            if (!disposed && record === snapshot) status('encode', `Saved as ${name}.`);
        } catch (error) {
            if (!disposed && record === snapshot) status('encode', error.message, 'error');
        } finally {
            if (!disposed) el('save-record').disabled = false;
        }
    });
    listen('use-decoder', 'click', () => {
        if (record) {
            newDecimal(record.integer);
            activate('decode', true);
        }
    });
    listen('decimal', 'input', () => {
        el('decoded').hidden = true;
        status('decode', 'Decode the integer to view its text.');
    });
    onSubmit('decode', () => {
        const text = decodeId(el('decimal').value.trim());
        setText('decoded', text);
        el('decoded').hidden = !text;
        status('decode', text.length === 0 ? 'ID 0 decodes to an empty string.' :
            `${text.length.toLocaleString()} decoded character${text.length === 1 ? '' : 's'}`);
    });

    function showPlan() {
        try {
            const plan = combinationPlan(el('width').value);
            const hint = plan.truncated ? `Export the first ${plan.count.toLocaleString()} of ${plan.total} combinations.`
                : `Export all ${plan.count.toLocaleString()} combinations.`;
            setText('plan', hint);
        } catch (error) { setText('plan', error.message); }
    }
    listen('width', 'input', () => {
        combinationFile = undefined;
        el('comb-actions').hidden = true;
        status('combinations', 'Ready to generate.');
        showPlan();
    });
    function setRunning(running) {
        for (const key of ['width', 'background', 'comb-name', 'generate']) el(key).disabled = running;
        el('cancel').hidden = !running;
        el('progress').hidden = !running;
    }
    listen('cancel', 'click', () => job?.abort());
    listen('download-comb', 'click', () => { if (combinationFile) download(combinationFile.name, combinationFile.blob); });
    onSubmit('combinations', async () => {
        if (job) return;
        const plan = combinationPlan(el('width').value);
        const name = el('comb-name').value.trim() || 'combinations.txt';
        if (plan.width > 4 && !window.confirm(`Generate a file containing ${plan.count.toLocaleString()} combinations of width ${plan.width}?`)) return;
        combinationFile = undefined;
        el('comb-actions').hidden = true;
        const progress = el('progress');
        progress.max = plan.count;
        progress.value = 0;
        const controller = new AbortController();
        job = controller;
        setRunning(true);
        status('combinations', 'Generating combinations…');
        const onProgress = ({ completed }) => {
            if (!disposed && !controller.signal.aborted) progress.value = completed;
        };
        try {
            const { blob } = await runGeneration(plan.width, el('background').checked, onProgress, controller.signal);
            if (disposed || controller.signal.aborted) return;
            combinationFile = { name, blob };
            el('comb-actions').hidden = false;
            status('combinations', `Generated ${plan.count.toLocaleString()} combinations. Downloaded ${name}.`);
            download(name, blob);
        } catch (error) {
            if (controller.signal.aborted) {
                if (!disposed) status('combinations', 'Generation cancelled.');
            } else throw error;
        } finally {
            job = undefined;
            if (!disposed) setRunning(false);
        }
    });

    listen('multiple', 'input', () => {
        variableFile = undefined;
        el('var-results').hidden = true;
        status('variables', 'Find variables to preview their decoded text.');
    });
    listen('download-vars', 'click', () => { if (variableFile) download(variableFile.name, variableFile.content); });
    onSubmit('variables', () => {
        const rows = optimalVariables(el('multiple').value.trim());
        const name = el('var-name').value.trim() || 'optimal_variables.txt';
        const content = rows.map(row => row.variable + '\t' + row.string).join('\n');
        variableFile = { name, content };
        const body = el('var-rows');
        body.replaceChildren();
        for (const row of rows.slice(0, 10)) {
            const tr = body.insertRow();
            for (const value of [row.variable, row.string, row.length]) tr.insertCell().textContent = value;
        }
        el('var-results').hidden = false;
        status('variables', `Downloaded ${rows.length} variables to ${name}.`);
        download(name, content);
    });

    function receive(data) {
        if (typeof data?.text === 'string') {
            newSource(data.text, data.name);
            activate('encode');
        } else if (typeof data?.id === 'string') {
            newDecimal(data.id);
            activate('decode');
        }
    }
    newSource('Hope :: intent;', 'hope.txt');
    calculate();
    newDecimal('');
    el('multiple').value = '1';
    showPlan();
    setRunning(false);
    status('combinations', 'Ready to generate.');
    status('variables', 'Find variables to preview their decoded text.');
    activate('encode');
    receive(payload);
    return { receive, dispose() { disposed = true; job?.abort(); } };
}
