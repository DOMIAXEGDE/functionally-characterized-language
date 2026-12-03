// Crosswalk 001, page 1. Classification belongs to each cell, even for repeated dictionary IDs.
export const DATA_FAMILIES = Object.freeze(['Boolean', 'S8', 'U8', 'S16', 'U16', 'S32', 'U32', 'S64', 'U64', 'F32', 'F64', 'V128', 'Bytes', 'Pointer']);
export const DATA_TARGETS = Object.freeze(['C', 'C++', 'Python', 'TypeScript', 'Wasm', 'x86-64', 'Container']);
const matrix = {
    Boolean: [[1, 2, 3, 4, 5, 6, 7], 'eesslbs'],
    S8: [[8, 9, 10, 11, 5, 12, 7], 'eessles'],
    U8: [[13, 14, 10, 11, 5, 12, 7], 'eessles'],
    S16: [[15, 16, 10, 11, 5, 17, 7], 'eessles'],
    U16: [[18, 19, 10, 11, 5, 17, 7], 'eessles'],
    S32: [[20, 21, 10, 11, 5, 22, 7], 'eessees'],
    U32: [[23, 24, 10, 11, 5, 22, 7], 'eessles'],
    S64: [[25, 26, 10, 27, 28, 29, 7], 'eessees'],
    U64: [[30, 31, 10, 32, 28, 29, 7], 'eessles'],
    F32: [[33, 33, 34, 11, 35, 36, 7], 'eessees'],
    F64: [[37, 37, 34, 11, 38, 39, 7], 'eeseees'],
    V128: [[40, 40, 41, 42, 43, 44, 7], 'llssees'],
    Bytes: [[45, 46, 47, 48, 49, 50, 7], 'eeeeles'],
    Pointer: [[51, 51, 52, 53, 54, 55, 7], 'eebbles']
};
const classes = { e: 'exact/direct', l: 'lowered/mapped', s: 'semantic/interop', b: 'boundary/caution' };

// Page 2. Entry zero is unused so an ID is its own lookup index.
export const DATA_DICTIONARY = Object.freeze([null,
    'C _Bool / bool', 'C++ bool', 'Python bool', 'TypeScript boolean', 'Wasm i32',
    'x86 Boolean stored/interpreted in byte/dword', 'Container pass-through', 'C int8_t',
    'C++ std::int8_t', 'Python int', 'TypeScript number', 'x86 byte', 'C uint8_t',
    'C++ std::uint8_t', 'C int16_t', 'C++ std::int16_t', 'x86 word', 'C uint16_t',
    'C++ std::uint16_t', 'C int32_t', 'C++ std::int32_t', 'x86 dword', 'C uint32_t',
    'C++ std::uint32_t', 'C int64_t', 'C++ std::int64_t', 'TypeScript bigint / number',
    'Wasm i64', 'x86 qword', 'C uint64_t', 'C++ std::uint64_t', 'TypeScript bigint',
    'C/C++ float', 'Python float', 'Wasm f32', 'x86 binary32', 'C/C++ double', 'Wasm f64',
    'x86 binary64', 'C/C++ SIMD intrinsic type', 'Python extension/bytes representation',
    'TypeScript typed-array/interop representation', 'Wasm v128', 'x86 XMM register',
    'C unsigned char[]', 'C++ std::byte[]', 'Python bytes', 'TypeScript Uint8Array',
    'Wasm linear memory', 'x86 byte sequence', 'C/C++ T *', 'Python FFI/native handle',
    'TypeScript number / bigint address representation', 'Wasm i32 / i64 address representation',
    'x86 address/register'
]);

export function crosswalkCell(family, target) {
    if (!Object.hasOwn(matrix, family)) throw new Error('Unknown Crosswalk family "' + family + '".');
    const column = DATA_TARGETS.indexOf(target);
    if (column < 0) throw new Error('Unknown Crosswalk target "' + target + '".');
    const [ids, codes] = matrix[family];
    const id = ids[column];
    return { id, label: DATA_DICTIONARY[id], classification: classes[codes[column]] };
}

export const DATA_EXAMPLES = Object.freeze({
    Boolean: 'true', S8: '-1', U8: '255', S16: '-129', U16: '256', S32: '-32769',
    U32: '65536', S64: '-2147483649', U64: '18446744073709551615', F32: '1.5', F64: '0.1',
    V128: '[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]', Bytes: '[0,127,255]', Pointer: '&buffer'
});

