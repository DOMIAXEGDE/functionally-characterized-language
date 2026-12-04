import { BOOK_CONTROLS, BOOK_PAGES } from './book-controls.js';
import { BOOK_BLOCK_CONTROLS } from './book-palette.js';
import { installWovenProject } from './install-woven-project.js';
import { instantiateWidgetType, validateDefinition } from './weaver-runtime.js';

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

export function installBookWeaver(services, document) {
    return installWovenProject(services, document, {
        id: 'book-weaver', typeIds: library.map(({ role }) => 'book-' + role),
        generator: bookTypeGenerator, design: designBookWeaver
    });
}
