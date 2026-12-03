import { BOOK_CONTROLS, BOOK_PAGES } from './book-controls.js';
import { BOOK_BLOCK_CONTROLS } from './book-palette.js';
import { generateWidgetTypes } from './weaver-type-generator.js';
import { instantiateWidgetType, mountDefinition, validateDefinition } from './weaver-runtime.js';

const library = [...BOOK_CONTROLS, ...BOOK_BLOCK_CONTROLS];

export function bookTypeGenerator() {
    return {
        forEach: library.map(({ role, base, label }) => ({ role, base, label })),
        emit: {
            version: 1, id: 'book-${role}', title: 'Book · ${label}', base: '${base}',
            bookRole: '${role}', label: '${label}', parameters: [], program: []
        }
    };
}

export function designBookWeaver(types) {
    const palette = new Map(types.map(type => [type.id, type]));
    const pages = BOOK_PAGES.map(({ id, title }) => ({ id, title, widgets: [] }));
    function installedType({ role, base }) {
        const typeId = 'book-' + role;
        const type = palette.get(typeId);
        if (!type) throw new Error('Install the Book Weaver widget generator set in Widget Studio. Missing ' + typeId + '.');
        if (type.bookRole !== role || (type.base !== base && !(role === 'layout' && type.base === 'output'))) {
            throw new Error('The deployed ' + typeId + ' must use the ' + role + ' role and ' + base + ' base.');
        }
        return type;
    }
    const blockKinds = new Map(BOOK_BLOCK_CONTROLS.map(({role, kind}) => [role, kind]));
    const choices = BOOK_BLOCK_CONTROLS.map(control => blockKinds.get(installedType(control).bookRole));
    for (const control of BOOK_CONTROLS) {
        const widget = instantiateWidgetType(installedType(control), control.role);
        if (control.role === 'insert') widget.choices = choices;
        pages.find(owner => owner.id === control.page).widgets.push(widget);
    }
    return validateDefinition({ version: 1, id: 'book-weaver', title: 'Book Weaver',
        description: 'Write and arrange book pages, design their widgets and compile a PDF.', pages });
}

// Exercise the same mounted controls as the designer, in an isolated simulation before deployment.
function simulateBookWeaver(definition, document) {
    const root = document.createElement('div');
    const simulation = mountDefinition(root, definition, { simulation: true });
    try {
        for (const { id, widgets } of definition.pages) {
            if (simulation.session.pageId !== id) root.querySelector('button[data-page="' + id + '"]').click();
            if (simulation.session.pageId !== id) throw new Error('Could not simulate the ' + id + ' page.');
            for (const widget of widgets) {
                const row = root.querySelector('[data-widget-id="' + widget.id + '"]');
                if (!row) throw new Error('Simulation did not render ' + widget.label + '.');
                const selector = widget.type === 'dropdown' ? 'select' : widget.type === 'search' ? 'input[type="search"]' : null;
                if (selector && !row.matches(selector) && !row.querySelector(selector)) {
                    throw new Error('Simulation did not render the ' + widget.type + ' control for ' + widget.label + '.');
                }
            }
        }
    } finally { simulation.dispose(); }
}

export async function installBookWeaver({ widgetTypes, applications }, document) {
    const missing = library.filter(({ role }) => !widgetTypes.get('book-' + role));
    if (missing.length) {
        const generated = generateWidgetTypes(JSON.stringify(bookTypeGenerator()));
        const missingIds = new Set(missing.map(({ role }) => 'book-' + role));
        await widgetTypes.installSet(generated.filter(type => missingIds.has(type.id)));
    }
    // Restoring a desktop must retain author edits to both the source palette and the deployed application.
    if (applications.get('book-weaver')) return;
    const project = designBookWeaver(widgetTypes.list());
    simulateBookWeaver(project, document);
    try { await applications.deploy(project); }
    catch (error) {
        // A second tab can win first deployment between restore() and the compare-and-write transaction.
        if (!applications.get(project.id)) throw error;
    }
}
