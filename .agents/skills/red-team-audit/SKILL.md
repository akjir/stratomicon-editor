---
name: red
description: Adversarial 5-pillar audit (security, stability, speed, readability, efficiency) for Stratomicon Editor vanilla App Shell UI, manifest, ruleset, and scripts. Triggered by /red [all|changed|<path...>].
---

# Red Team Audit & Hardening Workflow

Trigger: `/red`, `/red all`, `/red changed`, or `/red <path...>`. Enforce `AGENTS.md`, `javascript-standards`, `rust-standards` (when `.rs` exists), and `docs/specs/*.md` adversarially.

## 1. Scope & Isolated Context Dispatch
Audit **every file in an isolated context window**:
1. **Single File (`/red <file>`):** Audit directly (or 1 `research` subagent) focused exclusively on that file.
2. **Multi-File / Dir / Changed (`/red <path...>`, `/red changed`):**
   - Expand dirs to hand-written `.rs`, `.js`, `.mjs`, `.css`, `.html`, `.sh`, `.py`, `.nom` (exclude `target/`, `build/`, `dist/`, `node_modules/`, `*.wasm`, `*.nomp`).
   - `/red changed`: verify `git rev-parse --is-inside-work-tree` (abort if not Git); collect non-deleted tracked + untracked (`git diff --name-only --diff-filter=d HEAD -- '*.rs' '*.js' '*.mjs' '*.css' '*.html' '*.sh' '*.py' '*.nom'` and `git ls-files --others --exclude-standard -- '*.rs' '*.js' '*.mjs' '*.css' '*.html' '*.sh' '*.py' '*.nom'`); stop if empty.
   - Spawn **1 `research` subagent per file** (`Model: "inherit"`) with Sec 2 rules, directing `.rs` -> `.agents/skills/rust-standards/SKILL.md` (+ `references/` as needed) and `.js`/`.mjs` -> `.agents/skills/javascript-standards/SKILL.md` (+ `references/` as needed). Audit ONLY the assigned file (read external files solely to verify contracts/helpers).
3. **Full Project (`/red`, `/red all`):** 1 `research` subagent per hand-written prod file in bottom-up waves (wait per wave):
   - **Wave 1:** `wasm/src/**` (when present)
   - **Wave 2:** `ui/**`, `plugin.nom`, `rulesets/**`
   - **Wave 3:** `scripts/**`

## 2. Five-Pillar Audit (Subagent Rules)
Assume the file is flawed. Enforce full `javascript-standards` (`.js`/`.mjs`) and `rust-standards` (`.rs`, if present) PLUS Stratomicon external-plugin checks:
1. **Security:** Acyclic module DAG; `origin "external"` with zero Core-only features (`required true`, `ribbon_bottom`, `log:read`, `log:manage`, Core host actions, custom global DOM IDs); least-privilege permissions; zero `fetch()`/`EventSource`/`__TAURI__`; `P-NO-INNER-HTML`, `P-PROTO-SAFE`, `P-TRANSPORT-SECURITY`, `P-SECRET-HYGIENE`; path traversal/BiDi/control-char defense; `.nomp` archive bounds and dev-tree exclusion; zero secrets or raw private file content in logs.
2. **Stability:** `javascript-standards` Sec 4 (`dispose()` aborts `AbortController`, clears timers/listeners/observers/object URLs, invokes all `shell.register*`/`shell.on` disposers; post-`await` guards against `signal.aborted`, disposed views, vault switches, and plugin unloads; active-viewport owner and `shell.isModalOpen()` guards); test rigor (`P-TDD-FIRST`, `P-TEST-MIRROR`, all `M-*`, determinism).
3. **Speed, Memory & Heap:** `javascript-standards` Sec 4 & `references/performance-and-testing.md` (batched DOM, event delegation, incremental updates).
4. **Readability & Layout:** `javascript-standards` Sec 1, 2, 4; Sentence case UI; Stratomicon CSS custom properties and plugin-scoped `.se-*` classes; SPDX headers; never flag file line counts (`P-FILE-SIZE`).
5. **Efficiency:** `P-NO-DEAD-CODE`, `P-NO-IGNORE`, zero external deps without approval (`P-MINIMAL-DEPS`).

**Output Contract:** ONLY `"SECURE"` (zero nitpicks outside rules/specs) OR:
`[Security|Stability|Speed|Readability|Efficiency] <file>:<lines> | <Rule IDs> | <Trigger/Defect>`

## 3. Report, Approval & Remediation
- **Pragmatic Boundary:** Bounded required allocations (`P-BOUND-ALLOC`) = `"SECURE"`. Flag only unbounded (OOM/DoS), thrashing, leaks, or avoidable waste.
- **All Clean:** Report **"SECURE"** and stop.
- **Findings:** Present one **Audit Report & Remediation Plan** and **wait for explicit user approval**: (1) **SECURE** files, (2) findings grouped bottom-up (`wasm/src/` -> `ui/` -> `plugin.nom` / `rulesets/` -> `scripts/`) with pillar, file:lines, vector, rule IDs, TDD fix + test.
- **Remediation (after approval):** 1-2 files direct; 3+ files via disjoint `self` subagents (`P-SUBAGENT-ISOLATION`) in bottom-up waves. Per file: Red failing `M-*` tests -> Green & Refactor + diagnostic logs -> targeted tests.
- **Finalization:** Run full verification gates (`./scripts/verify.sh`) once at the wave barrier, report concisely, and never `git commit`.
