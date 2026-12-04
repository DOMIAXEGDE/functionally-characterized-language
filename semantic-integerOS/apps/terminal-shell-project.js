import { TERMINAL_CONTROLS } from './terminal-shell-controls.js';
import { installWovenProject } from './install-woven-project.js';
import { instantiateWidgetType, validateDefinition } from './weaver-runtime.js';

export function terminalTypeGenerator() {
    return {
        forEach: TERMINAL_CONTROLS.map(control => ({ ...control })),
        emit: {
            version: 1, id: 'terminal-${role}', title: 'Terminal · ${label}', base: '${base}',
            terminalRole: '${role}', label: '${label}', parameters: [], program: []
        }
    };
}

export function designTerminalShell(types) {
    const palette = new Map(types.map(type => [type.id, type]));
    const widgets = TERMINAL_CONTROLS.map(({ role, base }) => {
        const typeId = 'terminal-' + role;
        const type = palette.get(typeId);
        if (!type) throw new Error('Install the Terminal Shell generator set in Widget Studio. Missing ' + typeId + '.');
        if (type.terminalRole !== role || type.base !== base) {
            throw new Error('The installed ' + typeId + ' must use the ' + role + ' role and ' + base + ' base.');
        }
        return instantiateWidgetType(type, role);
    });
    return validateDefinition({
        version: 1, id: 'terminal-shell', title: 'Terminal Shell',
        description: 'Inspect and invoke desktop event paths and run PHP and JavaScript scripts.',
        pages: [{ id: 'console', title: 'Console', widgets }]
    });
}

export function installTerminalShell(services, document) {
    return installWovenProject(services, document, {
        id: 'terminal-shell', typeIds: TERMINAL_CONTROLS.map(({ role }) => 'terminal-' + role),
        generator: terminalTypeGenerator, design: designTerminalShell
    });
}
