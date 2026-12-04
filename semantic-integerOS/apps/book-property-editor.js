// Matrix templates carry the same property descriptors used by their native settings forms.
// Keep drafts separate so an invalid edit can be corrected without changing any block.
function valueType(descriptor, value) {
    const declared = descriptor?.type;
    if (declared && declared !== 'any') return declared;
    if (Array.isArray(value)) return 'array';
    return value === null || value === undefined ? 'any' : typeof value;
}

const toSource = value => typeof value === 'string' ? value : JSON.stringify(value, null, 2) ?? '';
const caption = key => key.replaceAll('_', ' ').replace(/^./, first => first.toUpperCase());

function parseValue(type, source) {
    if (type === 'string' || type === 'str') return source;
    if (['integer', 'int', 'float', 'number'].includes(type)) {
        if (!source.trim() || !Number.isFinite(Number(source))) throw new Error('Enter a finite number.');
        return Number(source);
    }
    try { return JSON.parse(source); }
    catch { throw new Error('Enter valid JSON for this property.'); }
}

export function createPropertyEditor({ doc = document, getBlock, getTemplate, apply, onEvent }) {
    const rows = new Map();
    let selected = '', owner = '', draft, message = '', failed = false;

    function options(control, pairs) {
        control.replaceChildren(...pairs.map(([value, label]) => {
            const option = doc.createElement('option');
            option.value = value;
            option.textContent = label;
            return option;
        }));
    }

    function state() {
        const block = getBlock();
        const schema = block && getTemplate()?.properties_schema || {};
        const props = block?.properties || {};
        const keys = [...new Set([...Object.keys(schema), ...Object.keys(props)])];
        if (owner !== block?.widget_id || !keys.includes(selected)) {
            owner = block?.widget_id;
            selected = keys[0] || '';
            draft = undefined;
            message = '';
        }
        const descriptor = Object.hasOwn(schema, selected) ? schema[selected] : undefined;
        const value = Object.hasOwn(props, selected) ? props[selected] : descriptor?.default;
        const type = valueType(descriptor, value);
        return {block, keys, descriptor, type, source: draft ?? toSource(value)};
    }

    function event(row, value, error) {
        return onEvent?.({widgetId: row.widget.id, event: 'change', value, error: error?.message});
    }

    function buildValueControl(row, {descriptor, type, source}) {
        const choices = descriptor?.choices ?? (type === 'boolean' || type === 'bool' ? [true, false] : null);
        const color = /^(background|.*fill|.*colou?r)$/.test(selected) && /^#[\da-f]{6}$/i.test(source);
        const numeric = ['number', 'float', 'integer', 'int'].includes(type);
        const control = doc.createElement(choices ? 'select' : color || numeric ? 'input' : 'textarea');
        if (choices) options(control, choices.map(v => [toSource(v), String(v)]));
        else if (color) control.type = 'color';
        else if (numeric) {
            control.type = 'number';
            control.step = ['integer', 'int'].includes(type) ? '1' : 'any';
            for (const bound of ['min','max']) if (Number.isFinite(descriptor?.[bound])) control[bound] = descriptor[bound];
        } else control.rows = ['array', 'object'].includes(type) ? 5 : 2;
        control.setAttribute('aria-label', row.widget.label);
        row.change = value => {
            draft = value;
            message = '';
            refresh();
            return event(row, draft);
        };
        control.addEventListener(choices ? 'change' : 'input', () => row.change(control.value));
        row.control?.remove();
        row.control = control;
        row.label.append(control);
    }

    function refresh() {
        const current = state();
        for (const row of rows.values()) {
            if (row.role === 'property') {
                const signature = JSON.stringify(current.keys);
                if (row.signature !== signature) {
                    options(row.control, current.keys.map(key => [key, caption(key)]));
                    row.signature = signature;
                }
                row.control.value = selected;
            } else if (row.role === 'property-value') {
                const signature = JSON.stringify([owner, selected, current.type, current.descriptor?.choices]);
                if (row.signature !== signature) {
                    buildValueControl(row, current);
                    row.signature = signature;
                }
                if (row.control.value !== current.source) row.control.value = current.source;
            }
            row.control.disabled = !selected || (row.role !== 'property' && Boolean(current.block?.locked));
            row.note.textContent = row.role === 'property-value' ? current.descriptor?.description || '' :
                row.role === 'apply-property' ? message : '';
            row.note.classList.toggle('book-error', row.role === 'apply-property' && failed);
        }
    }

    function render(widget) {
        const role = widget.template.bookRole;
        const wrapper = doc.createElement('div');
        wrapper.className = 'book-field';
        wrapper.dataset.bookSection = 'object';
        const label = doc.createElement('label');
        label.className = 'book-caption';
        label.textContent = widget.label;
        const note = doc.createElement('small');
        note.className = role === 'apply-property' ? 'book-result' : 'book-hint';
        if (role === 'apply-property') note.setAttribute('role', 'status');
        wrapper.append(label, note);
        const row = {widget, role, label, note};
        rows.set(widget.id, row);
        if (role !== 'property-value') {
            const control = doc.createElement('select');
            control.setAttribute('aria-label', widget.label);
            label.append(control);
            row.control = control;
            if (role === 'apply-property') options(control, [
                ['', 'Choose a scope…'], ['block', 'This block'], ['same', 'Matching blocks on this page']
            ]);
            row.change = choice => {
                let failure;
                try {
                    if (role === 'property') selected = choice;
                    else if (choice) {
                        const current = state();
                        apply({properties: {[selected]: parseValue(current.type, current.source)}}, choice);
                        control.value = '';
                    }
                    draft = undefined;
                    message = role === 'apply-property' && choice ? caption(selected) + ' applied.' : '';
                } catch (error) {
                    failure = error;
                    message = error.message;
                    control.value = '';
                }
                failed = Boolean(failure);
                refresh();
                return event(row, choice, failure);
            };
            control.addEventListener('change', () => row.change(control.value));
        }
        refresh();
        return wrapper;
    }

    return {
        render, refresh,
        invokeWidget(widget, value) {
            const row = rows.get(widget.id);
            if (row.control.disabled) throw new Error(widget.label + ' is disabled.');
            if (row.control.options && !Array.from(row.control.options).some(option => option.value === value)) {
                throw new Error('Choose an available value for ' + widget.label + '.');
            }
            return row.change(value);
        },
        readValue(widget) {
            const current = state();
            return widget.template.bookRole === 'property' ? selected :
                widget.template.bookRole === 'property-value' ? current.source : '';
        },
        resetPage() { rows.clear(); draft = undefined; message = ''; }
    };
}
