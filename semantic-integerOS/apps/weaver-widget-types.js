import { DATA_EXAMPLES, DATA_FAMILIES, DATA_TARGETS, produceData } from './weaver-data.js';
import { BOOK_CONTROLS } from './book-controls.js';
import { BOOK_BLOCK_CONTROLS } from './book-palette.js';
import { TERMINAL_CONTROLS } from './terminal-shell-controls.js';

export const WIDGET_TYPES = Object.freeze({
    heading: { title: 'Heading', event: null },
    input: { title: 'Text input', event: 'change' },
    dropdown: { title: 'Dropdown', event: 'change' },
    search: { title: 'Search', event: 'change' },
    button: { title: 'Button', event: 'click' },
    output: { title: 'Output', event: null }
});

export const WEAVER_LIMITS = Object.freeze({ pages: 16, widgets: 100, steps: 32, value: 8192, parameters: 16 });
export const ACTION_TYPES = Object.freeze({
    set: { title: 'Set value', fields: ['op', 'target', 'value'] },
    copy: { title: 'Copy value', fields: ['op', 'source', 'target'] },
    encode: { title: 'Encode text to integer', fields: ['op', 'source', 'target'] },
    decode: { title: 'Decode integer to text', fields: ['op', 'source', 'target'] },
    add: { title: 'Add number', fields: ['op', 'target', 'value'] },
    go: { title: 'Open page', fields: ['op', 'page'] }
});
const has = (record, key) => Object.hasOwn(record, key);
export const editableValue = type => ['input', 'output', 'dropdown', 'search'].includes(type);
export const hasChoices = type => type === 'dropdown' || type === 'search';
const bookBases = new Map([...BOOK_CONTROLS, ...BOOK_BLOCK_CONTROLS].map(({ role, base }) => [role, base]));
const terminalBases = new Map(TERMINAL_CONTROLS.map(({ role, base }) => [role, base]));
const dataKind = kind => kind === 'auto' || DATA_FAMILIES.includes(kind);
const numericKind = kind => /^(?:[SU](?:8|16|32|64)|F(?:32|64))$/.test(kind);

export function record(value, where, fields) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error(where + ' must be an object.');
    }
    for (const key of Object.keys(value)) {
        if (!fields.includes(key)) throw new Error(where + ' has an unknown field "' + key + '".');
    }
}

export function text(value, where, max, required = false) {
    if (typeof value !== 'string') throw new Error(where + ' must be text.');
    if (required && !value.trim()) throw new Error(where + ' cannot be blank.');
    if (value.length > max) throw new Error(where + ' exceeds ' + max + ' characters.');
    return value;
}

export function id(value, where) {
    if (typeof value !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(value)) {
        throw new Error(where + ' must start with a lowercase letter and use up to 48 lowercase letters, digits or hyphens.');
    }
    return value;
}

export function list(value, where, max) {
    if (!Array.isArray(value) || value.length > max) {
        throw new Error(where + ' must be a list of at most ' + max + ' items.');
    }
    return value;
}

export function integer(value, where) {
    if (!/^[+-]?\d+$/.test(value)) throw new Error(where + ' must be a decimal integer.');
    return value;
}

export function createWidget(type, widgetId) {
    if (typeof type !== 'string' || !has(WIDGET_TYPES, type)) {
        throw new Error('Unknown widget type. Choose ' + Object.keys(WIDGET_TYPES).join(', ') + '.');
    }
    return { id: id(widgetId, 'Widget ID'), type, label: WIDGET_TYPES[type].title, value: '', program: [] };
}

export function validateChoices(choices, base) {
    if (!hasChoices(base)) throw new Error('Only dropdown and search widgets take choices.');
    const items = list(choices, 'Choices', 256).map(item => text(item, 'Choice', 512, true));
    if (new Set(items).size !== items.length) throw new Error('Each choice must be unique.');
    return items;
}

export function validateChoiceValue(widget, value) {
    if (widget.type === 'dropdown' && !widget.template?.bookRole && !widget.template?.terminalRole && value !== '' && !widget.choices?.includes(value)) {
        throw new Error(widget.id + ' needs a value from its choices.');
    }
}

export function validateDataType(spec, base) {
    if (!editableValue(base)) throw new Error('Only input and output widgets can have a data type.');
    record(spec, 'Data type', ['family', 'target']);
    const family = spec.family === undefined ? 'auto' : spec.family;
    const target = spec.target === undefined ? 'Container' : spec.target;
    if (family !== 'auto' && !DATA_FAMILIES.includes(family)) throw new Error('Unknown data family "' + family + '".');
    if (!DATA_TARGETS.includes(target)) throw new Error('Unknown data target "' + target + '".');
    return { family, target };
}

