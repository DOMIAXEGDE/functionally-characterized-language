import { TEMPLATES } from './book-matrix-catalog.js';

// Weaver IDs use lowercase letters and hyphens. Matrix session records retain the original kind.
export const BOOK_BLOCK_CONTROLS = Object.entries(TEMPLATES).map(([kind, template]) => ({
    role: 'insert-' + kind.toLowerCase().replaceAll('_', '-'),
    kind, base: 'dropdown', label: 'Insert ' + template.name
}));
