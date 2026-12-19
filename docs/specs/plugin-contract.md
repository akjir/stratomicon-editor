# Stratomicon Editor Plugin Contract (v0.1.0)

This specification defines the baseline `0.1.0` manifest, configuration ruleset, and App Shell UI skeleton contract of `stratomicon-editor`. Upstream host contracts live in Stratomicon's `STRAT-PLUGIN 0.3.0`, `STRAT-RULESET 0.5.0`, `STRAT-CONFIG 0.8.0`, and `UI Framework 0.1.0`.

## 1. Manifest Contract (`plugin.nom`)

- Base framing: `NOM 1.0.0`, root entity `plugin`, `plugin_spec 0.3.0`.
- Identity and provenance: `id stratomicon-editor`, `name "Stratomicon editor"`, `version 0.1.0`, `origin external`.
- Forbidden Core-only declarations: MUST NOT declare `required true`, `ribbon_bottom`, `log:read`, or `log:manage`.
- Zero WASM: Omits any `wasm` block and `wasm:execute` permission.
- Permissions: `config:read`, `config:write`, `file:read`, `file:write`.
- UI entry: `ui/stratomicon-editor.js` with scoped stylesheet `ui/stratomicon-editor.css` (omits `ui.tag_name`).
- Declared UI slots:
  - `editor-ribbon` (`ribbon`, icon `code`, order `40`)
  - `editor-workspace` (`viewport`, `tabs true`, `default false`, order `40`)
  - `editor-status` (`status_bar`, `align right`, order `45`)
  - `editor-settings` (`settings`, order `45`)
- Declarative config ruleset: `ruleset_file` targeting `rulesets/config.nom`, `config_section` declaring `section config` with `tier_policy portable`.

## 2. Configuration Schema (`rulesets/config.nom`)

`stratomicon-editor_config` (applying to `config` with `unknown_fields reject`) defines:

| Field | Type | Allowed Values / Bounds | Default | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `tab_size` | `int` | `2..=8` | `4` | Visual tab width in spaces. |
| `word_wrap` | `bool` | `true`, `false` | `false` | Wrap long lines within viewport width. |
| `line_numbers` | `bool` | `true`, `false` | `true` | Display line numbers in the editor gutter. |

## 3. App Shell Skeleton Behavior

- **Viewport (`stratomicon-editor:editor-workspace`):** Registers `{ tabs: true, splittable: true, default: false, mount({ container, paneId }), onFocusPane(paneId) }` and publishes `ShellTabsState` strictly while owning the active Viewport.
- **Status bar (`editor-status`):** Displays the active indentation summary (`Editor: Spaces <N>`).
- **Settings (`editor-settings`):** Exposes `Tab size`, `Word wrap`, and `Line numbers` controls backed by `context.config.setOption()`.
- **Safety and Teardown:** Uses safe DOM construction exclusively (`createElement`, `textContent`, `replaceChildren`), validates config records with `Object.hasOwn`, and aborts `AbortController`, unmounts surfaces, and invokes every Shell disposer on `dispose()`.