export function readWidgetData(spec, source, where) {
    try { return Object.freeze(produceData(source, spec.family)); }
    catch (error) { throw new Error(where + ': ' + error.message); }
}

export function addOperand(value, family, where) {
    text(value, where, WEAVER_LIMITS.value);
    if (family && (family === 'auto' || /^[SU](8|16|32|64)$/.test(family))) {
        const hex = /^([+-]?)(0x[\da-f]+)$/i.exec(value);
        if (hex) {
            const decimal = ((hex[1] === '-' ? -1n : 1n) * BigInt(hex[2])).toString();
            return text(decimal, where, WEAVER_LIMITS.value);
        }
    }
    if (family === 'F32' || family === 'F64' || family === 'auto') {
        if (family === 'auto' && /^[+-]?\d+$/.test(value)) return value;
        readWidgetData({ family: family === 'auto' ? 'F64' : family }, value, where);
    } else {
        if (family && !/^[SU](8|16|32|64)$/.test(family)) {
            throw new Error(where + ' requires a numeric destination, received ' + family + '.');
        }
        integer(value, where);
    }
    return value;
}

/** Check the common action vocabulary before interpreting fields as app references or template expressions. */
export function mapProgram(program, owner, resolveField) {
    return Array.from(list(program, owner + ' program', WEAVER_LIMITS.steps), (step, index) => {
        const where = owner + ' step ' + (index + 1);
        if (typeof step?.op !== 'string' || !has(ACTION_TYPES, step.op)) {
            throw new Error(where + ' needs one of these operations: ' + Object.keys(ACTION_TYPES).join(', ') + '.');
        }
        const fields = ACTION_TYPES[step.op].fields;
        record(step, where, fields);
        const result = { op: step.op };
        for (const field of fields.slice(1)) {
            result[field] = resolveField(field, step[field], step.op, where + ' ' + field, step);
        }
        return result;
    });
}

function parameterValue(kind, value, where) {
    if (kind === 'widget' || kind === 'page') return id(value, where);
    const literal = text(value, where, WEAVER_LIMITS.value);
    if (dataKind(kind)) readWidgetData({ family: kind }, literal, where);
    return kind === 'integer' ? integer(literal, where) : literal;
}

// Substitution is one pass. Inserted text is literal even when it contains template markers.
function interpolate(source, where, max, resolve) {
    text(source, where, max);
    let result = '', offset = 0;
    for (const token of source.matchAll(/\{\{([^{}]*)\}\}|\{\{|\}\}/g)) {
        const name = token[1];
        if (!name) throw new Error(where + ' has an incomplete {{parameter}}.');
        result += source.slice(offset, token.index) + resolve(name, where);
        if (result.length > max) throw new Error(where + ' exceeds ' + max + ' characters.');
        offset = token.index + token[0].length;
    }
    return text(result + source.slice(offset), where, max);
}

function wholeParameter(value) {
    return typeof value === 'string' ? /^\{\{([a-z][a-z0-9-]{0,47})\}\}$/.exec(value)?.[1] : undefined;
}

