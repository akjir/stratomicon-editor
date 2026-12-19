---
name: update-documentation
description: Maintains AGENTS.md, docs/ (architecture, specs, guides, decisions), and root README.md/CHANGELOG.md (if present). Activate when editing docs or changing plugin architecture, manifest, config schema, or App Shell UI contracts.
---

# Updating Documentation

## 1. SSOT Map
| Doc | Authoritative Scope |
| :--- | :--- |
| `AGENTS.md` | Engineering/TDD/layout/security/logging/testing (`P-*`, `M-*`) rules + high-level plugin and App Shell boundaries. Keep well below `24,000` bytes; no file inventories or duplicated spec prose. |
| `docs/architecture.md` | Plugin purpose, desktop scope, vanilla App Shell UI layout, Stratomicon host-mediation flow, packaging layout, and open design boundaries. |
| `docs/codebase-map.md` | Docs, `ui/`, `rulesets/`, `scripts/`, and `tests/` module index and change checklists; sync when modules, slots, or scripts move. |
| `docs/specs/*.md` | Normative feature, manifest, config ruleset, and UI behavior specifications (implementation-agnostic). |
| `docs/guides/*.md` | Testing, `.nomp` packaging, local Stratomicon installation, and manual verification walkthroughs. |
| `docs/decisions/` (on demand) | Architecture Decision Records (ADRs) created when open design boundaries lock. |
| `README.md` (root, if present) | Entry point (`< 130`L): purpose, supported platforms (`Windows`, `Linux`), pack/verify/install commands, `docs/` links (no internal symbol lists). |
| `CHANGELOG.md` (root, if present) | Keep a Changelog user-facing release history maintained via `changelog-updater`. |
| `stratomicon-editor.code-workspace` | Editor hygiene settings, exclusions, tasks, and Node test launch configs; sync whenever `scripts/`, `tests/`, `jsconfig.json`, `.gitignore` build dirs, hygiene rules, or `plugin.nom` `id` change. |

## 2. Sync & Formatting
1. Place all descriptive documentation under `docs/` (`architecture.md`, `codebase-map.md`, `specs/*.md`, `guides/*.md`, `decisions/*.md` on demand); only `AGENTS.md`, `.agents/skills/`, `.github/`, root `README.md`/`CHANGELOG.md` when present, `jsconfig.json`, `stratomicon-editor.code-workspace`, and plugin runtime/build roots stay outside `docs/`. Update only the authoritative doc per contract (and sync `stratomicon-editor.code-workspace` on tooling/script/exclusion changes); cross-link siblings instead of duplicating prose.
2. Check `wc -c AGENTS.md` (< `24,000` bytes); preserve `AGENTS.md` Sec 5 open boundaries unless the user confirms.
3. Run `/verify-spec <filepath>` (`spec-verification-loop`) after substantial normative `docs/specs/*.md` edits.
4. **Formatting (`P-LANG-RULES`):** Follow `AGENTS.md` hygiene (`##`/`###`/`####` headings, no `---` outside frontmatter, avoid `—`, `:---` tables with `\|`, GitHub alerts `> [!NOTE]`/`> [!IMPORTANT]`, backticks for paths/symbols/commands/flags/directives, copy-paste shell blocks, generic placeholders like `<vault>` or `notes/example.nom`).
