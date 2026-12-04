const endpoint = new URL('./terminal-scripts.php', import.meta.url);
const maxCalls = 256;
const scriptId = /^[a-z0-9][a-z0-9_-]{0,79}$/;

function waitFor(task, signal) {
    if (!signal) return task;
    let stop;
    const cancelled = new Promise((_, reject) => {
        stop = () => reject(signal.reason);
        if (signal.aborted) stop();
        else signal.addEventListener('abort', stop, { once: true });
    });
    return Promise.race([task, cancelled]).finally(() => signal.removeEventListener('abort', stop));
}

async function readEndpoint(options) {
    const response = await fetch(endpoint, { cache: 'no-store', ...options });
    let data;
    try {
        data = await response.json();
    } catch {
        options.signal?.throwIfAborted();
        throw new Error('Could not read the script service response (HTTP ' + response.status + ').');
    }
    if (!response.ok) throw new Error(data?.error || 'Script service returned HTTP ' + response.status + '.');
    return data;
}

export async function listScripts({ signal } = {}) {
    return readEndpoint({ signal });
}

export async function runScript(script, input, paths, { signal, onEvent } = {}) {
    if (typeof script?.id !== 'string' || !scriptId.test(script.id) ||
        !['javascript', 'php'].includes(script.language)) {
        throw new Error('Select an installed PHP or JavaScript file.');
    }
    let calls = 0;
    let active = true;
    const shell = {
        signal,
        list: () => paths.list(),
        async invoke(path, args = {}) {
            signal?.throwIfAborted();
            if (!active) throw new Error('The script has already finished.');
            if (calls >= maxCalls) throw new Error('A script can invoke at most ' + maxCalls + ' events per run.');
            calls++;
            let result;
            try {
                result = (await waitFor(paths.invoke(path, args), signal)) ?? null;
            } catch (error) {
                signal?.throwIfAborted();
                const message = error?.message ?? String(error);
                onEvent?.({ path, args, error: message });
                throw new Error(path + ': ' + message, { cause: error });
            }
            signal?.throwIfAborted();
            if (active) onEvent?.({ path, args, result });
            return result;
        }
    };
    try {
        signal?.throwIfAborted();
        if (script.language === 'javascript') {
            const url = new URL('../scripts/' + script.id + '.js', import.meta.url);
            if (script.revision) url.searchParams.set('revision', script.revision);
            const module = await waitFor(import(url.href), signal);
            if (typeof module.run !== 'function') throw new Error('A JavaScript script file must export run(shell, input).');
            signal?.throwIfAborted();
            const result = await waitFor(module.run(shell, input), signal);
            signal?.throwIfAborted();
            return result ?? null;
        }
        let state = null;
        let result = null;
        while (true) {
            const reply = await readEndpoint({
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: script.id, paths: shell.list(), input, step: calls, state, result }),
                signal
            });
            signal?.throwIfAborted();
            if (reply?.kind === 'return') return reply.value;
            if (reply?.kind !== 'invoke') throw new Error('Unexpected response from the PHP script.');
            state = reply.state;
            result = await shell.invoke(reply.path, reply.args);
        }
    } finally {
        active = false;
    }
}