/** Validate the reusable type independently of any application or desktop registry. */
export function validateWidgetType(raw) {
    record(raw, 'Widget type', ['version', 'id', 'title', 'base', 'label', 'value', 'parameters', 'program', 'dataType', 'choices', 'bookRole', 'terminalRole']);
    if (raw.version !== 1) throw new Error('Expected widget type version 1.');
    const typeId = id(raw.id, 'Widget type ID');
    if (has(WIDGET_TYPES, typeId)) throw new Error('A built-in widget type uses the ID "' + typeId + '".');
    if (typeof raw.base !== 'string' || !has(WIDGET_TYPES, raw.base)) throw new Error('Choose a built-in base widget type.');
    const type = {
        version: 1, id: typeId, title: text(raw.title, 'Widget type title', 100, true), base: raw.base,
        label: text(raw.label, 'Widget label template', 100, true),
        value: text(raw.value === undefined ? '' : raw.value, 'Widget value template', WEAVER_LIMITS.value),
        parameters: [], program: []
    };
    if (raw.bookRole !== undefined) {
        const legacyLayout = raw.bookRole === 'layout' && type.base === 'output';
        if (!legacyLayout && bookBases.get(raw.bookRole) !== type.base) {
            throw new Error('Unknown Book Weaver role or incompatible base for "' + raw.bookRole + '".');
        }
        if ((raw.choices !== undefined && raw.bookRole !== 'insert') || raw.dataType !== undefined || type.value) {
            throw new Error('Book widget values and choices come from the manuscript.');
        }
        type.bookRole = raw.bookRole;
    }
    if (raw.terminalRole !== undefined) {
        if (raw.bookRole !== undefined || terminalBases.get(raw.terminalRole) !== type.base) {
            throw new Error('Invalid Terminal Shell role or base for "' + raw.terminalRole + '".');
        }
        if (raw.choices !== undefined || raw.dataType !== undefined || type.value) {
            throw new Error('Terminal widget values and choices come from the shell session.');
        }
        type.terminalRole = raw.terminalRole;
    }
    if (raw.choices !== undefined) type.choices = validateChoices(raw.choices, type.base);
    if (raw.dataType !== undefined) type.dataType = validateDataType(raw.dataType, type.base);
    if (type.base === 'button' && type.value) throw new Error('A button type must have an empty initial value.');
    const kinds = new Map();
    const params = raw.parameters === undefined ? [] : raw.parameters;
    for (const param of list(params, 'Parameters', WEAVER_LIMITS.parameters)) {
        record(param, 'Parameter', ['name', 'kind', 'default']);
        const name = id(param.name, 'Parameter name');
        if (name === 'self' || kinds.has(name)) throw new Error('Duplicate or reserved parameter name "' + name + '".');
        if (!['text', 'integer', 'widget', 'page'].includes(param.kind) && !dataKind(param.kind)) {
            throw new Error('Unknown kind for parameter "' + name + '".');
        }
        const item = { name, kind: param.kind };
        if (has(param, 'default')) item.default = parameterValue(item.kind, param.default, name + ' default');
        type.parameters.push(item);
        kinds.set(name, item.kind);
    }
    function checkName(name, where) {
        if (name !== 'self' && !kinds.has(name)) throw new Error(where + ' uses unknown parameter "' + name + '".');
        return '{{' + name + '}}';
    }
    interpolate(type.label, 'Widget label template', 100, checkName);
    for (const choice of type.choices || []) interpolate(choice, 'Choice', 512, checkName);
    function checkValueTemplate(source, where, spec) {
        let complete = Boolean(spec);
        const sample = interpolate(source, where, WEAVER_LIMITS.value, name => {
            const token = checkName(name, where);
            if (!spec) return token;
            const param = type.parameters.find(item => item.name === name);
            if (param?.default !== undefined) return param.default;
            complete = false;
            return token;
        });
        if (complete) readWidgetData(spec, sample, where);
        return source;
    }
    checkValueTemplate(type.value, 'Widget value template', type.dataType);
    type.program = mapProgram(raw.program === undefined ? [] : raw.program, type.id, (field, value, op, where, step) => {
        const ownDestination = step.target === '{{self}}';
        if (field === 'value' && op === 'set') return checkValueTemplate(value, where, ownDestination ? type.dataType : undefined);
        if (field === 'value' && ownDestination && type.dataType && type.dataType.family !== 'auto' && !numericKind(type.dataType.family)) {
            throw new Error(where + ' requires a numeric destination.');
        }
        const name = wholeParameter(value);
        if (name === undefined) {
            if (field === 'value') {
                const family = ownDestination ? type.dataType?.family : 'auto';
                return addOperand(value, family, where);
            }
            return id(value, where);
        }
        const kind = field === 'page' ? 'page' : field === 'value' ? 'integer' : 'widget';
        if (name === 'self') {
            if (kind !== 'widget' || !editableValue(type.base)) throw new Error(where + ' cannot reference {{self}} on this base.');
        } else if (kinds.get(name) !== kind && !(kind === 'integer' && (kinds.get(name) === 'auto' || numericKind(kinds.get(name))))) {
            throw new Error(where + ' requires a ' + kind + ' parameter, received "{{' + name + '}}".');
        }
        if (kind === 'integer' && kinds.get(name) === 'auto') {
            const param = type.parameters.find(item => item.name === name);
            if (param.default !== undefined && !numericKind(readWidgetData({ family: 'auto' }, param.default, where).family)) {
                throw new Error(where + ' needs a numeric default for "' + name + '".');
            }
        }
        return value;
    });
    if (type.program.length && !WIDGET_TYPES[type.base].event) throw new Error('This widget type does not accept event programs.');
    return type;
}

