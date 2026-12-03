import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import {
    CHARSET, RADIX, colorGrid, combinationPlan, countText, decodeId,
    encodeString, generateCombinations, optimalVariables,
} from '../assets/charset.js';

test('IDs match the original Charset App, including its zero digit', () => {
    assert.equal(RADIX, 34914);
    const vectors = [
        ['!', '1'], ['A', '33'], ['AA', '1152195'], ['λ', '635'],
        ['中文', '83138593'], ['A\n\t', '41445536549'],
    ];
    for (const [text, decimal] of vectors) {
        assert.equal(encodeString(text), decimal);
        assert.equal(decodeId(decimal), text);
    }
    assert.equal(encodeString('  A'), '33');
    assert.equal(decodeId('00033'), 'A');
    assert.equal(encodeString(' '), '0');
    assert.equal(decodeId('0'), '');
    assert.throws(() => encodeString(''), /nonempty/);
    assert.throws(() => encodeString('🙂'), /U\+1F642/);
    for (const invalid of ['', '-1', '1.5', '1e3', '0x10', Number.MAX_SAFE_INTEGER + 1]) {
        assert.throws(() => decodeId(invalid), /decimal integer/);
    }
});

test('word counts and seven-digit color groups follow the input event rules', () => {
    assert.deepEqual(countText(' A\n中 \t'), { characters: 6, words: 2 });
    assert.deepEqual(countText(' \t\n'), { characters: 3, words: 0 });
    assert.deepEqual(colorGrid('1152195'), { indexes: [1152195], valid: true });
    assert.deepEqual(colorGrid('83138593'), { indexes: [8313859, 3], valid: false });
    assert.deepEqual(colorGrid('1000000000000100000023'), {
        indexes: [1000000, 1, 2, 3], valid: true,
    });
    assert.equal(colorGrid('1000000000000000000023').valid, false);
    assert.equal(colorGrid('0').valid, false);
});

test('optimal variables are the first 100 exact positive multiples', () => {
    const step = 123456789012345678901n;
    const rows = optimalVariables(step.toString());
    assert.equal(rows.length, 100);
    for (const [index, row] of rows.entries()) {
        const decimal = ((BigInt(index) + 1n) * step).toString();
        assert.equal(row.variable, decimal);
        assert.equal(encodeString(row.string), decimal);
        assert.equal(row.length, row.string.length);
    }
    assert.throws(() => optimalVariables('0'), /positive/);
});

test('export limits preserve the exact size of the search space', () => {
    assert.deepEqual(combinationPlan(1), { width: 1, total: '34914', count: 34914, truncated: false });
    assert.equal(combinationPlan(2).count, 1_000_000);
    const wide = combinationPlan(1024);
    assert.equal(wide.total, String(34914n ** 1024n));
    assert.equal(wide.count, Math.floor(32 * 1024 * 1024 / (3 * wide.width + 1)));
    assert.equal(wide.truncated, true);
    for (const width of [0, 1025, '1.5']) assert.throws(() => combinationPlan(width));
});

test('export writes fixed-width rows, preserving spaces, tabs and newline digits', async () => {
    let completed = 0;
    const { blob, plan } = await generateCombinations(2, {
        onProgress(progress) {
            assert(progress.completed > completed && progress.completed <= progress.total);
            completed = progress.completed;
        },
    });
    assert.equal(completed, plan.count);
    const content = await blob.text();
    assert.equal(content.length, 3 * plan.count);
    for (const index of [0, 1, RADIX - 2, RADIX - 1, RADIX, plan.count - 1]) {
        const row = CHARSET[Math.floor(index / RADIX)] + CHARSET[index % RADIX] + '\n';
        assert.equal(content.slice(index * 3, index * 3 + 3), row);
    }
    assert.equal(content.slice((RADIX - 2) * 3, (RADIX + 1) * 3), ' \n\n \t\n! \n');
});

test('a cancelled export stops at a chunk boundary', async () => {
    const controller = new AbortController();
    let reports = 0;
    await assert.rejects(generateCombinations(2, {
        signal: controller.signal,
        onProgress() {
            reports++;
            controller.abort();
        },
    }), { name: 'AbortError' });
    assert.equal(reports, 1);
});

test('each bundled record independently verifies its stored decimal ID and exact text', async () => {
    const directory = new URL('../records/', import.meta.url);
    const names = (await readdir(directory)).filter(name => name.endsWith('.txt'));
    const required = [
        'functionally-characterized-language.txt', 'f1_00000_system-of-facts-1.txt',
        'i1_00000_system-of-intent-1.txt', 'y1_00001_keyword-system-1.txt',
        'z1_00000_semantic-system-1.txt',
        ...Array.from({ length: 5 }, (_, i) => `x1_0000${i}_widget-system-1.txt`),
    ];
    for (const name of required) assert(names.includes(name), `Missing ${name}`);
    for (const name of names) {
        const raw = await readFile(new URL(name, directory), 'utf8');
        const record = /^(\d+)\t\n\n([\s\S]+)$/.exec(raw.replaceAll('\r\n', '\n'));
        assert(record, `Invalid record header in ${name}`);
        const [, decimal, body] = record;
        assert.equal(encodeString(body), decimal, `Stored ID disagrees with text in ${name}`);
        assert.equal(decodeId(decimal), body, `Decoded text disagrees with ${name}`);
    }
});
