// Native app controls can change with the current document, dialog, or selected widget.
// Resolve the address against the same application window for both inspection and dispatch.
function controls(root) {
    const entries = new Map();
    for (const node of root.querySelectorAll('button,input:not([type="hidden"]),textarea,select,summary,a[href],[role="button"]')) {
        if (node.closest('[hidden], dialog:not([open])')) continue;
        const details = node.closest('details:not([open])');
        if (details && !node.closest('summary')) continue;
        const label = node.getAttribute('aria-label') || node.labels?.[0]?.textContent.trim().split('\n')[0] ||
            node.title || (node.matches('button,summary,a') && node.textContent.trim()) || node.name || node.tagName.toLowerCase();
        const attribute = [...node.attributes].find(item => item.name.startsWith('data-') && item.value);
        const base = node.id.replace(/^charset-\d+-/, '') || (attribute && attribute.name.slice(5) + '-' + attribute.value) ||
            String(label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'control';
        let id = base;
        for (let index = 2; entries.has(id); index++) id = base + '-' + index;
        entries.set(id, {node, label});
    }
    return entries;
}

export function listControls(root) {
    return Array.from(controls(root), ([id, {node, label}]) => {
        const info = {id, label, type: node.type || node.tagName.toLowerCase(), disabled: node.matches(':disabled,[aria-disabled="true"]') || !!node.closest('[inert]')};
        if (node.matches('select')) info.options = Array.from(node.options, option => ({value: option.value, label: option.label}));
        if (node.matches('input,textarea,select') && !node.matches('[type="password"],[type="file"]')) info.value = node.value;
        if (node.matches('[type="checkbox"],[type="radio"]')) info.checked = node.checked;
        return info;
    });
}

export function dispatchControl(root, {id, event, value, key, ctrlKey, shiftKey, altKey, metaKey, file}) {
    const node = controls(root).get(id)?.node;
    if (!node) throw new Error('Unknown control. List the controls on the current page.');
    if (node.matches(':disabled,[aria-disabled="true"]') || node.closest('[inert]')) throw new Error('This control is disabled.');
    const view = root.ownerDocument.defaultView;
    if (event === 'click') node.click();
    else if (event === 'keydown' && typeof key === 'string') {
        node.dispatchEvent(new view.KeyboardEvent(event, {key, ctrlKey, shiftKey, altKey, metaKey, bubbles: true, cancelable: true}));
    } else if ((event === 'change' || event === 'input') && node.matches('input,textarea,select')) {
        if (node.type === 'file') {
            if (!file || typeof file.name !== 'string' || (typeof file.text !== 'string' && typeof file.base64 !== 'string')) {
                throw new Error('Supply file.name and either file.text or file.base64.');
            }
            const content = typeof file.text === 'string' ? file.text : Uint8Array.from(atob(file.base64), c => c.charCodeAt(0));
            const transfer = new view.DataTransfer();
            transfer.items.add(new view.File([content], file.name, {type: file.type || ''}));
            node.files = transfer.files;
        } else if (node.type === 'checkbox' || node.type === 'radio') {
            if (typeof value !== 'boolean') throw new Error('Use a boolean value for this control.');
            node.checked = value;
        } else {
            if (typeof value !== 'string') throw new Error('Use a string value for this control.');
            if (node.matches('select') && !Array.from(node.options).some(option => option.value === value && !option.disabled)) {
                throw new Error('Choose an available option for this control.');
            }
            node.value = value;
        }
        node.dispatchEvent(new view.Event(event, {bubbles: true}));
    } else throw new Error('Expected click, input, change or keydown with a key for this control.');
    return {id, event, dispatched: true};
}
