import assert from 'node:assert/strict';
import test from 'node:test';
import { DATA_DICTIONARY, DATA_EXAMPLES, DATA_FAMILIES, DATA_TARGETS, crosswalkCell, inferFamily, produceData, renderData } from '../apps/weaver-data.js';

const project = (source, family, target) => renderData(produceData(source, family), target);
const hex = bytes => Buffer.from(bytes).toString('hex');

test('all 98 Crosswalk 001 cells retain the PDF dictionary number and cell-specific class', () => {
    const ids = [
        [1, 2, 3, 4, 5, 6, 7], [8, 9, 10, 11, 5, 12, 7], [13, 14, 10, 11, 5, 12, 7],
        [15, 16, 10, 11, 5, 17, 7], [18, 19, 10, 11, 5, 17, 7], [20, 21, 10, 11, 5, 22, 7],
        [23, 24, 10, 11, 5, 22, 7], [25, 26, 10, 27, 28, 29, 7], [30, 31, 10, 32, 28, 29, 7],
        [33, 33, 34, 11, 35, 36, 7], [37, 37, 34, 11, 38, 39, 7], [40, 40, 41, 42, 43, 44, 7],
        [45, 46, 47, 48, 49, 50, 7], [51, 51, 52, 53, 54, 55, 7]
    ];
    const direct = new Set(['S32', 'S64', 'F32', 'F64', 'V128']);
    function classification(family, target) {
        if (target === 'Container') return 'semantic/interop';
        if (target === 'Wasm') return direct.has(family) ? 'exact/direct' : 'lowered/mapped';
        if (target === 'x86-64') return family === 'Boolean' ? 'boundary/caution' : 'exact/direct';
        if (target === 'C' || target === 'C++') return family === 'V128' ? 'lowered/mapped' : 'exact/direct';
        if (family === 'Pointer') return 'boundary/caution';
        return family === 'Bytes' || (target === 'TypeScript' && family === 'F64') ? 'exact/direct' : 'semantic/interop';
    }
    const used = new Set();
    for (const [index, family] of DATA_FAMILIES.entries()) {
        assert.equal(inferFamily(DATA_EXAMPLES[family]), family);
        const value = produceData(DATA_EXAMPLES[family], family);
        assert.deepEqual(produceData(DATA_EXAMPLES[family]), value);
        assert.deepEqual(produceData(value.value, family), value);
        for (const [column, target] of DATA_TARGETS.entries()) {
            const result = renderData(value, target);
            used.add(result.id);
            assert.equal(result.id, ids[index][column], family + ' / ' + target);
            assert.equal(result.classification, classification(family, target));
            assert.equal(result.label, DATA_DICTIONARY[result.id]);
            assert.ok(result.text.length && result.note.length);
            assert.equal(target === 'Container' && result.text !== value.value, false);
        }
    }
    assert.deepEqual([...used].sort((a, b) => a - b), Array.from({ length: 55 }, (_, index) => index + 1));
    assert.equal(DATA_DICTIONARY[6], 'x86 Boolean stored/interpreted in byte/dword');
    assert.equal(DATA_DICTIONARY[54], 'Wasm i32 / i64 address representation');
    assert.throws(() => crosswalkCell('unknown', 'Wasm'), /family/);
    assert.throws(() => crosswalkCell('S8', 'unknown'), /target/);
});

test('each integer width checks both endpoints, preserves exact decimal bits and lowers to the proper Wasm width', () => {
    for (const width of [8, 16, 32, 64]) {
        const sign = 1n << BigInt(width - 1);
        for (const [family, lo, hi] of [['S' + width, -sign, sign - 1n], ['U' + width, 0n, 2n * sign - 1n]]) {
            for (const endpoint of [lo, hi]) {
                assert.equal(produceData(endpoint.toString(), family).value, endpoint.toString());
                const result = project(endpoint.toString(), family, 'Wasm');
                assert.equal(result.bytes.length, Math.max(4, width / 8));
            }
            for (const outside of [lo - 1n, hi + 1n]) assert.throws(() => produceData(outside.toString(), family), /range/);
        }
    }
    assert.equal(hex(project('-2', 'S8', 'Wasm').bytes), 'feffffff');
    assert.equal(hex(project('254', 'U8', 'Wasm').bytes), 'fe000000');
    assert.equal(hex(project('0x0102030405060708', 'U64', 'Container').bytes), '0807060504030201');
    assert.match(project('18446744073709551615', 'U64', 'TypeScript').text, /18446744073709551615n/);
    assert.match(project('-9223372036854775808', 'S64', 'C++').text, /INT64_MIN/);
    assert.throws(() => produceData('18446744073709551616'), /64-bit/);
});

