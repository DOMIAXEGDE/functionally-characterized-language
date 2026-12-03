// Insertion order is part of the integer format. These inclusive BMP ranges
// follow the Charset App in operator-map.js, including Arabic before Hebrew.
const ranges = [
    [0x0020, 0x007f], [0x0080, 0x00ff], [0x0100, 0x017f], [0x0180, 0x024f],
    [0x0370, 0x03ff], [0x0400, 0x04ff], [0x0600, 0x06ff], [0x0590, 0x05ff],
    [0x0900, 0x097f], [0x2200, 0x22ff], [0x2a00, 0x2aff], [0x2300, 0x23ff],
    [0x2190, 0x21ff], [0x4e00, 0x9fff], [0xac00, 0xd7af], [0x3040, 0x309f],
    [0x30a0, 0x30ff], [0x3100, 0x312f], [0x20a0, 0x20cf], [0x2000, 0x206f],
];
const digits = new Map();
for (const [first, last] of ranges) {
    for (let code = first; code <= last; code++) {
        const character = String.fromCharCode(code);
        if (!digits.has(character)) digits.set(character, digits.size);
    }
}
digits.set('\n', digits.size);
digits.set('\t', digits.size);

/** Ordered, immutable character table. Each digit is one UTF-16 code unit. */
export const CHARSET = Array.from(digits.keys()).join('');
export const RADIX = digits.size;
const base = BigInt(RADIX);

function unsignedInteger(input, name) {
    if (typeof input === 'bigint' && input >= 0n) return input;
    if (typeof input === 'number' && Number.isSafeInteger(input) && input >= 0) {
        return BigInt(input);
    }
    if (typeof input === 'string' && /^\d+$/.test(input.trim())) {
        return BigInt(input.trim());
    }
    throw new RangeError(`${name} must be a nonnegative decimal integer.`);
}

/** Encode a nonempty string into the Charset App's decimal BigInt format. */
export function encodeString(text) {
    if (typeof text !== 'string' || text.length === 0) {
        throw new TypeError('Enter a nonempty string to encode.');
    }
    let id = 0n;
    for (const character of text) {
        const digit = digits.get(character);
        if (digit === undefined) {
            const code = character.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
            throw new RangeError(`Character U+${code} is outside the Charset App alphabet.`);
        }
        id = id * base + BigInt(digit);
    }
    return id.toString();
}

function shortestString(value) {
    const characters = [];
    while (value > 0n) {
        characters.push(CHARSET[Number(value % base)]);
        value /= base;
    }
    return characters.reverse().join('');
}

/** Decode a decimal ID. Leading spaces are zero digits and ID zero decodes to ''. */
export function decodeId(decimal) {
    return shortestString(unsignedInteger(decimal, 'ID'));
}

/** Match the input event's UTF-16 character count and whitespace-delimited word count. */
export function countText(text) {
    const trimmed = text.trim();
    return { characters: text.length, words: trimmed ? trimmed.split(/\s+/).length : 0 };
}

/** Split the canonical decimal ID into seven-digit chunks from the left. */
export function colorGrid(decimal) {
    const value = unsignedInteger(decimal, 'ID').toString();
    const indexes = [];
    for (let start = 0; start < value.length; start += 7) {
        indexes.push(Number(value.slice(start, start + 7)));
    }
    const valid = Number.isInteger(Math.sqrt(indexes.length))
        && indexes.every(index => index >= 1 && index <= 16 ** 6);
    return { indexes, valid };
}

/** Return the first 100 optimal variables in source order, with decimal IDs. */
export function optimalVariables(decimal) {
    const step = unsignedInteger(decimal, 'User number');
    if (step === 0n) throw new RangeError('User number must be positive.');
    // The source compares x % extendedRadix < radix. Both radices are RADIX,
    // so every positive multiple qualifies.
    return Array.from({ length: 100 }, (_, index) => {
        const multiple = step * BigInt(index + 1);
        const string = shortestString(multiple);
        return { variable: multiple.toString(), string, length: string.length };
    });
}

const maximumRows = 1_000_000;
const maximumBytes = 32 * 1024 * 1024;
const maximumWidth = 1024;

/** Exact search space and bounded export size. Each BMP digit needs at most 3 UTF-8 bytes. */
export function combinationPlan(width) {
    const n = Number(unsignedInteger(width, 'Width'));
    if (n < 1 || n > maximumWidth) {
        throw new RangeError(`Width must be between 1 and ${maximumWidth}.`);
    }
    const total = base ** BigInt(n);
    const limit = Math.min(maximumRows, Math.floor(maximumBytes / (3 * n + 1)));
    const truncated = total > BigInt(limit);
    return { width: n, total: total.toString(), count: truncated ? limit : Number(total), truncated };
}

// Row numbers stay below maximumRows, so this bounded loop uses exact Numbers.
function fixedWidthRow(index, width) {
    let row = '';
    while (index > 0) {
        row = CHARSET[index % RADIX] + row;
        index = Math.floor(index / RADIX);
    }
    return row.padStart(width, CHARSET[0]) + '\n';
}

/**
 * Build the source's newline-terminated, fixed-width UTF-8 records.
 * Accepts an optional AbortSignal and onProgress({completed, total}) callback.
 * Yields between chunks in either the page or the module worker.
 */
export async function generateCombinations(width, { onProgress, signal } = {}) {
    const plan = combinationPlan(width);
    const chunkRows = Math.max(1, Math.min(8192, Math.floor(131072 / (plan.width + 1))));
    const parts = [];
    const encoder = new TextEncoder();
    for (let start = 0; start < plan.count; start += chunkRows) {
        signal?.throwIfAborted();
        const end = Math.min(plan.count, start + chunkRows);
        const rows = [];
        for (let index = start; index < end; index++) {
            rows.push(fixedWidthRow(index, plan.width));
        }
        parts.push(encoder.encode(rows.join('')));
        onProgress?.({ completed: end, total: plan.count });
        if (end < plan.count) await new Promise(resolve => setTimeout(resolve, 0));
    }
    signal?.throwIfAborted();
    return { blob: new Blob(parts, { type: 'text/plain;charset=utf-8' }), plan };
}
