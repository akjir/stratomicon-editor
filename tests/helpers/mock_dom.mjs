// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Stefan Stark

/**
 * Minimal Mock DOM and `ShellPluginContext` harness for `stratomicon-editor` Node tests.
 */

const WHITESPACE_SPLIT_PATTERN = /\s+/;

/**
 * Minimal DOMTokenList mock synchronized with its owning element's className.
 */
export class MockClassList {
    constructor(element) {
        this.element = element;
        this.tokens = new Set();
    }

    add(...names) {
        for (const name of names) {
            if (name) {
                this.tokens.add(name);
            }
        }
        this.sync();
    }

    contains(name) {
        return this.tokens.has(name);
    }

    remove(...names) {
        for (const name of names) {
            this.tokens.delete(name);
        }
        this.sync();
    }

    setFromString(rawClassName) {
        this.tokens = new Set(
            String(rawClassName ?? "")
                .split(WHITESPACE_SPLIT_PATTERN)
                .filter(Boolean)
        );
    }

    sync() {
        this.element._className = [...this.tokens].join(" ");
    }

    toggle(name, force) {
        const shouldAdd = force === undefined ? !this.tokens.has(name) : Boolean(force);
        if (shouldAdd) {
            this.tokens.add(name);
        } else {
            this.tokens.delete(name);
        }
        this.sync();
        return shouldAdd;
    }
}

/**
 * Minimal DOM Node base class supporting elements, text nodes, and fragments.
 */
export class MockNode {
    constructor(ownerDocument, nodeType, textValue = "") {
        this.ownerDocument = ownerDocument;
        this.nodeType = nodeType;
        this.parentNode = null;
        this.childNodes = [];
        this._textValue = textValue;
    }

    append(...nodes) {
        for (const node of nodes) {
            this.appendChild(node);
        }
    }

    appendChild(child) {
        if (typeof child === "string") {
            return this.appendChild(this.ownerDocument.createTextNode(child));
        }
        if (child.nodeType === 11) {
            for (const nested of [...child.childNodes]) {
                this.appendChild(nested);
            }
            return child;
        }
        if (child.parentNode) {
            child.parentNode.removeChild(child);
        }
        child.parentNode = this;
        this.childNodes.push(child);
        return child;
    }

    removeChild(child) {
        const index = this.childNodes.indexOf(child);
        if (index >= 0) {
            this.childNodes.splice(index, 1);
            child.parentNode = null;
        }
        return child;
    }

    replaceChildren(...nodes) {
        for (const existing of [...this.childNodes]) {
            existing.parentNode = null;
        }
        this.childNodes.length = 0;
        for (const node of nodes) {
            this.appendChild(node);
        }
    }

    get textContent() {
        if (this.nodeType === 3) {
            return this._textValue;
        }
        return this.childNodes.map((child) => child.textContent).join("");
    }

    set textContent(nextValue) {
        const normalized = String(nextValue ?? "");
        if (this.nodeType === 3) {
            this._textValue = normalized;
            return;
        }
        for (const existing of [...this.childNodes]) {
            existing.parentNode = null;
        }
        this.childNodes.length = 0;
        if (normalized.length > 0) {
            this.appendChild(this.ownerDocument.createTextNode(normalized));
        }
    }
}

/**
 * Minimal Mock HTML/SVG Element with event dispatch, attributes, and classList.
 */
export class MockElement extends MockNode {
    constructor(ownerDocument, tagName, namespaceUri = null) {
        super(ownerDocument, 1);
        this.tagName = String(tagName).toUpperCase();
        this.namespaceURI = namespaceUri;
        this._className = "";
        this.classList = new MockClassList(this);
        this.attributes = new Map();
        this.listeners = new Map();
        this.checked = false;
        this.value = "";
        this.type = "";
        this.min = "";
        this.max = "";
    }

    get className() {
        return this._className;
    }

    set className(nextClassName) {
        this._className = String(nextClassName ?? "");
        this.classList.setFromString(this._className);
    }

    get children() {
        return this.childNodes.filter((node) => node.nodeType === 1);
    }

    addEventListener(eventName, handler, options) {
        let bucket = this.listeners.get(eventName);
        if (!bucket) {
            bucket = new Set();
            this.listeners.set(eventName, bucket);
        }
        bucket.add(handler);
        if (options && typeof options === "object" && options.signal) {
            const signal = options.signal;
            if (signal.aborted) {
                bucket.delete(handler);
            } else {
                signal.addEventListener("abort", () => bucket.delete(handler), { once: true });
            }
        }
    }

