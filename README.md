# Stratomicon Editor

Stratomicon Editor (`0.1.0`) is a minimal external (`origin external`) desktop code and text editor plugin skeleton for Stratomicon on Windows and Linux. It establishes the `STRAT-PLUGIN 0.3.0` manifest, `STRAT-RULESET 0.5.0` configuration schema, pure vanilla ES-module App Shell lifecycle, packaging scripts, tests, and CI verification gates with zero build step and zero runtime dependencies.

## Current Skeleton Scope

- **App Shell integration:** Registers `ribbon`, splittable tabbed `viewport` (`default: false`), `status_bar`, and `settings` surfaces with clean `AbortController` teardown.
- **Declarative configuration:** Validates `tab_size`, `word_wrap`, and `line_numbers` through `rulesets/config.nom` (`stratomicon-editor_config`).
- **Deterministic packaging and gates:** Builds deterministic `.nomp` archives via `./scripts/pack-plugin.sh` and enforces SPDX headers, hygiene, ES-module DAG checks, and Node tests via `./scripts/verify.sh`.

## Supported Platforms

| Platform | Status | Notes |
| :--- | :--- | :--- |
| Linux | Target | Primary desktop target. |
| Windows | Target | Primary desktop target. |
| Mobile (Android / iOS) | Out of scope | Not targeted for now. |
| macOS | Out of scope | Not targeted. |

## Package and Verify

Prerequisites: Python 3 and Node.js (zero npm packages required).

```bash
./scripts/pack-plugin.sh
./scripts/verify.sh
```

Run fast inner-loop checks:

```bash
./scripts/verify.sh --fast
```

## Install in a Local Stratomicon Vault

```bash
mkdir -p "<vault>/.stratomicon/plugins"
cp dist/plugins/stratomicon-editor-0.1.0.nomp "<vault>/.stratomicon/plugins/"
```

Enable **Allow external plugins** under **Settings -> Plugins** in Stratomicon and open **Editor** from the Ribbon.

## Documentation

- [Architecture Overview](docs/architecture.md)
- [Codebase Map](docs/codebase-map.md)
- [Plugin Contract Specification](docs/specs/plugin-contract.md)
- [Development and Packaging Guide](docs/guides/development.md)

## License

Licensed under the GNU General Public License v3.0 or later (`GPL-3.0-or-later`). See [`LICENSE`](LICENSE) for details.
