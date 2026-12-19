// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Stefan Stark

/**
 * Minimal App Shell UI skeleton entrypoint for `stratomicon-editor`.
 * Registers Ribbon, splittable tabbed Viewport, Status bar, and Settings surfaces.
 */

const CONFIG_SCOPE = Object.freeze({ kind: "plugin", name: "stratomicon-editor" });
const DEFAULT_CONFIG = Object.freeze({
    lineNumbers: true,
    tabSize: 4,
    wordWrap: false,
});
const MAX_TAB_SIZE = 8;
const MIN_TAB_SIZE = 2;
const PLUGIN_ID = "stratomicon-editor";
const RIBBON_ACTION_ID = "editor-ribbon";
const SETTINGS_SECTION_ID = "editor-settings";
const STATUS_ITEM_ID = "editor-status";
const VIEWPORT_ID = "stratomicon-editor:editor-workspace";
const WORKSPACE_TAB_ID = "editor-welcome";

/**
 * Activates the `stratomicon-editor` skeleton plugin inside Stratomicon's App Shell.
 * @param {ShellPluginContext} context Frozen host-supplied plugin activation context.
 * @returns {Promise<{ dispose: () => void }>}
 */
export async function activate(context) {
    const documentObject = context.documentObject ?? globalThis.document;
    const shell = context.shell;
    const pluginId = typeof context.plugin?.id === "string" ? context.plugin.id : PLUGIN_ID;
    const lifecycleController = new AbortController();
    const disposers = [];
    const state = createInitialState(shell);

    const renderAll = () => {
        if (lifecycleController.signal.aborted) {
            return;
        }
        renderAllSurfaces(state);
        syncTabsState(shell, state);
    };

    const updateOption = (key, value) =>
        persistConfigOption(context, state, key, value, lifecycleController.signal, renderAll);

    const dispose = () => {
        lifecycleController.abort();
        for (const cleanup of [...state.mountCleanups]) {
            cleanup();
        }
        state.mountCleanups.clear();
        state.panes.left = null;
        state.panes.right = null;
        state.settingsRefs = null;
        state.statusNode = null;
        for (const disposeEntry of disposers) {
            disposeEntry();
        }
        disposers.length = 0;
    };

    registerShellSurfaces(shell, documentObject, state, updateOption, disposers);
    subscribeShellEvents(shell, context, state, lifecycleController.signal, renderAll, disposers);

    await loadConfig(context, state, lifecycleController.signal);
    renderAll();

    if (!lifecycleController.signal.aborted && typeof context.log?.info === "function") {
        await context.log
            .info("editor.activated", {
                plugin_id: pluginId,
                tab_size: state.config.tabSize,
            })
            .catch(() => {});
    }

    return { dispose };
}

/**
 * Normalizes untrusted configuration payloads into validated `stratomicon-editor` options.
 * @param {unknown} rawConfig Raw configuration payload from `context.config.get()`.
 * @returns {{ lineNumbers: boolean, tabSize: number, wordWrap: boolean }}
 */
export function normalizeEditorConfig(rawConfig) {
    const record = extractOptionRecord(rawConfig);
    const rawTabSize = Object.hasOwn(record, "tab_size") ? record.tab_size : DEFAULT_CONFIG.tabSize;
    const parsedTabSize = typeof rawTabSize === "number" ? rawTabSize : Number.NaN;
    const tabSize =
        Number.isSafeInteger(parsedTabSize) &&
        parsedTabSize >= MIN_TAB_SIZE &&
        parsedTabSize <= MAX_TAB_SIZE
            ? parsedTabSize
            : DEFAULT_CONFIG.tabSize;

    const lineNumbers =
        Object.hasOwn(record, "line_numbers") && typeof record.line_numbers === "boolean"
            ? record.line_numbers
            : DEFAULT_CONFIG.lineNumbers;
    const wordWrap =
        Object.hasOwn(record, "word_wrap") && typeof record.word_wrap === "boolean"
            ? record.word_wrap
            : DEFAULT_CONFIG.wordWrap;

    return { lineNumbers, tabSize, wordWrap };
}

/**
 * Builds the minimal safe-DOM skeleton element tree for one editor Viewport pane.
 * @param {Document} documentObject DOM document factory.
 * @param {ViewportPaneId} paneId Mounted pane identifier.
 * @returns {{ meta: HTMLElement, root: HTMLElement, title: HTMLElement }}
 */
