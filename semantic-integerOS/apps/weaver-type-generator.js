import { createTypeExample, validateWidgetType, WEAVER_LIMITS } from './weaver-runtime.js';

export const MAX_GENERATOR_SOURCE = 512 * 1024;
const maxRows = 196; // Two production modes for the 14 families across seven targets.

export function generatorExample() {
    const counter = createTypeExample();
    return {
        forEach: [{ direction: 'up', step: '1' }, { direction: 'down', step: '-1' }],
        emit: {
            ...counter, id: 'counter-${direction}', title: 'Counter ${direction}',
            parameters: counter.parameters.map(param => param.name === 'step' ? { ...param, default: '${step}' } : param)
        }
    };
}

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const variableName = /^[a-z][a-z0-9-]{0,47}$/;

function expand(value, row, budget, depth = 0) {
    if (depth > 12) throw new Error('The type template is nested too deeply.');
    if (Array.isArray(value)) return value.map(item => expand(item, row, budget, depth + 1));
    if (isRecord(value)) {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, expand(item, row, budget, depth + 1)]));
    }
    if (typeof value !== 'string') return value;
    let length = value.length;
    if (length > WEAVER_LIMITS.value) throw new Error('A template string is too long.');
    const expanded = value.replace(/\$\$|\$\{([^}]*)\}|\$\{/g, (token, name) => {
        let replacement = '$';
        if (token !== '$$') {
            if (!name || !variableName.test(name)) throw new Error('Use ${name} for a generator variable.');
            if (!Object.hasOwn(row, name)) throw new Error('Missing generator variable "' + name + '".');
            replacement = row[name];
        }
        length += replacement.length - token.length;
        if (length > WEAVER_LIMITS.value) throw new Error('An expanded string exceeds the widget value limit.');
        return replacement;
    });
    budget.remaining -= expanded.length;
    if (budget.remaining < 0) throw new Error('The expanded type exceeds the generator size limit.');
    return expanded;
}

/** Compile every row before publishing results. A single type definition is also valid source. */
export function generateWidgetTypes(source) {
    if (typeof source !== 'string' || source.length > MAX_GENERATOR_SOURCE) {
        throw new Error('Generator source must be text of at most 524,288 characters.');
    }
    let spec;
    try { spec = JSON.parse(source); }
    catch (error) { throw new Error('Invalid JSON. ' + error.message); }
    if (!isRecord(spec)) throw new Error('Enter a widget type or a generator object.');
    if (!Object.hasOwn(spec, 'forEach') && !Object.hasOwn(spec, 'emit')) return [validateWidgetType(spec)];
    if (Object.keys(spec).some(key => key !== 'forEach' && key !== 'emit') || !isRecord(spec.emit)) {
        throw new Error('A generator needs forEach rows and an emit object.');
    }
    if (!Array.isArray(spec.forEach) || !spec.forEach.length || spec.forEach.length > maxRows) {
        throw new Error('Use between 1 and ' + maxRows + ' generator rows.');
    }
    const ids = new Set();
    let remaining = 32 * MAX_GENERATOR_SOURCE;
    return spec.forEach.map((row, index) => {
        try {
            if (!isRecord(row) || Object.entries(row).some(([name, value]) =>
                !variableName.test(name) || typeof value !== 'string' || value.length > WEAVER_LIMITS.value)) {
                throw new Error('Each variable needs a lowercase ID and a string value.');
            }
            const budget = { remaining: Math.min(MAX_GENERATOR_SOURCE, remaining) };
            const available = budget.remaining;
            const type = validateWidgetType(expand(spec.emit, row, budget));
            remaining -= available - budget.remaining;
            if (ids.has(type.id)) throw new Error('Duplicate generated type ID "' + type.id + '".');
            ids.add(type.id);
            return type;
        } catch (error) { throw new Error('Generator row ' + (index + 1) + '. ' + error.message); }
    });
}
