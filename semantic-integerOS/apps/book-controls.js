import { BOOK_PROPERTY_CONTROLS } from './book-property-controls.js';

export const BOOK_PAGES = [
    { id: 'write', title: 'Write' },
    { id: 'design', title: 'Design' },
    { id: 'compile', title: 'Compile' }
];

// Each record is both a generator recipe input and the contract for its native editor control.
const controls = (page, section, rows) => rows.map(([role, base, label]) => ({ page, section, role, base, label }));
export const BOOK_CONTROLS = [
    ...controls('write', 'manuscript', [
        ['project', 'dropdown', 'Manuscript'],
        ['title', 'input', 'Book title']
    ]),
    ...controls('write', 'pages', [
        ['page', 'dropdown', 'Current page'],
        ['page-title', 'input', 'Page title']
    ]),
    ...controls('write', 'content', [
        ['block', 'dropdown', 'Current block'],
        ['insert', 'dropdown', 'Insert a block'],
        ['body', 'input', 'Block content'],
        ['pages', 'dropdown', 'Organize pages'],
        ['blocks', 'dropdown', 'Block actions'],
        ['find-type', 'search', 'Find a block type'],
        ['find', 'search', 'Search manuscript'],
        ['matches', 'dropdown', 'Search results']
    ]),
    ...controls('design', 'layout', [
        ['layout-page', 'dropdown', 'Page to design'],
        ['layout-block', 'dropdown', 'Block to design'],
        ['layout', 'input', 'Page layout'],
        ['inspector', 'dropdown', 'Edit settings']
    ]),
    ...controls('design', 'paper', [
        ['paper', 'dropdown', 'Paper size'],
        ['orientation', 'dropdown', 'Orientation'],
        ['page-settings', 'input', 'Page settings (JSON)'],
        ['apply-page', 'dropdown', 'Apply page settings']
    ]),
    ...controls('design', 'object', [
        ['block-name', 'input', 'Block name'],
        ['x', 'input', 'Left (px)'],
        ['y', 'input', 'Top (px)'],
        ['width', 'input', 'Width (px)'],
        ['height', 'input', 'Height (px)'],
        ['block-settings', 'input', 'Block geometry and properties (JSON)'],
        ['apply-block', 'dropdown', 'Apply block settings']
    ]),
    ...controls('design', 'program', [
        ['program-source', 'input', 'Widget drawing program'],
        ['submit-program', 'button', 'Save drawing program']
    ]),
    ...BOOK_PROPERTY_CONTROLS,
    ...controls('compile', 'export', [
        ['export-mode', 'dropdown', 'Pages to export'],
        ['range', 'input', 'Page range'],
        ['grid', 'dropdown', 'Print grid'],
        ['export', 'dropdown', 'Output'],
        ['proof', 'output', 'PDF proof']
    ])
];