function buildPaneElement(documentObject, paneId) {
    const root = documentObject.createElement("section");
    root.className = "se-pane";
    root.setAttribute("data-se-pane", paneId);

    const card = documentObject.createElement("div");
    card.className = "se-placeholder-card";

    const title = documentObject.createElement("h2");
    title.className = "se-placeholder-title";
    title.textContent = "Stratomicon editor";

    const body = documentObject.createElement("p");
    body.className = "se-placeholder-body";
    body.textContent = "Minimal plugin skeleton ready for editor buffer and language integration.";

    const meta = documentObject.createElement("p");
    meta.className = "se-placeholder-meta";

    card.append(title, body, meta);
    root.append(card);
    return { meta, root, title };
}

/**
 * Builds the minimal Settings card DOM for `stratomicon-editor`.
 * @param {Document} documentObject DOM document factory.
 * @param {(key: string, value: ConfigValue) => Promise<void>} updateOption Option setter.
 * @param {AbortSignal} signal Mount lifecycle abort signal.
 * @returns {{
 *   lineNumbersCheckbox: HTMLInputElement,
 *   root: HTMLElement,
 *   tabSizeInput: HTMLInputElement,
 *   wordWrapCheckbox: HTMLInputElement,
 * }}
 */
function buildSettingsElement(documentObject, updateOption, signal) {
    const root = documentObject.createElement("div");
    root.className = "se-settings";

    const tabSizeRow = documentObject.createElement("label");
    tabSizeRow.className = "se-setting-row";
    const tabSizeLabel = documentObject.createElement("span");
    tabSizeLabel.textContent = "Tab size";
    const tabSizeInput = documentObject.createElement("input");
    tabSizeInput.type = "number";
    tabSizeInput.min = String(MIN_TAB_SIZE);
    tabSizeInput.max = String(MAX_TAB_SIZE);
    tabSizeInput.className = "se-input";
    tabSizeInput.addEventListener(
        "change",
        () => {
            const parsed = Number.parseInt(tabSizeInput.value, 10);
            if (Number.isSafeInteger(parsed) && parsed >= MIN_TAB_SIZE && parsed <= MAX_TAB_SIZE) {
                void updateOption("tab_size", parsed);
            }
        },
        { signal }
    );
    tabSizeRow.append(tabSizeLabel, tabSizeInput);

    const wordWrapCheckbox = createCheckboxRow(
        documentObject,
        "Word wrap",
        (checked) => void updateOption("word_wrap", checked),
        signal
    );
    const lineNumbersCheckbox = createCheckboxRow(
        documentObject,
        "Line numbers",
        (checked) => void updateOption("line_numbers", checked),
        signal
    );

    root.append(tabSizeRow, wordWrapCheckbox.row, lineNumbersCheckbox.row);
    return {
        lineNumbersCheckbox: lineNumbersCheckbox.input,
        root,
        tabSizeInput,
        wordWrapCheckbox: wordWrapCheckbox.input,
    };
}

/**
 * Builds a labeled checkbox row for the plugin Settings section.
 * @param {Document} documentObject DOM document factory.
 * @param {string} labelText Sentence-case setting label.
 * @param {(checked: boolean) => void} onChange Change handler.
 * @param {AbortSignal} signal Mount lifecycle abort signal.
 * @returns {{ input: HTMLInputElement, row: HTMLElement }}
 */
function createCheckboxRow(documentObject, labelText, onChange, signal) {
    const row = documentObject.createElement("label");
    row.className = "se-setting-row";
    const label = documentObject.createElement("span");
    label.textContent = labelText;
    const input = documentObject.createElement("input");
    input.type = "checkbox";
    input.addEventListener("change", () => onChange(Boolean(input.checked)), { signal });
    row.append(label, input);
    return { input, row };
}

/**
 * Creates the initial runtime state container for the editor skeleton.
 * @param {ShellPluginApi} shell Host App Shell API.
 * @returns {{
 *   config: { lineNumbers: boolean, tabSize: number, wordWrap: boolean },
 *   configEpoch: number,
 *   focusedPaneId: ViewportPaneId,
 *   mountCleanups: Set<() => void>,
 *   panes: { left: { meta: HTMLElement, root: HTMLElement, title: HTMLElement } | null, right: { meta: HTMLElement, root: HTMLElement, title: HTMLElement } | null },
 *   settingsRefs: { lineNumbersCheckbox: HTMLInputElement, root: HTMLElement, tabSizeInput: HTMLInputElement, wordWrapCheckbox: HTMLInputElement } | null,
 *   statusNode: HTMLElement | null,
 *   vaultPath: string,
 * }}
 */