    dispatchEvent(event) {
        const eventObject = {
            defaultPrevented: false,
            preventDefault() {
                this.defaultPrevented = true;
            },
            target: this,
            ...event,
        };
        const bucket = this.listeners.get(eventObject.type);
        if (bucket) {
            for (const handler of [...bucket]) {
                handler(eventObject);
            }
        }
        return !eventObject.defaultPrevented;
    }

    getAttribute(name) {
        if (name === "class") {
            return this._className;
        }
        return this.attributes.has(name) ? this.attributes.get(name) : null;
    }

    setAttribute(name, value) {
        const normalized = String(value);
        this.attributes.set(name, normalized);
        if (name === "class") {
            this.className = normalized;
        }
    }

    querySelectorAll(selector) {
        const results = [];
        const stack = [...this.children].reverse();
        while (stack.length > 0) {
            const current = stack.pop();
            const isClass = selector.startsWith(".") && current.classList.contains(selector.slice(1));
            const isTag = current.tagName.toLowerCase() === selector.toLowerCase();
            if (isClass || isTag) {
                results.push(current);
            }
            for (let index = current.children.length - 1; index >= 0; index -= 1) {
                stack.push(current.children[index]);
            }
        }
        return results;
    }
}

/**
 * Minimal Mock Document factory supporting safe DOM creation.
 */
export class MockDocument {
    constructor() {
        this.body = new MockElement(this, "body");
    }

    createDocumentFragment() {
        return new MockNode(this, 11);
    }

    createElement(tagName) {
        return new MockElement(this, tagName);
    }

    createElementNS(namespaceUri, tagName) {
        return new MockElement(this, tagName, namespaceUri);
    }

    createTextNode(textValue) {
        return new MockNode(this, 3, String(textValue ?? ""));
    }
}

/**
 * Creates a deterministic mocked `ShellPluginContext` for `stratomicon-editor` skeleton tests.
 * @param {object} [options] Optional initial config, vault path, and active viewport ID.
 */