test('binary32 rounding, signed zero, IEEE specials and overflow remain explicit and serializable', () => {
    assert.equal(hex(project('-0', 'F32', 'Wasm').bytes), '00000080');
    assert.equal(hex(project('0.1', 'F32', 'x86-64').bytes), 'cdcccc3d');
    assert.equal(hex(project('1.000000059604644775390625', 'F32', 'C').bytes), '0000803f');
    assert.equal(hex(project('1.00000005960464477539062500000000001', 'F32', 'C').bytes), '0100803f');
    assert.equal(hex(project('-Infinity', 'F64', 'C').bytes), '000000000000f0ff');
    assert.equal(hex(project('NaN', 'F64', 'Container').bytes), '000000000000f87f');
    for (const token of ['NaN', '-Infinity', 'Infinity', '-0']) {
        const value = produceData(token, 'F32');
        assert.deepEqual(produceData(JSON.parse(JSON.stringify(value)).value, 'F32'), value);
    }
    assert.equal(project('NaN', 'F64', 'Wasm').text, '(f64.const nan)');
    assert.throws(() => produceData('1e39', 'F32'), /overflows/);
    assert.throws(() => produceData('1e999', 'F64'), /overflows/);
    assert.throws(() => produceData('1x', 'F64'), /floating-point/);
});

test('byte strings and vectors keep octet order and validate every lane before conversion', () => {
    const bytes = produceData('hex:00 fe ff');
    assert.deepEqual(bytes, { family: 'Bytes', value: '[0,254,255]' });
    assert.equal(hex(renderData(bytes, 'Wasm').bytes), '00feff');
    assert.equal(renderData(bytes, 'Python').text, 'value = bytes.fromhex("00 fe ff")');
    assert.equal(renderData(bytes, 'Wasm').text, '(data (i32.const 0) "\\00\\fe\\ff")');
    assert.equal(project('[]', 'Bytes', 'Wasm').bytes.length, 0);
    const vector = 'hex:' + 'ff '.repeat(16);
    assert.equal(inferFamily(vector), 'V128');
    assert.equal(project(vector, 'Bytes', 'Container').family, 'Bytes');
    assert.equal(project(vector, 'V128', 'C').text.split('-1').length - 1, 16);
    assert.match(project(vector, 'V128', 'Wasm').text, /i8x16 (255 ){15}255\)/);
    for (const invalid of ['[256]', '[-1]', '[1.0000000000000001]', '[1,]', 'hex:abc']) {
        assert.throws(() => produceData(invalid, 'Bytes'));
    }
    assert.throws(() => produceData('[1,2,3]', 'V128'), /16 octets/);
});

test('address records distinguish symbolic host handles from exact numeric address bits', () => {
    const symbolic = produceData('&buffer');
    for (const target of DATA_TARGETS) {
        const result = renderData(symbolic, target);
        assert.equal(result.bytes, null);
        assert.match(result.text, /buffer/);
    }
    assert.equal(produceData('null').value, '@0x0');
    assert.equal(project('@0xffffffff', 'Pointer', 'Wasm').bytes.length, 4);
    const large = project('@0x100000000', 'Pointer', 'Wasm');
    assert.equal(large.text, '(i64.const 0x100000000)');
    assert.equal(hex(large.bytes), '0000000001000000');
    assert.match(large.note, /memory64/);
    assert.equal(hex(project('null', 'Pointer', 'Container').bytes), '0000000000000000');
    for (const input of ['&', '&bad;name', '@-1', '@0x10000000000000000']) assert.throws(() => produceData(input));
});