function createInitialState(shell) {
    const snapshot = typeof shell.getVaultSnapshot === "function" ? shell.getVaultSnapshot() : null;
    return {
        config: { ...DEFAULT_CONFIG },
        configEpoch: 0,
        focusedPaneId: "left",
        mountCleanups: new Set(),
        panes: { left: null, right: null },
        settingsRefs: null,
        statusNode: null,
        vaultPath: typeof snapshot?.vaultPath === "string" ? snapshot.vaultPath : "",
    };
}

/**
 * Extracts a plain option record from a host `config.get()` response without prototype traversal.
 * @param {unknown} rawConfig Raw host config payload.
 * @returns {Record<string, unknown>}
 */
function extractOptionRecord(rawConfig) {
    if (!rawConfig || typeof rawConfig !== "object") {
        return {};
    }
    const candidate = /** @type {Record<string, unknown>} */ (rawConfig);
    if (Object.hasOwn(candidate, "options") && candidate.options && typeof candidate.options === "object") {
        return /** @type {Record<string, unknown>} */ (candidate.options);
    }
    if (Object.hasOwn(candidate, "values") && candidate.values && typeof candidate.values === "object") {
        return /** @type {Record<string, unknown>} */ (candidate.values);
    }
    return candidate;
}

/**
 * Loads plugin configuration options from the host into `state.config` with epoch and abort guards.
 * @param {ShellPluginContext} context Plugin activation context.
 * @param {ReturnType<typeof createInitialState>} state Runtime plugin state.
 * @param {AbortSignal} signal Lifecycle abort signal.
 * @returns {Promise<void>}
 */
async function loadConfig(context, state, signal) {
    if (typeof context.config?.get !== "function") {
        state.config = { ...DEFAULT_CONFIG };
        return;
    }
    state.configEpoch += 1;
    const currentEpoch = state.configEpoch;
    try {
        const rawConfig = await context.config.get(CONFIG_SCOPE, null);
        if (signal.aborted || state.configEpoch !== currentEpoch) {
            return;
        }
        state.config = normalizeEditorConfig(rawConfig);
    } catch (error) {
        if (!signal.aborted && typeof context.log?.warn === "function") {
            await context.log
                .warn("editor.config_load_failed", {
                    reason: error instanceof Error ? error.message : "unknown_error",
                })
                .catch(() => {});
        }
    }
}

/**
 * Mounts the plugin Settings card and registers cleanup.
 * @param {HTMLElement} container Host settings container.
 * @param {Document} documentObject DOM document factory.
 * @param {ReturnType<typeof createInitialState>} state Runtime plugin state.
 * @param {(key: string, value: ConfigValue) => Promise<void>} updateOption Option persistence handler.
 * @returns {() => void}
 */
function mountSettingsSurface(container, documentObject, state, updateOption) {
    const viewController = new AbortController();
    const refs = buildSettingsElement(documentObject, updateOption, viewController.signal);
    container.replaceChildren(refs.root);
    state.settingsRefs = refs;
    renderSettings(refs, state);

    return trackMountCleanup(state, () => {
        viewController.abort();
        if (state.settingsRefs === refs) {
            state.settingsRefs = null;
        }
        container.replaceChildren();
    });
}

/**
 * Mounts the Status bar badge and registers cleanup.
 * @param {HTMLElement} container Host status bar container.
 * @param {Document} documentObject DOM document factory.
 * @param {ReturnType<typeof createInitialState>} state Runtime plugin state.
 * @returns {() => void}
 */
function mountStatusSurface(container, documentObject, state) {
    const badge = documentObject.createElement("span");
    badge.className = "se-status-text";
    container.replaceChildren(badge);
    state.statusNode = badge;
    renderStatus(state);

    return trackMountCleanup(state, () => {
        if (state.statusNode === badge) {
            state.statusNode = null;
        }
        container.replaceChildren();
    });
}

/**
 * Mounts one Viewport pane (`left` or `right`) and publishes shell tab state while active.
 * @param {Readonly<ShellViewportPaneMountContext> | HTMLElement} mountContext Shell mount context.
 * @param {Document} documentObject DOM document factory.
 * @param {ShellPluginApi} shell Host App Shell API.
 * @param {ReturnType<typeof createInitialState>} state Runtime plugin state.
 * @returns {() => void}
 */
