---
name: release
description: Runs the Stratomicon Editor release workflow: Git and gh pre-flight, full verification, version alignment, optional CHANGELOG.md finalization, commit, X.Y.Z tag, push, and GitHub Release handling. Triggered by /release <version> or /release v<version>.
---

# Stratomicon Editor Release Workflow (`/release`)

Trigger: `/release <X.Y.Z>` or `/release v<X.Y.Z>`. Invoking `/release` is the explicit instruction to execute the release commit, annotated tag, push, and GitHub Release workflow once all gates pass. Never bypass verification gates.

## 1. Pre-Flight
1. **Normalize Version & Tag:** Strip any leading `v` -> `<VERSION>` (`^\d+\.\d+\.\d+$`; tags omit `v`, e.g. `0.1.0`). Abort and ask for `X.Y.Z` if invalid.
2. **Git Branch & Tree:** Confirm `git rev-parse --is-inside-work-tree`, confirm `git branch --show-current` is `main` (or the target release branch), and verify `git status --porcelain` is empty; abort if dirty.
3. **Verify `gh` CLI & Remote:** Verify `git remote get-url origin`, run `gh auth status`, and resolve `REPO` via `gh repo view --json nameWithOwner --jq .nameWithOwner`. Abort if `origin` or `gh` auth is missing.
4. **Check Conflicting Tags & Releases:** Abort if any of these return a match:
   - Local tags: `git tag -l "<VERSION>" "v<VERSION>"`
   - Remote tags: `git ls-remote --tags origin "refs/tags/<VERSION>" "refs/tags/v<VERSION>"`
   - GitHub Releases: `gh release view "<VERSION>"` or `gh release view "v<VERSION>"`
5. **Docs & Baseline Gates:** Verify `README.md`, `AGENTS.md`, and `docs/` match the repository (`update-documentation`). Run `./scripts/verify.sh` (and `RUSTDOCFLAGS="-D warnings" cargo doc --manifest-path wasm/Cargo.toml --no-deps` when `wasm/Cargo.toml` exists); abort on failure.

## 2. Version Alignment
1. `plugin.nom`: set `version <VERSION>`.
2. `rulesets/config.nom`: set `version <VERSION>`.
3. If `wasm/Cargo.toml` exists: set `[package]` `version = "<VERSION>"`, align `PLUGIN_INFO_JSON`, and rebuild the release `wasm32-unknown-unknown` binary.
4. `README.md` and `tests/package_parity.test.mjs`: update version references if pinned to the previous release version.

## 3. Changelog (`CHANGELOG.md`, Optional)
Never create `CHANGELOG.md` unless explicitly requested by the user.
- If `CHANGELOG.md` is absent: skip this section cleanly.
- If `CHANGELOG.md` exists: confirm `## [Unreleased]` is non-empty (else ask the user), audit per `changelog-updater` (user-visible outcomes only, zero code internals), and replace `## [Unreleased]` with `## [<VERSION>] - <YYYY-MM-DD>` (current local date; never insert or leave an empty `## [Unreleased]` heading).

## 4. Post-Bump Verification, Commit, Tag & Push
1. Re-run `./scripts/verify.sh` (abort and fix or roll back on failure).
2. Run `git add -A`; inspect `git status --short` and `git diff --cached --stat`. Abort if any disposable build/package artifacts (`build/`, `dist/`, `target/`, `wasm/target/`, `Cargo.lock`, `*.nomp`, `*.keystore`, `*.jks`) or local/secret files (`.stratomicon/`, `*.sqlite3`, `config.nom`, `.env`, private keys, credentials) are staged.
3. Commit, create an annotated tag (no `v`), verify clean `git status --porcelain`, and push:
   ```bash
   git commit -m "Release <VERSION>"
   git tag -a "<VERSION>" -m "Release <VERSION>"
   git push origin HEAD
   git push origin "<VERSION>"
   ```

## 5. GitHub Release & Verification (`gh`)
- **If `.github/workflows/release.yml` exists:** Never bypass it with manual `gh release create`.
  1. Resolve `COMMIT_SHA=$(git rev-parse "<VERSION>^{commit}")` and find the triggered run via `gh run list --workflow release.yml --commit "$COMMIT_SHA" --event push --limit 1 --json databaseId,status,conclusion,url`.
  2. Monitor completion via `gh run watch <run-id> --exit-status`; on failure, inspect `gh run view <run-id> --log-failed` and abort.
  3. Verify the published GitHub Release via `gh release view "<VERSION>" --json tagName,isDraft,isPrerelease,url,assets` (`tagName` equals `"<VERSION>"`, `isDraft` is `false`, expected `.nomp` assets have `size > 0`).
  4. Download published assets into a temporary directory, verify `SHA256SUMS` (when present), verify provenance attestations via `gh attestation verify "<asset>" --repo "$REPO" --signer-workflow "$REPO/.github/workflows/release.yml"` (when the workflow attests artifacts), and remove the temporary directory on exit.
- **If `.github/workflows/release.yml` does not exist:** Do not upload unverified local binaries silently. Confirm with the user whether to stop at the pushed annotated tag `<VERSION>` or create a tag-only GitHub Release via `gh release create "<VERSION>" --title "Stratomicon Editor <VERSION>" --generate-notes` (or extracted `CHANGELOG.md` notes when present).
- **Final Report:** Report `git log -1 --stat`, `git tag -n -l "<VERSION>"`, `git status -sb`, and GitHub workflow/release URLs and verification status when applicable.
