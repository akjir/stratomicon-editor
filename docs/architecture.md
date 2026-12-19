# Stratomicon Editor Architecture

This document describes the foundational skeleton architecture of `stratomicon-editor` (`0.1.0`), its pure vanilla ES-module UI entrypoint, its Stratomicon App Shell integration, packaging layout, and open design boundaries.

## 1. Purpose and Desktop Scope

`stratomicon-editor` is an external (`origin external`) desktop code and text editor plugin for Stratomicon on Windows and Linux.

- **Pure vanilla ES modules:** Ships as an inspectable `STRAT-PLUGIN 0.3.0` package with zero WASM binary overhead, zero runtime npm dependencies, and zero frontend build step.
- **Minimal App Shell integration:** Registers `ribbon`, splittable tabbed `viewport` (`default: false`), `status_bar`, and `settings` surfaces via `activate(context)` returning `{ dispose() }`.
- **Host-mediated boundaries:** Reads and persists declarative configuration strictly through `context.config` and emits diagnostics through `context.log`. Direct `fetch()`, `EventSource`, `window.__TAURI__`, and OS I/O remain forbidden.

## 2. Host-Mediated Data and UI Flow

```mermaid
flowchart LR
    Shell["Stratomicon App Shell"] -->|"activate(context)"| Entry["ui/stratomicon-editor.js"]
    Entry -->|"get / setOption"| Config["context.config"]
    Entry -->|"info / warn"| Log["context.log"]
    Entry -->|"register* / setTabsState"| Surfaces["Ribbon, Viewport, Status bar, Settings"]
```

## 3. Unidirectional Module DAG

Zero circular ES-module imports exist across `ui/` (enforced automatically by `scripts/check-rules.py`):

- Layer 0: `ui/stratomicon-editor.js`.

## 4. Packaging Parity

Runtime files sit at repository root (`plugin.nom`, `rulesets/config.nom`, `ui/stratomicon-editor.js`, `ui/stratomicon-editor.css`). `./scripts/pack-plugin.sh` builds a deterministic `.nomp` archive (`dist/plugins/stratomicon-editor-0.1.0.nomp`) excluding `docs/`, `scripts/`, `tests/`, `types/`, `dist/`, `AGENTS.md`, hidden dot-entries (`.agents/`, `.github/`), and `*.nomp`. Unpacked directory and `.nomp` archive produce identical `stratomicon-plugin-sha256-v1` digests.

## 5. Open Design Boundaries

- **Buffer and editing engine:** Selection of the text buffer, syntax highlighting, and rendering engine remains open pending user confirmation.
- **File routing and desktop host permissions:** `file_handler` declarations and optional `system_fs:*` permissions beyond Vault files remain deferred until scope is confirmed.
- **Additional Shell panels and tooling:** `left_panel`, `right_panel`, `bottom_panel`, diff views, and `LSP` integrations remain deferred.
