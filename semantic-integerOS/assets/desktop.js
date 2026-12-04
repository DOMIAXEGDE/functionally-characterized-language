import { files } from "./files.js";
import { deploymentRegistry, widgetTypeRegistry } from "./deployments.js";
import { createDesktopPaths, DesktopEvents } from "./event-paths.js";

const byId = id => document.getElementById(id);

function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function appButton(app, className, describe = false) {
    const button = element("button", className);
    button.type = "button";
    button.dataset.app = app.id;
    const glyph = element("span", "app-icon", app.icon);
    glyph.setAttribute("aria-hidden", "true");
    button.append(glyph, element("span", "app-label", describe ? app.title : app.shortTitle || app.title));
    button.setAttribute("aria-label", app.title);
    button.title = app.description || app.title;
    if (describe && app.description) {
        button.append(element("small", "app-description", app.description));
    }
    return button;
}

function windowControl(action, glyph, label) {
    const button = element("button", "window-control", glyph);
    button.type = "button";
    button.dataset.action = action;
    button.title = label;
    button.setAttribute("aria-label", label);
    return button;
}

class ProcessManager {
    constructor(registry, services) {
        this.registry = registry;
        this.services = services;
        this.host = byId("windows");
        this.tasks = byId("tasks");
        this.processes = new Map();
        this.active = null;
        this.sequence = 0;
        this.topLayer = 0;
        new ResizeObserver(() => this.fitWindows()).observe(this.host);
    }

    emit(type, app) {
        this.services.events.dispatchEvent(new CustomEvent("application:" + type, { detail: { id: app.id } }));
    }

    async open(id, payload) {
        const app = this.registry.get(id);
        if (!app) throw new Error("Unknown application " + id);
        const existing = this.processes.get(id);
        if (existing) {
            this.focus(existing, true);
            await existing.ready;
            if (this.processes.get(id) === existing && payload !== undefined) {
                await existing.client?.receive?.(payload);
            }
            return;
        }

        const process = this.createWindow(app);
        this.processes.set(id, process);
        process.ready = this.mount(process, payload);
        this.focus(process, true);
        await process.ready;
    }

    async mount(process, payload) {
        const { app, content } = process;
        try {
            const module = await import(new URL(app.entry, document.baseURI).href);
            if (this.processes.get(app.id) !== process) return;
            const client = app.definition
                ? module.mountDefinition(content, app.definition, { services: this.services })
                : await module.mount(content, this.services, payload);
            if (this.processes.get(app.id) !== process) {
                client?.dispose?.();
                return;
            }
            process.client = client;
            process.mounted = true;
            content.removeAttribute("aria-busy");
            this.emit("started", app);
        } catch (error) {
            if (this.processes.get(app.id) !== process) return;
            process.error = error;
            content.removeAttribute("aria-busy");
            const message = app.title + " could not open. " + error.message;
            content.replaceChildren(element("p", "app-error", message));
            this.services.notify(message);
        }
    }

    async running(id, { launch = false, payload } = {}) {
        const opening = (launch || !this.processes.has(id)) ? this.open(id, payload) : null;
        const process = this.processes.get(id);
        await (opening ?? process?.ready);
        if (process?.error) throw process.error;
        if (!process?.mounted || this.processes.get(id) !== process) {
            throw new Error("Application closed before it was ready: " + id);
        }
        return process;
    }

