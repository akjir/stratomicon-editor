---
name: stratomicon-editor-dev-workflow
description: Develops, packages, and tests the external Stratomicon Editor plugin (vanilla App Shell UI) using Red-Green-Refactor TDD and AGENTS.md invariants.
---

# Stratomicon Editor Development Workflow

Enforce `AGENTS.md`, **`javascript-standards`** (`.agents/skills/javascript-standards/SKILL.md`) for `.js`/`.mjs`, and **`rust-standards`** (`.agents/skills/rust-standards/SKILL.md`) if `.rs` modules are ever introduced.

## 1. Orientation & Scripts
- Check `docs/codebase-map.md` and `docs/architecture.md` first for module boundaries; range-read large files (`P-FILE-SIZE`).
- Preserve the unidirectional module DAG (`0` circular SCCs across `ui/`), keep `ui/` pure vanilla ES modules with zero frontend build step; ask the user before adding dependencies (`P-MINIMAL-DEPS`).
- Scripts: `scripts/verify.sh` (`--fast` for inner loop; default full gates), `scripts/pack-plugin.sh` (deterministic `.nomp` archive), `scripts/check-rules.py` (hygiene, SPDX, DAG, and workspace parity).

## 2. TDD Cycle (`P-TDD-FIRST`)
1. **Baseline:** Verify the targeted suite (`node --test tests/<suite>.test.mjs`).
2. **Red (`P-TEST-MIRROR`):** Add or update mirrored tests (no line caps) per `javascript-standards` Sec 5 and `AGENTS.md` Sec 4 `M-*` (`M-SHELL-LIFECYCLE-TESTS`, `M-PACKAGE-PARITY-TESTS`); confirm failure.
3. **Green:** Minimal implementation enforcing language standards, host-mediated `context.transport`/`context.files`/`context.config` boundaries, Sentence case UI, reactive `core:*` updates, `dispose()`/`AbortController` guards, and `context.log` diagnostics.
4. **Refactor:** Audit against `javascript-standards` (load `references/` for hot paths, DOM/async, and security). Review domain/UI splits only if a prod file >~800L or JS closure >~300L (never arbitrary line splits).
5. **Parallel Waves (`P-SUBAGENT-ISOLATION`):** Disjoint `Write Set`s per write subagent; verify assigned targets per subagent, then run full verification gates once at the wave barrier.
6. **Sync & Verify:** Apply `update-documentation` and `changelog-updater` (skip `CHANGELOG.md` if absent, internal, or unreleased fix), and run `./scripts/verify.sh`.
