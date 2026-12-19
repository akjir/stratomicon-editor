// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Stefan Stark

import assert from "node:assert/strict";
import test from "node:test";

import { activate, normalizeEditorConfig } from "../ui/stratomicon-editor.js";
import { createMockPluginContext } from "./helpers/mock_dom.mjs";

async function flushMicrotasks() {
    await new Promise((resolve) => setTimeout(resolve, 0));
}

test("normalizeEditorConfig enforces bounds and resists prototype pollution", () => {
    const defaults = normalizeEditorConfig(null);
    assert.deepEqual(defaults, { lineNumbers: true, tabSize: 4, wordWrap: false });

    const outOfBounds = normalizeEditorConfig({
        line_numbers: "yes",
        tab_size: 99,
        word_wrap: 1,
    });
    assert.deepEqual(outOfBounds, { lineNumbers: true, tabSize: 4, wordWrap: false });

    const inherited = Object.create({ line_numbers: false, tab_size: 2, word_wrap: true });
    assert.deepEqual(normalizeEditorConfig(inherited), {
        lineNumbers: true,
        tabSize: 4,
        wordWrap: false,
    });

    const valid = normalizeEditorConfig({
        options: { line_numbers: false, tab_size: 2, word_wrap: true },
    });
    assert.deepEqual(valid, { lineNumbers: false, tabSize: 2, wordWrap: true });
});

test("activate registers all four skeleton Shell surfaces, respects ownership, and disposes cleanly", async () => {
    const harness = createMockPluginContext({
        initialConfig: { line_numbers: true, tab_size: 2, word_wrap: true },
        vaultPath: "<img onerror=alert(1)>/vault",
    });

    const handle = await activate(harness.context);
    assert.equal(harness.registered.ribbonActions.length, 1);
    assert.equal(harness.registered.viewports.length, 1);
    assert.equal(harness.registered.viewports[0].default, false);
    assert.equal(harness.registered.viewports[0].tabs, true);
    assert.equal(harness.registered.viewports[0].splittable, true);
    assert.equal(harness.registered.statusItems.length, 1);
    assert.equal(harness.registered.settingsSections.length, 1);
    assert.equal(harness.getTabsState(), null, "inactive plugin must not publish shell tabs");

    const statusHost = harness.context.documentObject.createElement("div");
    const settingsHost = harness.context.documentObject.createElement("div");
    harness.registered.statusItems[0].mount(statusHost);
    harness.registered.settingsSections[0].mount(settingsHost);
    assert.equal(statusHost.textContent, "Editor: Spaces 2");

    harness.registered.ribbonActions[0].onClick();
    const tabsState = harness.getTabsState();
    assert.ok(tabsState && tabsState.panes.left.tabs.length === 1);
    assert.equal(tabsState.panes.left.tabs[0].tooltip, "<img onerror=alert(1)>/vault");
    assert.ok(harness.viewportHosts.left.textContent.includes("Spaces: 2"));
    assert.ok(harness.viewportHosts.left.textContent.includes("Wrap on"));

    const inputs = settingsHost.querySelectorAll("input");
    assert.equal(inputs.length, 3);
    inputs[0].value = "8";
    inputs[0].dispatchEvent({ type: "change" });
    await flushMicrotasks();
    assert.equal(harness.configStore.get("tab_size"), 8);
    assert.equal(statusHost.textContent, "Editor: Spaces 8");

    assert.ok(
        harness.logEntries.some((entry) => entry.event === "editor.activated"),
        "activation must log structured event"
    );

    handle.dispose();
    assert.equal(harness.registered.ribbonActions.length, 0);
    assert.equal(harness.registered.viewports.length, 0);
    assert.equal(harness.registered.statusItems.length, 0);
    assert.equal(harness.registered.settingsSections.length, 0);
    assert.equal(statusHost.childNodes.length, 0);
    assert.equal(settingsHost.childNodes.length, 0);
    assert.equal(harness.viewportHosts.left.childNodes.length, 0);
});