    createWindow(app) {
        const frame = element("section", "app-window");
        frame.id = "window-" + app.id;
        frame.dataset.app = app.id;
        frame.setAttribute("role", "region");
        frame.tabIndex = -1;
        const header = element("header", "window-titlebar");
        const glyph = element("span", "app-icon", app.icon);
        glyph.setAttribute("aria-hidden", "true");
        const title = element("h2", "window-title", app.title);
        title.id = frame.id + "-title";
        frame.setAttribute("aria-labelledby", title.id);
        const controls = element("div", "window-controls");
        const minimize = windowControl("minimize", "−", "Minimize " + app.title);
        const maximize = windowControl("maximize", "□", "Maximize " + app.title);
        const close = windowControl("close", "×", "Close " + app.title);
        controls.append(minimize, maximize, close);
        header.append(glyph, title, controls);
        const content = element("div", "window-content");
        content.setAttribute("aria-busy", "true");
        frame.append(header, content);
        this.host.append(frame);

        const task = appButton(app, "task-button");
        task.setAttribute("aria-controls", frame.id);
        this.tasks.append(task);
        const width = app.width || 800;
        const height = app.height || 600;
        const offset = 18 * (this.sequence++ % 4);
        const process = {
            app, frame, header, content, task, maximize, z: 0, maximized: false,
            rect: {
                x: Math.round((this.host.clientWidth - width) / 2) + offset,
                y: Math.round((this.host.clientHeight - height) / 2) + offset,
                width, height
            }
        };
        this.place(process);
        // Native CSS resizing changes the frame independently of the viewport.
        // Keep that size for the next drag, restore, or desktop resize.
        process.sizeObserver = new ResizeObserver(() => this.captureSize(process));
        process.sizeObserver.observe(frame);
        frame.addEventListener("pointerdown", () => this.focus(process), true);
        frame.addEventListener("focusin", () => this.focus(process));
        task.addEventListener("click", () => {
            if (this.active === process) this.minimize(process);
            else this.focus(process, true);
        });
        minimize.addEventListener("click", () => this.minimize(process));
        maximize.addEventListener("click", () => this.toggleMaximize(process));
        close.addEventListener("click", () => this.close(process));
        header.addEventListener("dblclick", event => {
            if (!event.target.closest("button")) this.toggleMaximize(process);
        });
        this.enableDrag(process);
        return process;
    }

    focus(process, moveFocus = false) {
        process.frame.hidden = false;
        if (this.active !== process) {
            if (this.active) {
                this.active.frame.classList.remove("active");
                this.active.task.classList.remove("active");
                this.active.task.setAttribute("aria-pressed", "false");
            }
            this.active = process;
            process.z = ++this.topLayer;
            process.frame.style.zIndex = process.z;
            process.frame.classList.add("active");
            process.task.classList.add("active");
            process.task.setAttribute("aria-pressed", "true");
            this.emit("focused", process.app);
        }
        if (moveFocus) process.frame.focus({ preventScroll: true });
    }

    deactivate(process) {
        if (this.active !== process) return;
        this.active = null;
        process.task.classList.remove("active");
        process.task.setAttribute("aria-pressed", "false");
        process.frame.classList.remove("active");
        const visible = [...this.processes.values()].filter(item => !item.frame.hidden && item !== process);
        const next = visible.sort((a, b) => b.z - a.z)[0];
        if (next) this.focus(next, true);
        else byId("start-button").focus({ preventScroll: true });
    }

    minimize(process) {
        process.frame.hidden = true;
        this.deactivate(process);
        this.emit("minimized", process.app);
    }

    close(process) {
        this.processes.delete(process.app.id);
        try {
            process.client?.dispose?.();
        } finally {
            process.sizeObserver.disconnect();
            process.frame.remove();
            process.task.remove();
            this.deactivate(process);
            this.emit("terminated", process.app);
        }
    }

    toggleMaximize(process) {
        if (!process.maximized) this.captureSize(process);
        process.maximized = !process.maximized;
        process.frame.classList.toggle("maximized", process.maximized);
        const label = (process.maximized ? "Restore " : "Maximize ") + process.app.title;
        process.maximize.textContent = process.maximized ? "❐" : "□";
        process.maximize.title = label;
        process.maximize.setAttribute("aria-label", label);
        this.place(process);
        this.focus(process);
    }

