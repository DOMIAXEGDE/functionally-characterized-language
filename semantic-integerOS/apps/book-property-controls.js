export const BOOK_PROPERTY_CONTROLS = [
    ['property', 'dropdown', 'Block property'],
    ['property-value', 'input', 'Property value'],
    ['apply-property', 'dropdown', 'Apply property to']
].map(([role, base, label]) => ({ role, base, label, page: 'design', section: 'object' }));