function resolveBindings(type, provided, preview = false) {
    record(provided, 'Bindings', type.parameters.map(param => param.name));
    const entries = type.parameters.map(param => {
        let value = has(provided, param.name) ? provided[param.name] : param.default;
        if (value === undefined && preview) {
            if (dataKind(param.kind)) value = DATA_EXAMPLES[param.kind] ?? DATA_EXAMPLES.U8;
            else value = param.kind === 'text' ? 'Example' : param.kind === 'integer' ? '1' : param.name;
        }
        if (value === undefined) throw new Error('Supply a value for parameter "' + param.name + '".');
        return [param.name, parameterValue(param.kind, value, 'Binding ' + param.name)];
    });
    return Object.fromEntries(entries);
}

function materialize(type, widgetId, bindings) {
    const widget = createWidget(type.base, widgetId);
    const resolve = name => name === 'self' ? widget.id : bindings[name];
    widget.label = text(interpolate(type.label, 'Widget label', 100, resolve), 'Widget label', 100, true);
    widget.value = interpolate(type.value, 'Initial value', WEAVER_LIMITS.value, resolve);
    if (type.choices) widget.choices = validateChoices(type.choices.map(item => interpolate(item, 'Choice', 512, resolve)), type.base);
    validateChoiceValue(widget, widget.value);
    if (type.dataType) {
        widget.dataType = { ...type.dataType };
        readWidgetData(widget.dataType, widget.value, widget.id + ' initial value');
    }
    widget.program = mapProgram(type.program, widgetId, (field, value, op, where) => {
        if (field === 'value' && op === 'set') return interpolate(value, where, WEAVER_LIMITS.value, resolve);
        const name = wholeParameter(value);
        if (field === 'value' && op === 'add' && name !== undefined) {
            const kind = type.parameters.find(param => param.name === name)?.kind;
            if (dataKind(kind)) {
                const addend = readWidgetData({ family: kind }, bindings[name], where);
                if (!numericKind(addend.family)) throw new Error(where + ' needs a numeric binding.');
                return addend.value;
            }
        }
        return name === undefined ? value : resolve(name);
    });
    for (const step of widget.program) {
        if (step.target !== widget.id) continue;
        if (step.op === 'add') addOperand(step.value, widget.dataType?.family, widget.id + ' add');
        if (step.op === 'set' && widget.dataType) readWidgetData(widget.dataType, step.value, widget.id + ' set');
    }
    widget.template = type;
    widget.bindings = bindings;
    return widget;
}

/** A fully materialized widget remains editable and runs with no lookup of its source type. */
export function instantiateWidgetType(input, widgetId, provided = {}) {
    const type = validateWidgetType(input);
    return materialize(type, widgetId, resolveBindings(type, provided));
}

export function createTypeExample() {
    return {
        version: 1, id: 'counter-up', title: 'Counter up', base: 'button', label: 'Add {{step}}', value: '',
        parameters: [
            { name: 'total', kind: 'widget', default: 'total' },
            { name: 'step', kind: 'integer', default: '1' }
        ],
        program: [{ op: 'add', target: '{{total}}', value: '{{step}}' }]
    };
}

/** Provide editable reference values and destination pages for an isolated run in the type studio. */
export function createTypePreview(input, provided = {}) {
    const type = validateWidgetType(input);
    const bindings = resolveBindings(type, provided, true);
    const references = new Set(), destinations = new Set();
    for (const step of type.program) {
        for (const field of ['source', 'target', 'page']) {
            if (step[field] === undefined) continue;
            const name = wholeParameter(step[field]);
            if (name === 'self') continue;
            const ref = name === undefined ? step[field] : bindings[name];
            (field === 'page' ? destinations : references).add(ref);
        }
    }
    let widgetId = 'preview-widget', sequence = 0;
    while (references.has(widgetId)) widgetId = 'preview-widget-' + ++sequence;
    const fixtures = [...references].map(ref => ({
        ...createWidget('input', ref), label: 'Value · ' + ref, value: '0'
    }));
    const instance = materialize(type, widgetId, bindings);
    // External targets in a preview have no host application to declare their numeric family.
    for (const fixture of fixtures) {
        if (instance.program.some(step => step.op === 'add' && step.target === fixture.id && !/^[+-]?\d+$/.test(step.value))) {
            fixture.dataType = { family: 'F64', target: 'Container' };
        }
    }
    fixtures.push(instance);
    if (destinations.size > WEAVER_LIMITS.pages) throw new Error('Event program refers to more pages than an application can contain.');
    const first = destinations.size === WEAVER_LIMITS.pages ? destinations.values().next().value : 'preview';
    destinations.delete(first);
    return {
        version: 1, id: 'widget-preview', title: type.title, description: '',
        pages: [{ id: first, title: 'Preview', widgets: fixtures },
            ...[...destinations].map(pageId => ({ id: pageId, title: pageId, widgets: [] }))]
    };
}