    captureSize(process) {
        if (!process.frame.hidden && !process.maximized && this.host.clientWidth > 640) {
            const bounds = process.frame.getBoundingClientRect();
            if (bounds.width && bounds.height &&
                (bounds.width !== process.placedWidth || bounds.height !== process.placedHeight)) {
                process.rect.width = bounds.width;
                process.rect.height = bounds.height;
                process.placedWidth = bounds.width;
                process.placedHeight = bounds.height;
            }
        }
    }

    place(process) {
        const width = this.host.clientWidth;
        const height = this.host.clientHeight;
        const rect = { ...process.rect };
        if (process.maximized || width <= 640) {
            Object.assign(rect, { x: 0, y: 0, width, height });
        } else {
            rect.width = Math.min(rect.width, width);
            rect.height = Math.min(rect.height, height);
            rect.x = Math.max(0, Math.min(rect.x, width - rect.width));
            rect.y = Math.max(0, Math.min(rect.y, height - rect.height));
        }
        Object.assign(process.frame.style, {
            left: rect.x + "px", top: rect.y + "px",
            width: rect.width + "px", height: rect.height + "px",
            maxWidth: (width - rect.x) + "px", maxHeight: (height - rect.y) + "px"
        });
        process.placedWidth = rect.width;
        process.placedHeight = rect.height;
    }

    fitWindows() {
        for (const process of this.processes.values()) this.place(process);
    }

    enableDrag(process) {
        const { header, frame } = process;
        let drag;
        header.addEventListener("pointerdown", event => {
            if (event.button !== 0 || event.target.closest("button") || process.maximized || this.host.clientWidth <= 640) return;
            this.captureSize(process);
            drag = { id: event.pointerId, x: event.clientX - frame.offsetLeft, y: event.clientY - frame.offsetTop };
            header.setPointerCapture(event.pointerId);
            event.preventDefault();
        });
        header.addEventListener("pointermove", event => {
            if (drag?.id !== event.pointerId) return;
            process.rect.x = event.clientX - drag.x;
            process.rect.y = event.clientY - drag.y;
            this.place(process);
        });
        header.addEventListener("lostpointercapture", () => { drag = undefined; });
    }
}

function installLauncher(registry, open) {
    const desktop = byId("launchers");
    const menu = byId("start-menu");
    const list = byId("app-list");
    const toggle = byId("start-button");
    const search = byId("app-search");
    const empty = element("p", "menu-empty", "No matching applications.");
    empty.hidden = true;
    empty.setAttribute("role", "status");
    toggle.setAttribute("aria-controls", menu.id);

    function filter() {
        const query = search.value.trim().toLocaleLowerCase();
        for (const button of list.querySelectorAll(".menu-app")) {
            const app = registry.get(button.dataset.app);
            const terms = [app.title, app.shortTitle, app.description, app.category];
            button.hidden = !terms.join(" ").toLocaleLowerCase().includes(query);
        }
        empty.hidden = Boolean(list.querySelector(".menu-app:not([hidden])"));
    }

    function showMenu(visible, returnFocus = false) {
        menu.hidden = !visible;
        toggle.setAttribute("aria-expanded", String(visible));
        if (visible) {
            search.value = "";
            filter();
            search.focus();
        } else if (returnFocus) {
            toggle.focus();
        }
    }

    function refresh() {
        desktop.replaceChildren();
        list.replaceChildren();
        for (const app of registry.values()) {
            const launcher = appButton(app, "launcher");
            const item = appButton(app, "menu-app", true);
            for (const button of [launcher, item]) {
                button.addEventListener("click", () => {
                    showMenu(false);
                    open(app.id);
                });
            }
            desktop.append(launcher);
            list.append(item);
        }
        list.append(empty);
        filter();
    }
    refresh();
    showMenu(false);
    toggle.addEventListener("click", () => showMenu(menu.hidden));
    search.addEventListener("input", filter);
    menu.addEventListener("keydown", event => {
        const items = [...list.querySelectorAll(".menu-app:not([hidden])")];
        if (event.key === "Escape") {
            showMenu(false, true);
        } else if (event.key === "Enter" && event.target === search) {
            items[0]?.click();
        } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && items.length) {
            event.preventDefault();
            const current = items.indexOf(document.activeElement);
            const next = event.key === "ArrowDown" ? current + 1 : (current < 0 ? -1 : current - 1);
            items[(next + items.length) % items.length].focus();
        }
    });
    document.addEventListener("pointerdown", event => {
        if (!menu.hidden && !menu.contains(event.target) && !toggle.contains(event.target)) showMenu(false);
    });
    document.addEventListener("focusin", event => {
        if (!menu.hidden && !menu.contains(event.target) && !toggle.contains(event.target)) showMenu(false);
    });
    return refresh;
}

