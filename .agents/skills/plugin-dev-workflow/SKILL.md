---
name: plugin-dev-workflow
description: Develops, packages, and tests the external Stratomicon Editor plugin (vanilla App Shell UI + optional future WASM) using Red-Green-Refactor TDD and AGENTS.md invariants.
---

# External Plugin Development Workflow

Enforce `AGENTS.md`, **`javascript-standards`** (`.agents/skills/javascript-standards/SKILL.md`) for `.js`/`.mjs`, and **`rust-standards`** (`.agents/skills/rust-standards/SKILL.md`) if `.rs` modules are introduced.

## 1. Orientation & Boundaries
- Verify upstream Stratomicon host contracts in `../stratomicon/docs/` (`specs/strat-plugin-spec-0.3.0.md`, `specs/strat-ui-framework-spec-0.1.0.md`, `guides/plugins.md`, `frontend/contracts.d.ts`) before introducing new Shell slots, permissions, or transport calls; range-read large files (`P-FILE-SIZE`).
- Preserve the unidirectional ES-module DAG (`0` circular SCCs across `ui/`) and zero direct host I/O in `ui/` (`P-IO-ISOLATION`, `P-TRANSPORT-BOUNDARY`). Ask the user before adding dependencies (`P-MINIMAL-DEPS`).
- Scripts: `scripts/verify.sh` (`--fast` for inner loop; default full gates) and `scripts/pack-plugin.sh` (deterministic `.nomp` archive packaging).

## 2. TDD Cycle (`P-TDD-FIRST`)
1. **Baseline:** Verify the targeted suite (`node --test tests/<suite>.test.mjs`).
2. **Red (`P-TEST-MIRROR`):** Add or update mirrored tests (no line caps) per `javascript-standards` Sec 5 and `AGENTS.md` Sec 4 `M-*` (`M-SHELL-LIFECYCLE-TESTS`, `M-PACKAGE-PARITY-TESTS`); confirm failure.
3. **Green:** Implement minimal code enforcing language standards, host-mediated `context.transport`/`context.files`/`context.config` boundaries, `AbortController`/vault-switch/plugin-unload guards, Sentence case UI, and `context.log` diagnostic events.
4. **Refactor:** Audit against `javascript-standards` (load `references/` for hot paths, DOM/async, and security). Review domain/UI splits only if a prod file >~800L or JS closure >~300L (never arbitrary line splits).
5. **Parallel Waves (`P-SUBAGENT-ISOLATION`):** Disjoint `Write Set`s per write subagent; verify assigned targets per subagent, then run full verification gates once at wave barrier.
6. **Sync & Verify:** Apply `update-documentation` and `changelog-updater` (skip `CHANGELOG.md` if absent/internal/unreleased fix), then run `scripts/verify.sh`.
