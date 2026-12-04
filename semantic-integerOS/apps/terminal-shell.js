import { encodeString } from '../assets/charset.js';

const pretty = value => JSON.stringify(value, null, 2) ?? '';
const filename = script => script.id + (script.language === 'php' ? '.php' : '.js');
const previewLength = 8192;
let listId = 0;

function simulationPaths(definition) {
    const routes = [
        {path: 'desktop/apps', description: 'List applications in this simulation.', example: {}, run: () => [{id: definition.id, title: definition.title}]},
        {path: 'charset/encode', description: 'Encode text as a semantic integer.', example: {text: 'AA'}, run: args => encodeString(args.text)}
    ];
    return {
        list: () => routes.map(({path, description, example}) => ({path, description, example})),
        async invoke(path, args) {
            const route = routes.find(item => item.path === path);
            if (!route) throw new Error('Unknown simulation path "' + path + '".');
            if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Event arguments must be a JSON object.');
            return route.run(args);
        }
    };
}

export function createTerminalShell({root, definition, services, simulation, onEvent}) {
    const doc = root.ownerDocument;
    const paths = simulation ? simulationPaths(definition) : services?.paths;
    const state = {path: '', payload: '{}', script: ''};
    const bindings = new Map();
    const records = [];
    const lifetime = new AbortController();
    let scripts = [], loading, scriptError = '', busy = '', scriptController, downloadUrl;

    function element(tag, className, content) {
        const node = doc.createElement(tag);
        if (className) node.className = className;
        if (content !== undefined) node.textContent = content;
        return node;
    }
    function button(label, className = 'secondary') {
        const node = element('button', className, label);
        node.type = 'button';
        return node;
    }
    function option(value, label) {
        const node = element('option', '', label);
        node.value = value;
        return node;
    }
    function each(role, update) {
        for (const binding of bindings.values()) {
            if (binding.role === role) update(binding);
        }
    }
    function showRecords({log}) {
        log.replaceChildren();
        if (!records.length) {
            log.textContent = simulation ? 'Simulation ready.' : 'Ready.';
            return;
        }
        for (const [index, record] of records.entries()) {
            const detail = element('details', 'terminal-entry');
            detail.open = index === 0;
            if (record.error) detail.classList.add('terminal-error');
            detail.append(element('summary', '', (record.error ? 'Error · ' : '') + record.name),
                element('pre', '', record.text));
            if (index === 0 && downloadUrl) {
                const link = element('a', 'terminal-download', 'Download full output');
                link.href = downloadUrl;
                link.download = record.json ? 'terminal-output.json' : 'terminal-output.txt';
                detail.append(link);
            }
            log.append(detail);
        }
    }
    function releaseDownload() {
        if (downloadUrl) URL.revokeObjectURL(downloadUrl);
        downloadUrl = null;
    }
    function record(name, value, error = false) {
        if (lifetime.signal.aborted) return;
        const json = !error && typeof value !== 'string';
        let text = json ? pretty(value) : String(value);
        releaseDownload();
        if (text.length > previewLength) {
            downloadUrl = URL.createObjectURL(new Blob([text], {type: json ? 'application/json' : 'text/plain'}));
            // Copy the preview so older entries can release their full strings.
            text = Array.from(text.slice(0, previewLength)).join('') + '\n… (showing first ' +
                previewLength + ' of ' + text.length + ' characters)';
        }
        records.unshift({name, error, json, text});
        if (records.length > 50) records.pop();
        each('transcript', showRecords);
    }
    function updatePath({input, choices, hint, browser, browserList, example}) {
        const catalog = paths?.list() ?? [];
        const query = state.path.trim().toLowerCase();
        const current = catalog.find(item => item.path === state.path);
        const matches = current || !query ? catalog : catalog.filter(({path, description}) =>
            (path + ' ' + description).toLowerCase().includes(query));
        input.value = state.path;
        choices.replaceChildren(...matches.slice(0, 100).map(({path}) => option(path, path)));
        hint.textContent = current?.description || (matches.length ?
            matches.length + (matches.length === 1 ? ' matching path.' : ' matching paths.') : 'No matching paths.');
        example.hidden = !current;
        if (browser.open) {
            browserList.replaceChildren(...matches.map(({path}) => option(path, path)));
            browserList.selectedIndex = current ? matches.indexOf(current) : -1;
        }
    }
    function refreshPaths() { each('path', updatePath); }
    function refreshButtons() {
        each('invoke', ({input}) => { input.disabled = Boolean(busy || !state.path.trim() || !paths); });
        each('run', ({input, cancel}) => {
            input.disabled = Boolean(busy || !state.script || !paths);
            cancel.hidden = busy !== 'run';
        });
        each('script', ({reload}) => { reload.disabled = Boolean(loading || busy); });
    }
    function refreshScripts() {
        each('script', ({input, hint}) => {
            input.replaceChildren(option('', 'Choose a script file'),
                ...scripts.map(script => option(filename(script), filename(script))));
            input.value = state.script;
            hint.textContent = scriptError || (loading ? 'Reading script files…' : scripts.length ? '' : 'No scripts installed.');
        });
        refreshButtons();
    }
    function loadScripts() {
        if (loading) return loading;
        scriptError = '';
        loading = (async () => {
            if (simulation) {
                scripts = [{id: 'simulation', language: 'javascript'}];
            } else {
                const {listScripts} = await import('./terminal-script-runtime.js');
                scripts = await listScripts({signal: lifetime.signal});
            }
            if (!scripts.some(script => filename(script) === state.script)) state.script = '';
        })().catch(error => { scriptError = error.message; }).finally(() => {
            loading = null;
            if (!lifetime.signal.aborted) refreshScripts();
        });
        refreshScripts();
        return loading;
    }
    function updateValue(role, value) {
        if (typeof value !== 'string') throw new Error('Expected text for the ' + role + ' control.');
        if (role === 'script' && value && !scripts.some(script => filename(script) === value)) throw new Error('Unknown script file "' + value + '".');
        state[role] = value;
        each(role, ({input}) => { if (input.value !== value) input.value = value; });
        if (role === 'path') refreshPaths();
        refreshButtons();
    }
    function readValue(widget) {
        const role = widget.template.terminalRole;
        if (role === 'transcript') return records.map(item => item.name + '\n' + item.text).join('\n\n');
        return state[role] ?? '';
    }
    async function execute(role) {
        if (busy) throw new Error('Another terminal command is running.');
        const path = state.path.trim(), scriptId = state.script;
        const name = (role === 'invoke' ? path : scriptId) || (role === 'invoke' ? 'Invoke event' : 'Run script');
        busy = role;
        refreshButtons();
        try {
            let args;
            try { args = JSON.parse(state.payload); } catch (error) { throw new Error('Invalid JSON arguments. ' + error.message); }
            if (!paths) throw new Error('The desktop event catalog is unavailable.');
            let result;
            if (role === 'invoke') {
                if (!path) throw new Error('Choose an event path.');
                result = await paths.invoke(path, args);
            } else {
                const script = scripts.find(item => filename(item) === scriptId);
                if (!script) throw new Error('Choose a script file.');
                scriptController = new AbortController();
                if (simulation) {
                    result = await paths.invoke('charset/encode', {text: args?.text ?? 'AA'});
                } else {
                    const {runScript} = await import('./terminal-script-runtime.js');
                    result = await runScript(script, args, paths, {signal: scriptController.signal, onEvent(entry) {
                        record(entry.path, entry.error ?? entry.result, Boolean(entry.error));
                    }});
                }
            }
            record(name, result);
        } catch (error) {
            record(name, error.message, true);
            throw error;
        } finally {
            busy = '';
            scriptController = null;
            refreshButtons();
        }
    }
    async function invokeWidget(widget, input) {
        const role = widget.template.terminalRole;
        const event = widget.type === 'button' ? 'click' : 'change';
        try {
            if (lifetime.signal.aborted) throw new Error('Terminal closed.');
            if (role === 'invoke' || role === 'run') await execute(role);
            else if (Object.hasOwn(state, role)) {
                if (role === 'script' && loading) await loading;
                updateValue(role, input);
            } else throw new Error('This terminal control is read-only.');
        } catch (error) {
            if (!lifetime.signal.aborted) onEvent({widgetId: widget.id, event, error: error.message});
            throw error;
        }
        if (lifetime.signal.aborted) throw new Error('Terminal closed.');
        const entry = onEvent({widgetId: widget.id, event, value: readValue(widget)});
        if (entry.error) throw new Error(entry.error);
        return entry;
    }
    function render(widget) {
        const role = widget.template.terminalRole;
        const row = element('div', 'terminal-control');
        const binding = {role};
        bindings.set(widget.id, binding);
        // invokeWidget reports errors in the Weaver trace and status before rejecting scripted calls.
        const trigger = value => { invokeWidget(widget, value).catch(() => {}); };
        function field(control) {
            const label = element('label', 'charset-field');
            label.append(element('span', '', widget.label), control);
            row.append(label);
            binding.input = control;
            return control;
        }
        if (role === 'path') {
            const input = field(element('input'));
            input.type = 'search';
            input.placeholder = 'Search event paths';
            input.autocomplete = 'off';
            const choices = element('datalist');
            choices.id = 'terminal-paths-' + ++listId;
            input.setAttribute('list', choices.id);
            const hint = element('small', 'terminal-hint');
            const example = button('Use example arguments', 'weaver-link');
            example.addEventListener('click', () => {
                const selected = paths?.list().find(item => item.path === state.path);
                if (selected) {
                    const args = pretty(selected.example ?? {});
                    const payload = [...bindings.values()].find(item => item.role === 'payload');
                    if (payload) {
                        payload.input.value = args;
                        payload.input.dispatchEvent(new doc.defaultView.Event('change', {bubbles: true}));
                    } else updateValue('payload', args);
                }
            });
            const browser = element('details', 'terminal-browser');
            const browserList = element('select');
            browserList.size = 5;
            browserList.setAttribute('aria-label', 'Matching event paths');
            browser.append(element('summary', '', 'Browse paths'), browserList);
            browser.addEventListener('toggle', () => { if (browser.open) updatePath(binding); });
            browserList.addEventListener('change', () => { if (browserList.value) trigger(browserList.value); });
            row.append(choices, hint, example, browser);
            Object.assign(binding, {choices, hint, example, browser, browserList});
            input.addEventListener('focus', () => updatePath(binding));
            input.addEventListener('input', () => updateValue(role, input.value));
            input.addEventListener('change', () => trigger(input.value));
            updatePath(binding);
        } else if (role === 'payload') {
            const input = field(element('textarea'));
            input.value = state.payload;
            input.rows = 3;
            input.spellcheck = false;
            input.addEventListener('input', () => updateValue(role, input.value));
            input.addEventListener('change', () => trigger(input.value));
        } else if (role === 'script') {
            const input = field(element('select'));
            const reload = button('Refresh scripts', 'weaver-link');
            const hint = element('small', 'terminal-hint');
            hint.setAttribute('role', 'status');
            Object.assign(binding, {hint, reload});
            row.append(reload, hint);
            input.addEventListener('change', () => trigger(input.value));
            reload.addEventListener('click', loadScripts);
            if (scripts.length) refreshScripts();
            else loadScripts();
        } else if (role === 'transcript') {
            const header = element('div', 'terminal-heading');
            const clear = button('Clear', 'weaver-link');
            const log = element('div', 'terminal-log');
            log.setAttribute('role', 'log');
            log.setAttribute('aria-label', widget.label);
            header.append(element('h3', '', widget.label), clear);
            row.append(header, log);
            binding.log = log;
            clear.addEventListener('click', () => { releaseDownload(); records.length = 0; each('transcript', showRecords); });
            showRecords(binding);
        } else {
            const input = button(widget.label, 'primary');
            binding.input = input;
            input.addEventListener('click', () => trigger());
            row.append(input);
            if (role === 'run') {
                const cancel = button('Stop script');
                cancel.addEventListener('click', () => scriptController?.abort());
                binding.cancel = cancel;
                row.append(cancel);
            }
            refreshButtons();
        }
        return row;
    }
    for (const type of ['paths:changed', 'applications:changed', 'widget-types:changed', 'application:started', 'application:terminated']) {
        if (!simulation) services?.events?.addEventListener(type, refreshPaths, {signal: lifetime.signal});
    }
    return {render, readValue, invokeWidget, resetPage() { bindings.clear(); }, dispose() {
        lifetime.abort();
        scriptController?.abort();
        releaseDownload();
        bindings.clear();
    }};
}