function installTheme() {
    const select = byId("theme-select");
    const key = "semantic-integerOS.theme";
    let chosen;
    try { chosen = localStorage.getItem(key); } catch { /* The desktop can run without storage. */ }
    select.value = [...select.options].some(option => option.value === chosen) ? chosen : "vintage";
    document.documentElement.dataset.theme = select.value;
    select.addEventListener("change", () => {
        document.documentElement.dataset.theme = select.value;
        try { localStorage.setItem(key, select.value); } catch { /* Keep the current session theme. */ }
    });
}

function installClock() {
    const clock = byId("clock");
    const format = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });
    function tick() {
        const now = new Date();
        clock.textContent = format.format(now);
        clock.title = now.toLocaleDateString(undefined, { dateStyle: "full" });
        if (clock instanceof HTMLTimeElement) clock.dateTime = now.toISOString();
    }
    tick();
    window.setInterval(tick, 10000);
}

async function boot() {
    const registry = new Map(JSON.parse(byId("app-registry").textContent).map(app => [app.id, app]));
    const notification = byId("notification");
    let timeout;
    function notify(message) {
        window.clearTimeout(timeout);
        notification.textContent = String(message);
        notification.hidden = false;
        timeout = window.setTimeout(() => { notification.hidden = true; }, 4500);
    }
    const services = {
        events: new DesktopEvents(),
        files,
        notify,
        open: (id, payload) => manager.open(id, payload)
    };
    const manager = new ProcessManager(registry, services);
    installTheme();
    installClock();
    services.widgetTypes = widgetTypeRegistry((id, ids = [id]) => {
        services.events.dispatchEvent(new CustomEvent("widget-types:changed", { detail: { id, ids } }));
    });
    services.applications = deploymentRegistry(registry, id => {
        const running = manager.processes.get(id);
        if (running) manager.close(running);
        refreshLaunchers();
        services.events.dispatchEvent(new CustomEvent("applications:changed", { detail: { id } }));
    });
    services.paths = createDesktopPaths(services, registry, manager, byId("theme-select"));
    const issues = await Promise.all([
        restoreDeployments("widget types", services.widgetTypes),
        restoreDeployments("applications", services.applications)
    ]);
    const refreshLaunchers = installLauncher(registry, services.open);
    try {
        const { installBookWeaver } = await import('../apps/book-weaver-project.js');
        await installBookWeaver(services, document);
    } catch (error) { issues.push('Could not install Book Weaver. ' + error.message); }
    try {
        const { installTerminalShell } = await import('../apps/terminal-shell-project.js');
        await installTerminalShell(services, document);
    } catch (error) { issues.push('Could not install Terminal Shell. ' + error.message); }
    if (issues.some(Boolean)) notify(issues.filter(Boolean).join(" "));
    const requestedApp = new URLSearchParams(location.search).get('app');
    services.open(registry.has(requestedApp) ? requestedApp : "charset");
}

async function restoreDeployments(label, service) {
    try {
        const skipped = await service.restore();
        if (skipped) return "Skipped invalid " + label + " (" + skipped + ").";
    } catch (error) {
        return "Could not load deployed " + label + ". " + error.message;
    }
}

boot();