const maxText = 8192;
const integerSyntax = /^([+-]?)(0[xX][\da-fA-F]+|\d+)$/;
const floatSyntax = /^[+-]?(?:(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|inf(?:inity)?|nan)$/i;

function literal(source) {
    if (typeof source !== 'string' || source.length > maxText || !source.trim()) {
        throw new Error('Supply a nonempty data literal of up to ' + maxText + ' characters.');
    }
    return source.trim();
}

function readInteger(source) {
    const match = integerSyntax.exec(source);
    if (!match) throw new Error('Expected a decimal or hexadecimal integer.');
    const magnitude = BigInt(match[2]);
    return match[1] === '-' ? -magnitude : magnitude;
}

function fits(number, family) {
    const width = Number(family.slice(1));
    return (family[0] === 'S' ? BigInt.asIntN(width, number) : BigInt.asUintN(width, number)) === number;
}

// Number() can round a decimal onto the exact midpoint between two binary32 values.
// Only at that midpoint do we need the original decimal digits to avoid rounding twice.
function roundBinary32(source, parsed) {
    const magnitude = Math.abs(parsed);
    const rounded = Math.fround(magnitude);
    if (!Number.isFinite(magnitude) || rounded === magnitude) return Math.fround(parsed);
    const view = new DataView(new ArrayBuffer(8));
    view.setFloat32(0, rounded);
    const bits = view.getUint32(0);
    view.setUint32(0, rounded > magnitude ? bits - 1 : bits + 1);
    const adjacent = view.getFloat32(0);
    const lower = Math.min(rounded, adjacent), upper = Math.max(rounded, adjacent);
    const midpoint = (lower + (Number.isFinite(upper) ? upper : 2 ** 128)) / 2;
    if (magnitude !== midpoint) return Math.fround(parsed);

    const [mantissa, exp = '0'] = source.replace(/^[+-]/, '').toLowerCase().split('e');
    const fraction = mantissa.split('.')[1] || '';
    const power10 = Number(exp) - fraction.length;
    let decimal = BigInt(mantissa.replace('.', ''));
    view.setFloat64(0, midpoint);
    const midpointBits = view.getBigUint64(0);
    let binary = (1n << 52n) | (midpointBits & ((1n << 52n) - 1n));
    const power2 = Number(midpointBits >> 52n) - 1023 - 52;
    if (power2 > 0) binary <<= BigInt(power2);
    else decimal <<= BigInt(-power2);
    if (power10 > 0) decimal *= 10n ** BigInt(power10);
    else binary *= 10n ** BigInt(-power10);
    const result = decimal === binary ? rounded : decimal < binary ? lower : upper;
    return source.startsWith('-') ? -result : result;
}

function floatValue(source, family) {
    if (!floatSyntax.test(source)) throw new Error('Expected a floating-point literal.');
    if (/^[+-]?nan$/i.test(source)) return 'NaN';
    if (/^[+-]?inf(?:inity)?$/i.test(source)) return source[0] === '-' ? '-Infinity' : 'Infinity';
    const parsed = Number(source);
    const number = family === 'F32' ? roundBinary32(source, parsed) : parsed;
    if (!Number.isFinite(number)) throw new Error('Finite literal overflows ' + family + '.');
    return Object.is(number, -0) ? '-0' : String(number);
}

function octets(source) {
    if (/^(?:hex:|0x)/i.test(source)) {
        const hex = source.replace(/^(?:hex:|0x)/i, '').replace(/\s+/g, '');
        if (!/^(?:[0-9a-fA-F]{2})*$/.test(hex)) throw new Error('Use two hexadecimal digits per octet.');
        return Uint8Array.from(hex.match(/../g) || [], pair => parseInt(pair, 16));
    }
    if (!source.startsWith('[') || !source.endsWith(']')) throw new Error('Supply an array of octets or hex: followed by byte pairs.');
    const body = source.slice(1, -1).trim();
    if (!body) return new Uint8Array();
    return Uint8Array.from(body.split(','), item => {
        const token = item.trim();
        if (!/^(?:0|[1-9]\d{0,2})$/.test(token) || Number(token) > 255) throw new Error('Each octet must be an integer from 0 to 255.');
        return Number(token);
    });
}

function pointerValue(source) {
    if (/^&[a-zA-Z_][a-zA-Z_0-9]{0,127}$/.test(source)) return source;
    if (source === 'null') return '@0x0';
    const address = source.startsWith('@') ? source.slice(1) : source;
    if (!/^(?:0[xX][\da-fA-F]+|\d+)$/.test(address)) throw new Error('Use &symbol, null, or an unsigned address such as @0x1000.');
    const number = BigInt(address);
    if (!fits(number, 'U64')) throw new Error('Address exceeds the 64-bit pointer model.');
    return '@0x' + number.toString(16);
}

/** Untagged integer literals choose the narrowest exact signed (negative) or unsigned family. */
export function inferFamily(source) {
    const value = literal(source);
    if (/^(true|false)$/i.test(value)) return 'Boolean';
    if (value.startsWith('&') || value.startsWith('@') || value === 'null') {
        pointerValue(value);
        return 'Pointer';
    }
    if (value.startsWith('[') || /^hex:/i.test(value)) return octets(value).length === 16 ? 'V128' : 'Bytes';
    if (integerSyntax.test(value) && value !== '-0') {
        const number = readInteger(value);
        const prefix = number < 0n ? 'S' : 'U';
        for (const width of [8, 16, 32, 64]) if (fits(number, prefix + width)) return prefix + width;
        throw new Error('Integer is outside the supported 64-bit families.');
    }
    const number = Number(floatValue(value, 'F64'));
    return Number.isFinite(number) && Object.is(Math.fround(number), number) ? 'F32' : 'F64';
}

/** Produce JSON-portable typed data. Canonical values are strings, including exact integers and IEEE specials. */
export function produceData(source, family = 'auto') {
    const input = literal(source);
    if (family === 'auto') family = inferFamily(input);
    if (!DATA_FAMILIES.includes(family)) throw new Error('Unknown Crosswalk family "' + family + '".');
    let value;
    if (family === 'Boolean') {
        if (!/^(true|false|0|1)$/i.test(input)) throw new Error('Expected true, false, 0 or 1.');
        value = /^(true|1)$/i.test(input) ? 'true' : 'false';
    } else if (family[0] === 'S' || family[0] === 'U') {
        const number = readInteger(input);
        if (!fits(number, family)) throw new Error(input + ' is outside the range of ' + family + '.');
        value = number.toString();
    } else if (family === 'F32' || family === 'F64') {
        value = floatValue(input, family);
    } else if (family === 'Pointer') {
        value = pointerValue(input);
    } else {
        const bytes = octets(input);
        if (family === 'V128' && bytes.length !== 16) throw new Error('V128 requires exactly 16 octets.');
        value = '[' + bytes.join(',') + ']';
        if (value.length > maxText) throw new Error('Canonical byte array exceeds ' + maxText + ' characters.');
    }
    return { family, value };
}

function integerBytes(number, size) {
    let bits = BigInt.asUintN(size * 8, number);
    const bytes = new Uint8Array(size);
    for (let i = 0; i < size; i++) {
        bytes[i] = Number(bits & 255n);
        bits >>= 8n;
    }
    return bytes;
}

function marshal(family, value, target) {
    if (family === 'Bytes' || family === 'V128') return octets(value);
    if (family === 'Pointer') {
        if (value[0] === '&') return null;
        const address = BigInt(value.slice(1));
        return integerBytes(address, target === 'Wasm' && fits(address, 'U32') ? 4 : 8);
    }
    if (family === 'Boolean') return integerBytes(value === 'true' ? 1n : 0n, target === 'Wasm' ? 4 : 1);
    const size = Number(family.slice(1)) / 8;
    if (family === 'F32' || family === 'F64') {
        if (value === 'NaN') return integerBytes(size === 4 ? 0x7fc00000n : 0x7ff8000000000000n, size);
        const bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
        if (size === 4) view.setFloat32(0, Number(value), true);
        else view.setFloat64(0, Number(value), true);
        return bytes;
    }
    return integerBytes(BigInt(value), target === 'Wasm' ? Math.max(size, 4) : size);
}

function floatLiteral(value, target, family) {
    if (value === 'NaN' || value.endsWith('Infinity')) {
        const sign = value.startsWith('-') ? '-' : '';
        const nan = value === 'NaN';
        if (target === 'Wasm') return sign + (nan ? 'nan' : 'inf');
        if (target === 'C') return nan ? 'NAN' : sign + 'INFINITY';
        if (target === 'C++') {
            const type = family === 'F32' ? 'float' : 'double';
            return sign + 'std::numeric_limits<' + type + '>::' + (nan ? 'quiet_NaN()' : 'infinity()');
        }
        if (target === 'Python') return 'float("' + sign + (nan ? 'nan' : 'inf') + '")';
        return value;
    }
    const decimal = /[.e]/i.test(value) ? value : value + '.0';
    return decimal + ((target === 'C' || target === 'C++') && family === 'F32' ? 'f' : '');
}

const hexByte = byte => byte.toString(16).padStart(2, '0');
function cppOrC(family, value, bytes, cpp) {
    const target = cpp ? 'C++' : 'C';
    if (family === 'Boolean') return cpp ? 'bool value = ' + value + ';' : '_Bool value = ' + (value === 'true' ? 1 : 0) + ';';
    if (family === 'F32' || family === 'F64') return (family === 'F32' ? 'float' : 'double') + ' value = ' + floatLiteral(value, target, family) + ';';
    if (family === 'V128') {
        const lanes = Array.from(bytes, byte => byte < 128 ? byte : byte - 256);
        return '__m128i value = _mm_setr_epi8(' + lanes.join(', ') + ');';
    }
    if (family === 'Bytes') {
        if (!bytes.length) return cpp ? 'std::array<std::byte, 0> value{};' : 'const unsigned char value[1] = {0};\nconst size_t value_size = 0;';
        const items = Array.from(bytes, byte => cpp ? 'std::byte{0x' + hexByte(byte) + '}' : '0x' + hexByte(byte));
        return 'const ' + (cpp ? 'std::byte' : 'unsigned char') + ' value[] = {' + items.join(', ') + '};';
    }
    if (family === 'Pointer') {
        if (value[0] === '&') return 'extern unsigned char cw_ref_' + value.slice(1) + ';\nvoid *value = &cw_ref_' + value.slice(1) + ';';
        if (value === '@0x0') return 'void *value = ' + (cpp ? 'nullptr;' : 'NULL;');
        const address = 'UINT64_C(' + value.slice(1) + ')';
        return cpp ? 'void *value = reinterpret_cast<void *>(static_cast<std::uintptr_t>(' + address + '));'
            : 'void *value = (void *)(uintptr_t)' + address + ';';
    }
    const unsigned = family[0] === 'U', width = family.slice(1);
    const name = (cpp ? 'std::' : '') + (unsigned ? 'uint' : 'int') + width + '_t';
    let token = value;
    if (width === '64' || (unsigned && width === '32')) {
        if (value === '-9223372036854775808') token = 'INT64_MIN';
        else token = (value[0] === '-' ? '-' : '') + (unsigned ? 'UINT' : 'INT') + width + '_C(' + value.replace(/^-/, '') + ')';
    }
    return name + ' value = ' + token + ';';
}

function pythonOrTs(family, value, bytes, python) {
    if (family === 'V128' || family === 'Bytes') {
        return python ? 'value = bytes.fromhex("' + Array.from(bytes, hexByte).join(' ') + '")'
            : 'const value = new Uint8Array(' + value + ');';
    }
    if (family === 'Pointer') {
        if (value[0] === '&') return python ? 'value = host_handles["' + value.slice(1) + '"]' : 'const value: bigint = hostAddresses["' + value.slice(1) + '"];';
        return python ? 'value = ctypes.c_void_p(' + value.slice(1) + ')' : 'const value: bigint = ' + value.slice(1) + 'n;';
    }
    let token = value;
    if (family === 'Boolean' && python) token = value === 'true' ? 'True' : 'False';
    if (family === 'F32' || family === 'F64') token = floatLiteral(value, python ? 'Python' : 'TypeScript', family);
    if (python) return 'value = ' + token;
    const big = family === 'S64' || family === 'U64';
    const type = big ? 'bigint' : family === 'Boolean' ? 'boolean' : 'number';
    return 'const value: ' + type + ' = ' + token + (big ? 'n;' : ';');
}

function wasm(family, value, bytes) {
    if (family === 'V128') return '(v128.const i8x16 ' + bytes.join(' ') + ')';
    if (family === 'Bytes') return '(data (i32.const 0) "' + Array.from(bytes, byte => '\\' + hexByte(byte)).join('') + '")';
    if (family === 'Pointer') {
        if (value[0] === '&') return '(import "handles" "' + value.slice(1) + '" (global $address i32))\n(global $value i32 (global.get $address))';
        return '(i' + (bytes.length * 8) + '.const ' + value.slice(1) + ')';
    }
    if (family === 'F32' || family === 'F64') return '(' + family.toLowerCase() + '.const ' + floatLiteral(value, 'Wasm', family) + ')';
    const constant = family === 'Boolean' ? (value === 'true' ? '1' : '0') : value;
    return '(i' + (bytes.length * 8) + '.const ' + constant + ')';
}

function assembly(family, value, bytes) {
    if (family === 'Pointer') {
        if (value[0] === '&') return 'extern cw_ref_' + value.slice(1) + '\nvalue: dq cw_ref_' + value.slice(1);
        return 'value: dq ' + value.slice(1);
    }
    if (family === 'V128' || family === 'Bytes') {
        const list = Array.from(bytes, byte => '0x' + hexByte(byte)).join(', ');
        if (family === 'V128') return 'section .rodata\nalign 16\ncw_lanes: db ' + list + '\nsection .text\nmovdqu xmm0, [rel cw_lanes]';
        return bytes.length ? 'value: db ' + list : 'value: times 0 db 0';
    }
    const directive = { 1: 'db', 2: 'dw', 4: 'dd', 8: 'dq' }[bytes.length];
    return 'value: ' + directive + ' 0x' + Array.from(bytes, hexByte).reverse().join('');
}

function mappingNote(family, target, bytes) {
    if (family === 'Pointer') {
        if (target === 'Container') return bytes ? 'Container pass-through of unsigned 64-bit address bits. Resolving an address requires the originating host ABI.'
            : 'Container pass-through of an opaque host symbol. It has no address bytes until the host resolves it.';
        if (!bytes && target === 'Wasm') return 'Opaque host symbol supplied by an imported memory32 address global. The host must resolve its address.';
        if (!bytes) return 'Opaque symbol. The host must supply an address or FFI handle; the browser assigns no address.';
        if (target === 'Wasm') return bytes.length === 4 ? 'Unsigned memory32 address. An actual memory access requires a valid offset.'
            : 'Unsigned memory64 address. Requires a memory64 ABI and a valid offset before access.';
        return 'Unsigned 64-bit address bits. Pointer use requires a matching host ABI, address space and valid lifetime.';
    }
    if (target === 'Container') return 'Container pass-through preserves the source family and its little-endian payload.';
    if (target === 'Wasm') {
        if (family === 'Bytes') return 'Byte payload in a memory32 data segment at example offset zero. Supply a sufficiently large memory.';
        if (family === 'V128') return 'SIMD i8x16 lanes in source byte order.';
        if (!family.startsWith('F')) return 'Signless Wasm integer. Source signedness determines extension and the operations applied.';
    }
    if (family === 'V128' && (target === 'C' || target === 'C++')) return 'Example uses SSE2 intrinsics from <emmintrin.h>. SIMD types depend on the compiler and target.';
    if (target === 'C' || target === 'C++') return 'Interchange bytes are little-endian. Exact-width typedefs and IEEE floating-point storage depend on the implementation.';
    if (target === 'x86-64' && family === 'Boolean') return 'One-byte 0/1 convention. Assembly storage carries no persistent Boolean type.';
    return 'Little-endian interchange payload in the source family width.';
}

/** Render a target representation and its interchange payload without executing generated source or resolving handles. */
export function renderData(data, target) {
    if (!data || !DATA_FAMILIES.includes(data.family)) throw new Error('Expected a typed Crosswalk value.');
    const { family, value } = produceData(data.value, data.family);
    const cell = crosswalkCell(family, target);
    const bytes = marshal(family, value, target);
    let text;
    switch (target) {
        case 'C': case 'C++': text = cppOrC(family, value, bytes, target === 'C++'); break;
        case 'Python': case 'TypeScript': text = pythonOrTs(family, value, bytes, target === 'Python'); break;
        case 'Wasm': text = wasm(family, value, bytes); break;
        case 'x86-64': text = assembly(family, value, bytes); break;
        case 'Container': text = value; break;
    }
    return { family, target, ...cell, text, bytes, note: mappingNote(family, target, bytes) };
}