function mountViewportPaneSurface(mountContext, documentObject, shell, state) {
    const isModernContext =
        mountContext && typeof mountContext === "object" && "container" in mountContext;
    const container = /** @type {HTMLElement} */ (
        isModernContext ? mountContext.container : mountContext
    );
    const paneId = /** @type {ViewportPaneId} */ (
        isModernContext && mountContext.paneId === "right" ? "right" : "left"
    );

    const refs = buildPaneElement(documentObject, paneId);
    container.replaceChildren(refs.root);
    state.panes[paneId] = refs;
    renderPane(refs, paneId, state);
    syncTabsState(shell, state);

    return trackMountCleanup(state, () => {
        if (state.panes[paneId] === refs) {
            state.panes[paneId] = null;
        }
        container.replaceChildren();
    });
}

/**
 * Persists a single editor config option and re-renders mounted surfaces on completion.
 * @param {ShellPluginContext} context Plugin activation context.
 * @param {ReturnType<typeof createInitialState>} state Runtime plugin state.
 * @param {string} key Configuration option key.
 * @param {ConfigValue} value New configuration value.
 * @param {AbortSignal} signal Lifecycle abort signal.
 * @param {() => void} renderAll Full render callback.
 * @returns {Promise<void>}
 */
async function persistConfigOption(context, state, key, value, signal, renderAll) {
    if (signal.aborted || typeof context.config?.setOption !== "function") {
        return;
    }
    try {
        await context.config.setOption(key, value, CONFIG_SCOPE);
        if (signal.aborted) {
            return;
        }
        const nextRaw = {
            line_numbers: state.config.lineNumbers,
            tab_size: state.config.tabSize,
            word_wrap: state.config.wordWrap,
            [key]: value,
        };
        state.config = normalizeEditorConfig(nextRaw);
        renderAll();
    } catch (error) {
        if (!signal.aborted && typeof context.log?.warn === "function") {
            await context.log
                .warn("editor.config_save_failed", {
                    key,
                    reason: error instanceof Error ? error.message : "unknown_error",
                })
                .catch(() => {});
        }
    }
}

/**
 * Registers the four baseline App Shell contributions (`ribbon`, `viewport`, `status_bar`, `settings`).
 * @param {ShellPluginApi} shell Host App Shell API.
 * @param {Document} documentObject DOM document factory.
 * @param {ReturnType<typeof createInitialState>} state Runtime plugin state.
 * @param {(key: string, value: ConfigValue) => Promise<void>} updateOption Option persistence handler.
 * @param {Array<() => void>} disposers Collected plugin disposers.
 */
function registerShellSurfaces(shell, documentObject, state, updateOption, disposers) {
    disposers.push(
        shell.registerRibbonAction({
            icon: "code",
            id: RIBBON_ACTION_ID,
            isActive: () => shell.getActiveViewportId() === VIEWPORT_ID,
            onClick: () => {
                shell.activateViewport(VIEWPORT_ID);
            },
            order: 40,
            title: "Editor",
            tooltip: "Open Stratomicon editor",
        }),
        shell.registerViewport({
            default: false,
            id: VIEWPORT_ID,
            mount(mountContext) {
                return mountViewportPaneSurface(mountContext, documentObject, shell, state);
            },
            onFocusPane(paneId) {
                state.focusedPaneId = paneId;
                renderAllSurfaces(state);
            },
            order: 40,
            splittable: true,
            tabs: true,
            title: "Stratomicon editor",
        }),
        shell.registerStatusItem({
            align: "right",
            id: STATUS_ITEM_ID,
            mount(container) {
                return mountStatusSurface(container, documentObject, state);
            },
            order: 45,
        }),
        shell.registerSettingsSection({
            id: SETTINGS_SECTION_ID,
            mount(container) {
                return mountSettingsSurface(container, documentObject, state, updateOption);
            },
            order: 45,
            title: "Stratomicon editor",
        })
    );
}

/**
 * Re-renders all currently mounted plugin surfaces.
 * @param {ReturnType<typeof createInitialState>} state Runtime plugin state.
 */
function renderAllSurfaces(state) {
    if (state.panes.left) {
        renderPane(state.panes.left, "left", state);
    }
    if (state.panes.right) {
        renderPane(state.panes.right, "right", state);
    }
    if (state.settingsRefs) {
        renderSettings(state.settingsRefs, state);
    }
    renderStatus(state);
}

/**
 * Renders the placeholder metadata and focus class for a mounted Viewport pane.
 * @param {{ meta: HTMLElement, root: HTMLElement, title: HTMLElement }} refs Pane DOM refs.
 * @param {ViewportPaneId} paneId Pane identifier.
 * @param {ReturnType<typeof createInitialState>} state Runtime plugin state.
 */
