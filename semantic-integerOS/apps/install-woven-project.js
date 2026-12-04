import { generateWidgetTypes } from './weaver-type-generator.js';
import { mountDefinition } from './weaver-runtime.js';

// Use the same mounted controls and validation as the Application Weaver simulator.
function simulateDesign(definition, document) {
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

export async function installWovenProject({ widgetTypes, applications }, document, { id, typeIds, generator, design }) {
    const missing = new Set(typeIds.filter(typeId => !widgetTypes.get(typeId)));
    if (missing.size) {
        const generated = generateWidgetTypes(JSON.stringify(generator()));
        await widgetTypes.installSet(generated.filter(type => missing.has(type.id)));
    }
    // Keep author changes to both the installed palette and the deployed project across reloads.
    if (applications.get(id)) return;
    const project = design(widgetTypes.list());
    simulateDesign(project, document);
    try { await applications.deploy(project); }
    catch (error) {
        // deploy() refreshes the registry if another tab wins first deployment.
        if (!applications.get(project.id)) throw error;
    }
}
