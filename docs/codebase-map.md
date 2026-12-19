# Stratomicon Editor Codebase Map

Quick-orientation index for documentation, runtime package files, scripts, CI, and tests. Keep synchronized when adding or moving modules.

## 1. Documentation (`docs/`)

- `docs/architecture.md`: Foundational architecture, App Shell flow, DAG, packaging parity, and open design boundaries.
- `docs/codebase-map.md`: This file.
- `docs/specs/plugin-contract.md`: Normative `0.1.0` contract for `plugin.nom`, `rulesets/config.nom`, and App Shell skeleton slots.
- `docs/guides/development.md`: Testing, `.nomp` packaging, local Stratomicon installation, and manual verification walkthrough.

## 2. Runtime Package Root

- `plugin.nom`: `NOM Base 1.0.0` / `STRAT-PLUGIN 0.3.0` external plugin manifest (`id stratomicon-editor`, `version 0.1.0`, `origin external`, zero WASM, 4 UI slots).
- `rulesets/config.nom`: `STRAT-RULESET 0.5.0` schema for `stratomicon-editor_config` (`tab_size`, `word_wrap`, `line_numbers`).
- `ui/stratomicon-editor.js`: App Shell `activate(context)` skeleton entrypoint, config normalization, 4-surface registration, reactive events, and `dispose()` teardown.
- `ui/stratomicon-editor.css`: Scoped `.se-*` styles using Stratomicon CSS custom properties only.

## 3. Tooling, CI, Type Contracts, and Tests

- `.github/workflows/ci.yml`: GitHub Actions CI running `./scripts/verify.sh` on `push` and `pull_request`.
- `jsconfig.json`, `types/stratomicon-plugin.d.ts`: Static JSDoc/TS ambient contracts.
- `stratomicon-editor.code-workspace`: Project editor settings, hygiene defaults, search/watcher exclusions, verification/packaging tasks, and Node test debug launch configurations.
- `scripts/check-rules.py`: Automated hygiene, SPDX header, `AGENTS.md` budget, ES-module DAG cycle detection, forbidden sink, size advisory, and workspace parity checker.
- `scripts/pack-plugin.sh`: Deterministic `.nomp` archive builder under `dist/plugins/` with `STRAT-PLUGIN 0.3.0` bounds checks and SHA-256 reporting.
- `scripts/verify.sh`: Unified verification runner (`--fast` and full gates).
- `tests/helpers/mock_dom.mjs`: Minimal Mock DOM and mocked `ShellPluginContext` harness.
- `tests/shell_lifecycle.test.mjs`: Unit and lifecycle tests for config normalization, 4-surface activation, ownership guards, XSS inertness, and `dispose()`.
- `tests/package_parity.test.mjs`: `plugin.nom`, `rulesets/config.nom`, deterministic `.nomp` ZIP, unpacked SHA-256 parity, and workspace drift tests.

## 4. Vertical-Slice Change Checklists

### Adding a Persisted Plugin Option

1. Declare the option field in `rulesets/config.nom` (`stratomicon-editor_config`).
2. Add validation in `normalizeEditorConfig` and Settings UI binding in `ui/stratomicon-editor.js`.
3. Add tests in `tests/shell_lifecycle.test.mjs` and `tests/package_parity.test.mjs`, update `docs/specs/plugin-contract.md`, and run `./scripts/verify.sh`.
