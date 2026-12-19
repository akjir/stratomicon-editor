# Development, Packaging, and Manual Verification Guide

This guide covers testing, `.nomp` packaging, local Stratomicon installation, and manual verification of `stratomicon-editor` (`0.1.0`) on Windows and Linux desktop.

## 1. Prerequisites

- Python 3 (for `scripts/check-rules.py` and deterministic `.nomp` packaging).
- Node.js (uses the built-in `node --test` runner; zero npm packages required).
- Optional: TypeScript (`tsc`) for static JSDoc checking against `jsconfig.json` and `types/stratomicon-plugin.d.ts`.

## 2. Packaging a Deterministic `.nomp` Archive

Build `dist/plugins/stratomicon-editor-0.1.0.nomp` (or pass a custom output file path as argument 1):

```bash
./scripts/pack-plugin.sh
./scripts/pack-plugin.sh /tmp/stratomicon-editor-0.1.0.nomp
```

The packer includes only canonical runtime files (`plugin.nom`, `rulesets/config.nom`, `ui/stratomicon-editor.js`, `ui/stratomicon-editor.css`), enforces `STRAT-PLUGIN 0.3.0` bounds, excludes development trees (`docs/`, `scripts/`, `tests/`, `types/`, `dist/`, `AGENTS.md`, `.agents/`, `.github/`), and prints the canonical `stratomicon-plugin-sha256-v1` digest.

## 3. Verification Gates

Run all verification gates (hygiene and DAG checks, `.nomp` packaging, Node test suites, and `tsc --noEmit` when available):

```bash
./scripts/verify.sh
```

Run fast inner-loop checks while iterating:

```bash
./scripts/verify.sh --fast
```

Run rule checks with file-size advisories printed:

```bash
python3 scripts/check-rules.py --show-advisories
```

## 4. Local Stratomicon Installation and Manual Walkthrough

1. Copy the packaged archive into your vault's external plugins directory:

```bash
mkdir -p "<vault>/.stratomicon/plugins"
cp dist/plugins/stratomicon-editor-0.1.0.nomp "<vault>/.stratomicon/plugins/"
```

2. Launch Stratomicon (`STRAT-PLUGIN 0.3.0`) on Linux or Windows and open `<vault>`:
   - Open **Settings -> Plugins** and enable **Allow external plugins**.
   - Enable **Stratomicon editor** and verify it appears under **Settings -> Plugin options**.
3. Click the **Editor** icon in the Ribbon:
   - Verify the skeleton viewport mounts with a Shell tab (`Editor`) and displays current settings metadata.
   - Change **Tab size**, **Word wrap**, or **Line numbers** in Settings and confirm live UI and Status bar updates.
4. Toggle **Stratomicon editor** off in **Settings -> Plugins** and confirm all four surfaces unmount cleanly.