export function createMockPluginContext(options = {}) {
    const documentObject = new MockDocument();
    const eventListeners = new Map();
    const registered = {
        ribbonActions: [],
        settingsSections: [],
        statusItems: [],
        viewports: [],
    };
    const logEntries = [];
    const configStore = new Map(Object.entries(options.initialConfig ?? {}));
    const viewportHosts = {
        left: documentObject.createElement("div"),
        right: documentObject.createElement("div"),
    };
    const viewportCleanups = { left: null, right: null };
    documentObject.body.append(viewportHosts.left, viewportHosts.right);

    let activeViewportId = options.initialActiveViewportId ?? "app-base:nom-workspace";
    let viewportSplit = false;
    let focusedPaneId = "left";
    let tabsState = null;

    const emitEvent = (eventName, payload) => {
        const bucket = eventListeners.get(eventName);
        if (!bucket) {
            return;
        }
        for (const handler of [...bucket]) {
            handler(payload);
        }
    };

    const runCleanup = (handle) => {
        if (typeof handle === "function") {
            handle();
        } else if (handle && typeof handle.dispose === "function") {
            handle.dispose();
        }
    };

    const mountPane = (viewport, paneId) => {
        runCleanup(viewportCleanups[paneId]);
        viewportCleanups[paneId] = null;
        viewportHosts[paneId].replaceChildren();
        viewportCleanups[paneId] =
            viewport.mount(Object.freeze({ container: viewportHosts[paneId], paneId })) ?? null;
    };

    const unmountPane = (paneId) => {
        runCleanup(viewportCleanups[paneId]);
        viewportCleanups[paneId] = null;
        viewportHosts[paneId].replaceChildren();
    };

    const isOwner = () => registered.viewports.some((entry) => entry.id === activeViewportId);

    const shell = {
        activatePanelView() {
            return isOwner();
        },
        activateViewport(viewportId) {
            const target = registered.viewports.find((entry) => entry.id === viewportId) ?? null;
            unmountPane("right");
            unmountPane("left");
            viewportSplit = false;
            focusedPaneId = "left";
            tabsState = null;
            activeViewportId = viewportId;
            if (target) {
                mountPane(target, "left");
            }
            emitEvent("viewport:changed", {
                focusedPaneId,
                split: viewportSplit,
                viewportId,
            });
            return Boolean(target);
        },
        closeSettings() {},
        createIcon(iconName, extraClass = "") {
            const icon = documentObject.createElement("span");
            icon.className = `mock-icon ${extraClass}`.trim();
            icon.setAttribute("data-icon", iconName);
            return icon;
        },
        emit() {
            throw new Error("Reserved event emission should not be called by plugin.");
        },
        getActivePanelViewId() {
            return null;
        },
        getActiveViewportId() {
            return activeViewportId;
        },
        getFocusedViewportPane() {
            return focusedPaneId;
        },
        getTheme() {
            return "dark";
        },
        getVaultSnapshot() {
            return {
                documents: [],
                files: [],
                folders: [],
                stats: {
                    blockCount: 0,
                    brokenLinkCount: 0,
                    documentCount: 0,
                    linkCount: 0,
                    templateCount: 0,
                },
                vaultPath: options.vaultPath ?? "/home/stefan/Vault",
            };
        },
        isModalOpen() {
            return false;
        },
        isViewportSplit() {
            return viewportSplit;
        },
        on(eventName, handler) {
            let bucket = eventListeners.get(eventName);
            if (!bucket) {
                bucket = new Set();
                eventListeners.set(eventName, bucket);
            }
            bucket.add(handler);
            return () => bucket.delete(handler);
        },
        openSettings() {},
        registerPanelFooter() {
            return () => {};
        },
        registerPanelView() {
            return () => {};
        },
        registerRibbonAction(spec) {
            registered.ribbonActions.push(spec);
            return () => {
                const index = registered.ribbonActions.indexOf(spec);
                if (index >= 0) {
                    registered.ribbonActions.splice(index, 1);
                }
            };
        },
        registerSettingsSection(spec) {
            registered.settingsSections.push(spec);
            return () => {
                const index = registered.settingsSections.indexOf(spec);
                if (index >= 0) {
                    registered.settingsSections.splice(index, 1);
                }
            };
        },
        registerStatusItem(spec) {
            registered.statusItems.push(spec);
            return () => {
                const index = registered.statusItems.indexOf(spec);
                if (index >= 0) {
                    registered.statusItems.splice(index, 1);
                }
            };
        },
        registerTitlebarItem() {
            return () => {};
        },
        registerViewport(spec) {
            registered.viewports.push(spec);
            return () => {
                const index = registered.viewports.indexOf(spec);
                if (index >= 0) {
                    registered.viewports.splice(index, 1);
                }
            };
        },
        setPanelOpen() {},
        setStatus() {
            if (!isOwner()) {
                throw new Error("Non-owner plugin called setStatus while inactive.");
            }
        },
        setTabsState(nextTabsState) {
            if (!isOwner()) {
                throw new Error("Non-owner plugin called setTabsState while inactive.");
            }
            tabsState = nextTabsState;
        },
        setTitlebarTitle() {},
        showContextMenu() {
            if (!isOwner()) {
                throw new Error("Non-owner plugin called showContextMenu while inactive.");
            }
        },
    };

    const config = Object.freeze({
        async get() {
            return Object.fromEntries(configStore.entries());
        },
        async removeOption(key) {
            configStore.delete(key);
        },
        async setOption(key, value) {
            configStore.set(key, value);
        },
    });

    const log = Object.freeze({
        async debug(event, fields = {}) {
            logEntries.push({ event, fields, level: "debug" });
        },
        async error(event, fields = {}) {
            logEntries.push({ event, fields, level: "error" });
        },
        async event(level, event, fields = {}) {
            logEntries.push({ event, fields, level });
        },
        async info(event, fields = {}) {
            logEntries.push({ event, fields, level: "info" });
        },
        async warn(event, fields = {}) {
            logEntries.push({ event, fields, level: "warn" });
        },
    });

    const context = Object.freeze({
        config,
        documentObject,
        log,
        plugin: {
            active: true,
            enabled: true,
            id: "stratomicon-editor",
            name: "Stratomicon editor",
            origin: "external",
            permissions: ["config:read", "config:write", "file:read", "file:write"],
            required: false,
            riskLevel: "medium",
            status: "active",
            version: "0.1.0",
        },
        shell,
        transport: Object.freeze({
            call: async () => null,
            kind: "mock",
            resolvePluginAssetUrl: () => null,
        }),
    });

    return {
        configStore,
        context,
        emitEvent,
        getTabsState: () => tabsState,
        logEntries,
        registered,
        viewportHosts,
    };
}
