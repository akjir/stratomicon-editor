#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Stefan Stark

set -euo pipefail

# Unified verification gate runner for stratomicon-editor.
# Usage:
#   scripts/verify.sh          Run full verification gates (rules, .nomp packaging, Node tests, tsc).
#   scripts/verify.sh --fast   Run fast inner-loop checks (rules, Node tests, tsc).

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

FAST_MODE=false
for arg in "$@"; do
    case "$arg" in
        --fast)
            FAST_MODE=true
            ;;
        *)
            echo "Unknown argument: $arg" >&2
            echo "Usage: scripts/verify.sh [--fast]" >&2
            exit 2
            ;;
    esac
done

run_js_typecheck() {
    if [[ ! -f jsconfig.json ]]; then
        return 0
    fi
    if command -v tsc >/dev/null 2>&1 && tsc --version >/dev/null 2>&1; then
        echo "[extra] Running static JS type check..."
        tsc --noEmit -p jsconfig.json
    else
        echo "[extra] Skipping static JS type check (active tsc binary not available)."
    fi
}

echo "[1/4] Checking repository rules and hygiene..."
python3 scripts/check-rules.py

if [[ "$FAST_MODE" == "true" ]]; then
    echo "[2/4] Running Node tests..."
    node --test tests/*.test.mjs
    run_js_typecheck
    echo "Fast verification passed."
    exit 0
fi

echo "[2/4] Building deterministic .nomp package..."
./scripts/pack-plugin.sh

echo "[3/4] Running Node lifecycle and package parity tests..."
node --test tests/*.test.mjs

echo "[4/4] Running static JSDoc/TypeScript check..."
run_js_typecheck

echo "All verification gates passed."
