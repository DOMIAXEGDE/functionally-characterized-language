import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { encodeString } from '../assets/charset.js';
import { listScripts, runScript } from '../apps/terminal-script-runtime.js';

const charsetPaths = {
    list: () => [{ path: 'charset/encode', description: 'Encode source text.', example: { text: 'AA' } }],
    invoke(path, { text }) {
        assert.equal(path, 'charset/encode');
        return encodeString(text);
    }
};

test('installed JavaScript runs real path arguments and surfaces dispatch errors', async () => {
    const script = { id: 'encode-text', language: 'javascript' };
    const events = [];
    const value = await runScript(script, {}, charsetPaths, { onEvent: entry => events.push(entry) });
    assert.deepEqual(value, { text: 'AA', id: '1152195' });
    assert.deepEqual(events, [{ path: 'charset/encode', args: { text: 'AA' }, result: '1152195' }]);
    const paths = { ...charsetPaths, invoke() { throw new Error('unavailable'); } };
    await assert.rejects(runScript(script, {}, paths), /charset\/encode: unavailable/);
    await assert.rejects(runScript({ id: '../apps/desktop', language: 'javascript' }, {}, paths), /installed/);
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(runScript(script, {}, paths, { signal: controller.signal }), { name: 'AbortError' });
});

test('Stop releases the console during an event or a script await and ignores late work', { timeout: 3000 }, async t => {
    const install = await mkdtemp(join(tmpdir(), 'semantic-terminal-'));
    t.after(() => rm(install, { recursive: true, force: true }));
    await mkdir(join(install, 'apps'));
    await mkdir(join(install, 'scripts'));
    const bridge = join(install, 'apps', 'terminal-script-runtime.mjs');
    await copyFile(new URL('../apps/terminal-script-runtime.js', import.meta.url), bridge);
    await writeFile(join(install, 'package.json'), '{"type":"module"}');
    await writeFile(join(install, 'scripts', 'waiting.js'), `
        export async function run(shell, input) {
            await input.wait(shell.signal);
            return shell.invoke('finish');
        }
    `);
    const { runScript: runInstalled } = await import(pathToFileURL(bridge));
    for (const waitInsideEvent of [false, true]) {
        const controller = new AbortController();
        let entered, release;
        const waiting = new Promise(resolve => { entered = resolve; });
        const pending = new Promise(resolve => { release = resolve; });
        const calls = [], events = [];
        const input = { wait(signal) {
            assert.equal(signal, controller.signal);
            if (!waitInsideEvent) { entered(); return pending; }
        } };
        const paths = { invoke(path) {
            calls.push(path);
            entered();
            return pending;
        } };
        const run = runInstalled({id: 'waiting', language: 'javascript'}, input, paths,
            { signal: controller.signal, onEvent: value => events.push(value) });
        await waiting;
        controller.abort();
        await assert.rejects(run, { name: 'AbortError' });
        release('late result');
        await new Promise(resolve => setImmediate(resolve));
        assert.deepEqual(calls, waitInsideEvent ? ['finish'] : []);
        assert.deepEqual(events, []);
    }
});

test('PHP discovers installed files, invokes the live runtime and resumes on its exact result', { timeout: 10000 }, async t => {
    if (spawnSync('php', ['-v'], { windowsHide: true }).error?.code === 'ENOENT') {
        return t.skip('PHP CLI is unavailable.');
    }
    const root = fileURLToPath(new URL('../', import.meta.url));
    const server = spawn('php', ['-S', '127.0.0.1:0', '-t', root], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    t.after(() => server.kill());
    const base = await new Promise((resolve, reject) => {
        let message = '';
        server.stderr.on('data', chunk => {
            message += chunk;
            const address = message.match(/http:\/\/127\.0\.0\.1:\d+/);
            if (address) resolve(address[0]);
        });
        server.once('error', reject);
        server.once('exit', () => reject(new Error('PHP exited before serving. ' + message)));
    });
    const endpoint = new URL('/apps/terminal-scripts.php', base);
    const fetch = globalThis.fetch;
    t.mock.method(globalThis, 'fetch', (_url, options) => fetch(endpoint, options));
    const catalog = await listScripts();
    const php = catalog.find(script => script.id === 'encode-text' && script.language === 'php');
    assert.ok(php);
    assert.ok(catalog.some(script => script.id === 'encode-text' && script.language === 'javascript'));
    const text = 'A'.repeat(24);
    assert.deepEqual(await runScript(php, { text }, charsetPaths), { text, id: encodeString(text) });
    await assert.rejects(runScript(php, {}, { list: () => [] }), /Unknown event path/);
    const post = {
        method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base },
        body: JSON.stringify({ id: '../index', paths: [], step: 0 })
    };
    const unknown = await fetch(endpoint, post);
    assert.equal(unknown.status, 404);
    for (const headers of [{ Origin: 'https://other.example' }, { 'Sec-Fetch-Site': 'same-site' }]) {
        const response = await fetch(endpoint, { ...post, headers: { ...post.headers, ...headers } });
        assert.equal(response.status, 403);
    }
    const direct = await fetch(new URL('/scripts/encode-text.php', base));
    assert.equal(direct.status, 404);
});
