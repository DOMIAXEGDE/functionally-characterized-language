import { validateDefinition, validateWidgetType } from '../apps/weaver-runtime.js';
import { workspaceStore } from './workspace-store.js';

const applicationStore = workspaceStore('semantic-integer-os-applications', 'applications', 'id');
const widgetTypeStore = workspaceStore('semantic-integer-os-widget-types', 'types', 'id');

export function deploymentRegistry(registry, onChange, transact = applicationStore) {
    const builtIn = new Set(registry.keys());

    function register(definition) {
        registry.set(definition.id, {
            id: definition.id,
            title: definition.title,
            description: definition.description,
            category: 'Workspace',
            icon: '◇',
            entry: './apps/weaver-runtime.js',
            definition
        });
    }

    function validate(candidate) {
        const definition = validateDefinition(candidate);
        if (builtIn.has(definition.id)) throw new Error('A built-in application uses this ID. Choose a different ID.');
        return definition;
    }

    return storedDefinitions({ transact, validate, register, onChange, kind: 'application' });
}

export function widgetTypeRegistry(onChange, transact = widgetTypeStore) {
    return storedDefinitions({ transact, validate: validateWidgetType, onChange, kind: 'widget type', allowSets: true });
}

function storedDefinitions({ transact, validate, register, onChange, kind, allowSets = false }) {
    const definitions = new Map();

    function publish(definition) {
        definitions.set(definition.id, definition);
        register?.(definition);
    }

    const service = {
        async restore() {
            const saved = await transact('readonly', store => store.getAll());
            let skipped = 0;
            for (const record of saved) {
                try { publish(validate(record)); }
                catch { skipped++; }
            }
            return skipped;
        },

        list() {
            return Array.from(definitions.values(), definition => structuredClone(definition));
        },

        get(id) {
            return structuredClone(definitions.get(id));
        },

        async deploy(candidate, expectedDefinition = null) {
            const definition = validate(candidate);
            const expected = expectedDefinition === null ? null : validate(expectedDefinition);
            if (expected && expected.id !== definition.id) {
                throw new Error('Use a new deployment to publish under a different ' + kind + ' ID.');
            }
            let conflict;
            let previous;
            // The comparison and write share a transaction, including between browser tabs.
            await transact('readwrite', store => {
                const request = store.get(definition.id);
                request.onsuccess = () => {
                    if (request.result !== undefined) {
                        // Compare the same normalized schema the editor received on restore.
                        try { previous = validate(request.result); }
                        catch (error) {
                            conflict = 'Could not read the stored ' + kind + '. ' + error.message;
                            return;
                        }
                    }
                    if (previous && !expected) {
                        conflict = 'A deployed ' + kind + ' already uses this ID. Open its deployment to edit it, or choose a new ID.';
                    } else if (expected && JSON.stringify(previous) !== JSON.stringify(expected)) {
                        conflict = 'This deployment changed. Reopen its current version before updating.';
                    } else {
                        store.put(definition);
                    }
                };
                return request;
            });
            if (conflict) {
                // A second tab may have changed this deployment since this desktop started.
                if (previous && JSON.stringify(definitions.get(definition.id)) !== JSON.stringify(previous)) {
                    publish(previous);
                    onChange(definition.id);
                }
                throw new Error(conflict);
            }
            publish(definition);
            onChange(definition.id);
            return definition.id;
        }
    };
    if (allowSets) service.installSet = async function (candidates) {
        if (!Array.isArray(candidates) || !candidates.length) throw new Error('Generate a set of widget types first.');
        const set = new Map();
        for (const candidate of candidates) {
            const type = validate(candidate);
            if (set.has(type.id)) throw new Error('Duplicate widget type ID "' + type.id + '".');
            set.set(type.id, type);
        }
        let failure;
        await transact('readwrite', store => {
            const request = store.getAll();
            request.onsuccess = () => {
                const existing = new Map(request.result.map(type => [type.id, type]));
                try {
                    for (const [id, type] of set) {
                        if (existing.has(id) && JSON.stringify(validate(existing.get(id))) !== JSON.stringify(type)) {
                            throw new Error('A different widget type already uses "' + id + '". Choose a new ID or open the installed type to update it.');
                        }
                    }
                } catch (error) { failure = error; return; }
                for (const [id, type] of set) if (!existing.has(id)) store.add(type);
            };
            return request;
        });
        if (failure) throw failure;
        for (const type of set.values()) publish(type);
        const ids = [...set.keys()];
        onChange(ids[0], ids);
        return ids;
    };
    return service;
}