function renderPane(refs, paneId, state) {
    refs.root.classList.toggle("se-pane-focused", state.focusedPaneId === paneId);
    const wrapLabel = state.config.wordWrap ? "Wrap on" : "Wrap off";
    const gutterLabel = state.config.lineNumbers ? "Line numbers on" : "Line numbers off";
    refs.meta.textContent = `Spaces: ${state.config.tabSize} | ${wrapLabel} | ${gutterLabel}`;
}

/**
 * Synchronizes Settings form inputs with `state.config`.
 * @param {{
 *   lineNumbersCheckbox: HTMLInputElement,
 *   root: HTMLElement,
 *   tabSizeInput: HTMLInputElement,
 *   wordWrapCheckbox: HTMLInputElement,
 * }} refs Settings DOM refs.
 * @param {ReturnType<typeof createInitialState>} state Runtime plugin state.
 */
function renderSettings(refs, state) {
    refs.tabSizeInput.value = String(state.config.tabSize);
    refs.wordWrapCheckbox.checked = state.config.wordWrap;
    refs.lineNumbersCheckbox.checked = state.config.lineNumbers;
}

/**
 * Updates the Status bar summary badge.
 * @param {ReturnType<typeof createInitialState>} state Runtime plugin state.
 */
function renderStatus(state) {
    if (!state.statusNode) {
        return;
    }
    state.statusNode.textContent = `Editor: Spaces ${state.config.tabSize}`;
}

/**
 * Subscribes to Core and App Shell lifecycle events.
 * @param {ShellPluginApi} shell Host App Shell API.
 * @param {ShellPluginContext} context Plugin activation context.
 * @param {ReturnType<typeof createInitialState>} state Runtime plugin state.
 * @param {AbortSignal} signal Lifecycle abort signal.
 * @param {() => void} renderAll Full render callback.
 * @param {Array<() => void>} disposers Collected plugin disposers.
 */
function subscribeShellEvents(shell, context, state, signal, renderAll, disposers) {
    disposers.push(
        shell.on("viewport:changed", () => {
            if (!signal.aborted) {
                syncTabsState(shell, state);
            }
        }),
        shell.on("core:config:changed", () => {
            void loadConfig(context, state, signal)
                .then(() => {
                    if (!signal.aborted) {
                        renderAll();
                    }
                })
                .catch(() => {});
        }),
        shell.on("core:vault:opened", () => {
            const snapshot = typeof shell.getVaultSnapshot === "function" ? shell.getVaultSnapshot() : null;
            state.vaultPath = typeof snapshot?.vaultPath === "string" ? snapshot.vaultPath : "";
            renderAll();
        }),
        shell.on("core:vault:closed", () => {
            state.vaultPath = "";
            renderAll();
        })
    );
}

/**
 * Publishes the minimal Shell tab state strictly while `stratomicon-editor` owns the active Viewport.
 * @param {ShellPluginApi} shell Host App Shell API.
 * @param {ReturnType<typeof createInitialState>} state Runtime plugin state.
 */
function syncTabsState(shell, state) {
    if (shell.getActiveViewportId() !== VIEWPORT_ID || typeof shell.setTabsState !== "function") {
        return;
    }
    const isSplit = typeof shell.isViewportSplit === "function" && shell.isViewportSplit();
    shell.setTabsState({
        panes: {
            left: {
                activeTabId: WORKSPACE_TAB_ID,
                tabs: [
                    {
                        closable: false,
                        icon: "code",
                        id: WORKSPACE_TAB_ID,
                        title: "Editor",
                        tooltip: state.vaultPath || "Stratomicon editor",
                    },
                ],
            },
            right: isSplit
                ? {
                      activeTabId: `${WORKSPACE_TAB_ID}-right`,
                      tabs: [
                          {
                              closable: false,
                              icon: "code",
                              id: `${WORKSPACE_TAB_ID}-right`,
                              title: "Editor",
                              tooltip: state.vaultPath || "Stratomicon editor",
                          },
                      ],
                  }
                : null,
        },
    });
}

/**
 * Registers an idempotent mount cleanup callback for guaranteed teardown on `dispose()`.
 * @param {ReturnType<typeof createInitialState>} state Runtime plugin state.
 * @param {() => void} cleanup Surface cleanup callback.
 * @returns {() => void}
 */
function trackMountCleanup(state, cleanup) {
    let disposed = false;
    const wrapped = () => {
        if (disposed) {
            return;
        }
        disposed = true;
        state.mountCleanups.delete(wrapped);
        cleanup();
    };
    state.mountCleanups.add(wrapped);
    return wrapped;
}
