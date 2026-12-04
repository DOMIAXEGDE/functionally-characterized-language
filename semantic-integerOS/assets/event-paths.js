import { encodeString, decodeId, countText, colorGrid, optimalVariables, combinationPlan, generateCombinations } from './charset.js';
import { listControls, dispatchControl } from './app-controls.js';
import { generateWidgetTypes } from '../apps/weaver-type-generator.js';
import { createExample, instantiateWidgetType, mountDefinition, validateDefinition, validateWidgetType } from '../apps/weaver-runtime.js';
import { produceData, renderData } from '../apps/weaver-data.js';

export class DesktopEvents extends EventTarget {
    #history = [];
    dispatchEvent(event) {
        let detail = null;
        try { detail = JSON.parse(JSON.stringify(event.detail ?? null)); } catch { /* Non-JSON native event detail. */ }
        this.#history.push({type: event.type, detail, time: new Date().toISOString()});
        if (this.#history.length > 100) this.#history.shift();
        return super.dispatchEvent(event);
    }
    history() { return structuredClone(this.#history); }
}

const extensionName = /^[a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)*$/;

function jsonCopy(value, label) {
    try {
        return JSON.parse(JSON.stringify(value, (key, item) => {
            if (item === null || ['string', 'boolean'].includes(typeof item) || Number.isFinite(item) ||
                Array.isArray(item) || Object.prototype.toString.call(item) === '[object Object]') return item;
            throw new TypeError('Unsupported ' + typeof item + ' value.');
        }));
    } catch (error) { throw new TypeError(label + ' must be JSON-compatible. ' + error.message); }
}

function jsonObject(value, label) {
    const copy = jsonCopy(value, label);
    if (!copy || typeof copy !== 'object' || Array.isArray(copy)) throw new Error(label + ' must be a JSON object.');
    return copy;
}

function addTo(routes) {
    return (path, description, example, invoke) => routes.set(path, {path, description, example, invoke});
}

async function simulate({definition, events = []}) {
    if (!Array.isArray(events)) throw new Error('Simulation events must be a list.');
    const trace = [];
    const simulation = mountDefinition(document.createElement('div'), definition, {
        simulation: true, onEvent: entry => trace.push(entry)
    });
    try {
        for (const event of events) {
            if (event.widget === undefined) simulation.openPage(event.page);
            else await simulation.useWidget(event.page ?? simulation.session.pageId, event.widget, event);
        }
        return {trace, ...simulation.snapshot()};
    } finally { simulation.dispose(); }
}

export function createDesktopPaths(services, registry, manager, theme) {
    const extensions = new Map();
    function processFor(id) {
        const process = manager.processes.get(id);
        if (!process) throw new Error('Application is not running: ' + id);
        return process;
    }
    function windows() {
        return Array.from(manager.processes, ([id, p]) => {
            const {left, top, width, height} = p.frame.style;
            const placed = {x:parseFloat(left), y:parseFloat(top), width:parseFloat(width), height:parseFloat(height)};
            if (!p.frame.hidden) {
                const frame = p.frame.getBoundingClientRect();
                const host = manager.host.getBoundingClientRect();
                Object.assign(placed, {x:frame.x-host.x, y:frame.y-host.y, width:frame.width, height:frame.height});
            }
            return {id, active: manager.active === p, minimized:p.frame.hidden, maximized:p.maximized, rect:placed};
        });
    }
    function serviceRoutes() {
        const routes = new Map();
        const add = addTo(routes);
        add('desktop/apps', 'List installed applications.', {}, () => Array.from(registry.values(), ({id, title, description, category}) => ({id, title, description, category})));
        add('desktop/windows', 'Inspect running windows and their positions.', {}, windows);
        for (const [name, operate] of [
            ['focus', p => manager.focus(p, true)], ['minimize', p => manager.minimize(p)],
            ['maximize', p => { if (!p.maximized) manager.toggleMaximize(p); else manager.focus(p); }],
            ['restore', p => { if (p.maximized) manager.toggleMaximize(p); manager.focus(p, true); }],
            ['close', p => manager.close(p)]
        ]) {
            add('desktop/' + name, name + ' a running window.', {id: 'charset'}, ({id}) => { operate(processFor(id)); return windows(); });
        }
        add('desktop/place', 'Set window bounds in desktop pixels.', {id:'charset', x:20, y:20, width:720, height:500}, ({id, x, y, width, height}) => {
            if (![x,y,width,height].every(Number.isFinite) || width <= 0 || height <= 0) throw new Error('Expected finite window coordinates and positive dimensions.');
            const p = processFor(id);
            if (p.maximized) manager.toggleMaximize(p);
            p.rect = {x,y,width,height};
            manager.place(p);
            return windows();
        });
        add('desktop/theme', 'Read the desktop theme or select one by name.', {}, ({name}) => {
            if (name !== undefined) {
                if (!Array.from(theme.options).some(option => option.value === name)) throw new Error('Unknown desktop theme.');
                theme.value = name;
                theme.dispatchEvent(new Event('change'));
            }
            return theme.value;
        });
        add('desktop/notify', 'Display a desktop notification.', {message:'Hello'}, ({message}) => {
            if (typeof message !== 'string') throw new Error('Expected a message string.');
            services.notify(message);
        });
        add('events/history', 'Read the last 100 desktop bus events.', {}, () => services.events.history());
        add('events/emit', 'Publish an application event on the desktop bus.', {type:'workspace:ready', detail:{}}, ({type, detail}) => {
            if (typeof type !== 'string' || !type.trim()) throw new Error('An event type is required.');
            return services.events.dispatchEvent(new CustomEvent(type, {detail}));
        });
        add('charset/encode', 'Encode source text as an exact decimal integer.', {text:'AA'}, ({text}) => encodeString(text));
        add('charset/decode', 'Decode a decimal integer to its shortest text.', {id:'1152195'}, ({id}) => decodeId(id));
        add('charset/count', 'Count words and UTF-16 characters.', {text:'AA'}, ({text}) => countText(text));
        add('charset/colors', 'Inspect the color indexes for a decimal integer.', {id:'1152195'}, ({id}) => colorGrid(id));
        add('charset/variables', 'Return the first 100 positive multiples and their strings.', {id:'1'}, ({id}) => optimalVariables(id));
        add('charset/plan', 'Inspect the size of a combination export.', {width:1}, ({width}) => combinationPlan(width));
        add('charset/generate', 'Generate combinations and save the export to My files.', {width:1, name:'combinations.txt'}, async ({width, name}) => {
            const {blob, plan} = await generateCombinations(width);
            await saveFile(name, await blob.text());
            return {name, ...plan};
        });
        add('files/list', 'List library or workspace filenames.', {collection:'library'}, ({collection}) => services.files.list(collection));
        add('files/read', 'Read a library or workspace text file.', {collection:'library', name:'y1_00001_keyword-system-1.txt'}, ({collection,name}) => services.files.read(collection,name));
        add('files/save', 'Create a workspace text file.', {name:'hello.txt',content:'Hello'}, ({name,content}) => saveFile(name,content));
        add('applications/list', 'List deployed Weaver definitions.', {}, () => services.applications.list());
        add('applications/get', 'Read one deployed definition.', {id:'terminal-shell'}, ({id}) => get(services.applications,id));
        const notebook = {definition: createExample()};
        add('applications/validate', 'Validate a Weaver application definition.', notebook, ({definition}) => validateDefinition(definition));
        add('applications/simulate', 'Run a design in a fresh Weaver simulator and inspect the trace.', {...notebook, events:[{widget:'source', value:'AA'},{widget:'encode-text'}]}, simulate);
        add('applications/deploy', 'Deploy a definition. Supply expected for an update.', notebook, ({definition,expected}) => services.applications.deploy(definition,expected));
        add('widget-types/list', 'List installed widget types.', {}, () => services.widgetTypes.list());
        add('widget-types/get', 'Read a widget type by its palette ID.', {id:'book-body'}, ({id}) => get(services.widgetTypes,id));
        const type = {version:1,id:'note',title:'Note',base:'input',label:'Note',parameters:[],program:[]};
        add('widget-types/generate', 'Generate widget types from a Studio source.', {source:type}, ({source}) => generateWidgetTypes(typeof source === 'string' ? source : JSON.stringify(source)));
        add('widget-types/validate', 'Validate a generated widget type.', {definition:type}, ({definition}) => validateWidgetType(definition));
        add('widget-types/instantiate', 'Create a widget from an installed type and parameter bindings.', {id:'terminal-path', widgetId:'path', bindings:{}},
            ({id,widgetId,bindings}) => instantiateWidgetType(get(services.widgetTypes,id), widgetId, bindings));
        add('widget-types/deploy', 'Deploy one type. Supply expected for an update.', {definition:type}, ({definition,expected}) => services.widgetTypes.deploy(definition,expected));
        add('widget-types/install-set', 'Install a generated set atomically.', {types:[type]}, ({types}) => services.widgetTypes.installSet(types));
        add('data/render', 'Produce a Crosswalk value and target representation.', {value:'42',family:'auto',target:'C'}, ({value,family,target}) => {
            const rendered = renderData(produceData(value, family), target);
            return {...rendered, bytes: rendered.bytes && Array.from(rendered.bytes)};
        });
        return routes;
    }
    const core = serviceRoutes();
    function catalog() {
        const routes = new Map(core);
        const add = addTo(routes);
        for (const app of registry.values()) {
            const base = 'apps/' + app.id + '/';
            const running = () => manager.running(app.id);
            add(base + 'open', 'Open ' + app.title + ' with an optional launch payload.', {}, async ({payload}) => {
                await manager.running(app.id, {launch: true, payload});
                return app.id;
            });
            add(base + 'controls', 'List current ' + app.title + ' controls, values and choices.', {}, async () => listControls((await running()).content));
            add(base + 'control', 'Dispatch a UI event using an ID from the controls list.', {id:'',event:'click'}, async args => dispatchControl((await running()).content,args));
            if (app.definition) {
                add(base + 'state', 'Read the live page and widget values.', {}, async () => (await running()).client.snapshot());
                if (app.definition.pages.some(page => page.widgets.some(widget => widget.template?.bookRole))) {
                    add(base + 'manuscript', 'Read the manuscript, or replace it with a Matrix session object.', {}, async ({book}) => (await running()).client.manuscript(book));
                }
                for (const page of app.definition.pages) {
                    add(base + 'pages/' + page.id, 'Open the ' + page.title + ' page.', {}, async () => (await running()).client.openPage(page.id));
                    for (const widget of page.widgets) {
                        if (widget.type === 'heading') continue;
                        const writable = ['input','dropdown','search'].includes(widget.type);
                        add(base + 'widgets/' + widget.id, widget.label + (writable ? ' · read, or supply value to change.' : widget.type === 'button' ? ' · click.' : ' · read.'),
                            writable ? {value:widget.value} : {}, async args => (await running()).client.useWidget(page.id,widget.id,args));
                    }
                }
            }
            for (const [name, descriptor] of Object.entries(app.eventPaths || {})) {
                if (!extensionName.test(name) || !descriptor || typeof descriptor.description !== 'string') continue;
                add(base + 'events/' + name, descriptor.description, descriptor.example ?? {}, async args => {
                    const {client} = await running();
                    if (typeof client?.invokePath !== 'function') throw new Error(app.title + ' has no event path handler.');
                    return jsonCopy((await client.invokePath(name, args)) ?? null, 'Event result');
                });
            }
        }
        for (const route of extensions.values()) routes.set(route.path, route);
        return routes;
    }
    async function saveFile(name, content) {
        const result = await services.files.save(name, content);
        services.events.dispatchEvent(new Event('files:changed'));
        return result;
    }
    function get(service, id) {
        const definition = service.get(id);
        if (!definition) throw new Error('Unknown deployment: ' + id);
        return definition;
    }
    return {
        list() {
            return Array.from(catalog().values(), ({path,description,example}) => ({path,description,example:structuredClone(example)}));
        },
        async invoke(path, args = {}) {
            const route = catalog().get(path);
            if (!route) throw new Error('Unknown event path: ' + path);
            return (await route.invoke(jsonObject(args, 'Event arguments'))) ?? null;
        },
        register(name, description, example, invoke) {
            if (typeof name !== 'string' || !extensionName.test(name) || typeof description !== 'string' || typeof invoke !== 'function') {
                throw new Error('Invalid extension event path.');
            }
            const path = 'extensions/' + name;
            if (extensions.has(path)) throw new Error('Event path already registered: ' + path);
            const route = {path, description, example:jsonObject(example ?? {}, 'Event example'),
                invoke: async args => jsonCopy((await invoke(args)) ?? null, 'Event result')};
            extensions.set(path, route);
            services.events.dispatchEvent(new Event('paths:changed'));
            return () => {
                if (extensions.get(path) !== route) return;
                extensions.delete(path);
                services.events.dispatchEvent(new Event('paths:changed'));
            };
        }
    };
}
