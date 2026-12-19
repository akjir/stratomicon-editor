#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Stefan Stark

set -euo pipefail

if [[ $# -gt 1 ]]; then
    echo "Usage: $0 [output.nomp]" >&2
    exit 1
fi

REPOSITORY_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MANIFEST_PATH="${REPOSITORY_ROOT}/plugin.nom"

if [[ ! -f "${MANIFEST_PATH}" ]]; then
    echo "Missing plugin.nom at package root: ${MANIFEST_PATH}" >&2
    exit 1
fi

OUTPUT_PATH="${1:-}"

python3 - "${REPOSITORY_ROOT}" "${OUTPUT_PATH}" <<'PY'
import hashlib
import os
import re
import struct
import sys
import zipfile

MAX_ARCHIVE_ENTRIES = 512
MAX_ARCHIVE_FILE_BYTES = 32 * 1024 * 1024
MAX_MANIFEST_BYTES = 256 * 1024
MAX_PLUGIN_ASSET_BYTES = 4 * 1024 * 1024
MAX_WASM_MODULE_BYTES = 8 * 1024 * 1024
HASH_DOMAIN = b"stratomicon-plugin-sha256-v1\n"
RUNTIME_DIRS = ("assets", "rulesets", "ui")

repo_root = sys.argv[1]
explicit_output = sys.argv[2]
manifest_path = os.path.join(repo_root, "plugin.nom")

manifest_bytes = open(manifest_path, "rb").read()
if len(manifest_bytes) > MAX_MANIFEST_BYTES:
    sys.stderr.write("plugin.nom exceeds 256 KiB limit\n")
    sys.exit(1)

manifest_text = manifest_bytes.decode("utf-8")
spec_match = re.search(r"(?m)^\s*plugin_spec\s+0\.3\.0\s*$", manifest_text)
id_match = re.search(r"(?m)^\s*id\s+([a-z][a-z0-9-]{0,31})\s*$", manifest_text)
version_match = re.search(
    r"(?m)^\s*version\s+([0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?)\s*$",
    manifest_text,
)
if not spec_match or not id_match or not version_match:
    sys.stderr.write(
        "Could not extract STRAT-PLUGIN 0.3.0 plugin_spec, id, and version from plugin.nom\n"
    )
    sys.exit(1)

plugin_id = id_match.group(1)
if plugin_id == "core":
    sys.stderr.write("Plugin id must not be reserved namespace 'core'\n")
    sys.exit(1)

plugin_version = version_match.group(1)
output_path = explicit_output or os.path.join(
    repo_root,
    "dist",
    "plugins",
    f"{plugin_id}-{plugin_version}.nomp",
)

files_to_pack: list[tuple[str, str]] = [(manifest_path, "plugin.nom")]

for filename in sorted(os.listdir(repo_root)):
    if filename.startswith(".") or not filename.lower().endswith(".wasm"):
        continue
    full_path = os.path.join(repo_root, filename)
    if os.path.islink(full_path) or not os.path.isfile(full_path):
        continue
    files_to_pack.append((full_path, filename))

for dirname in RUNTIME_DIRS:
    dir_path = os.path.join(repo_root, dirname)
    if not os.path.isdir(dir_path) or os.path.islink(dir_path):
        continue
    for root, dirnames, filenames in os.walk(dir_path):
        dirnames[:] = sorted(name for name in dirnames if not name.startswith("."))
        for filename in sorted(filenames):
            if filename.startswith(".") or filename.lower().endswith(".nomp"):
                continue
            full_path = os.path.join(root, filename)
            if os.path.islink(full_path) or not os.path.isfile(full_path):
                continue
            rel_path = os.path.relpath(full_path, repo_root).replace(os.sep, "/")
            files_to_pack.append((full_path, rel_path))

files_to_pack.sort(key=lambda pair: pair[1])

if len(files_to_pack) > MAX_ARCHIVE_ENTRIES:
    sys.stderr.write(f"Archive entry count exceeds limit ({MAX_ARCHIVE_ENTRIES})\n")
    sys.exit(1)

seen_lower: set[str] = set()
packed_set: set[str] = set()
for full_path, rel_path in files_to_pack:
    folded = rel_path.lower()
    if folded in seen_lower:
        sys.stderr.write(f"Case-folded duplicate entry detected: {rel_path}\n")
        sys.exit(1)
    seen_lower.add(folded)
    packed_set.add(rel_path)

    file_size = os.path.getsize(full_path)
    if rel_path.lower().endswith(".wasm") and file_size > MAX_WASM_MODULE_BYTES:
        sys.stderr.write(f"WASM binary exceeds 8 MiB limit: {rel_path}\n")
        sys.exit(1)
    if rel_path.startswith(("ui/", "assets/")) and file_size > MAX_PLUGIN_ASSET_BYTES:
        sys.stderr.write(f"UI or asset file exceeds 4 MiB limit: {rel_path}\n")
        sys.exit(1)

required_paths = re.findall(r'(?m)^\s*(?:entry|styles|path)\s+"([^"]+)"\s*$', manifest_text)
for declared in required_paths:
    if declared not in packed_set:
        sys.stderr.write(
            f"Manifest-declared runtime file missing from package: {declared}\n"
        )
        sys.exit(1)

os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)

hasher = hashlib.sha256()
hasher.update(HASH_DOMAIN)

with zipfile.ZipFile(output_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
    for full_path, rel_path in files_to_pack:
        info = zipfile.ZipInfo(rel_path)
        info.compress_type = zipfile.ZIP_DEFLATED
        info.date_time = (2026, 1, 1, 0, 0, 0)
        with open(full_path, "rb") as source:
            payload = source.read()
        hasher.update(rel_path.encode("utf-8"))
        hasher.update(b"\x00")
        hasher.update(struct.pack(">Q", len(payload)))
        hasher.update(payload)
        archive.writestr(info, payload)

archive_size = os.path.getsize(output_path)
if archive_size > MAX_ARCHIVE_FILE_BYTES:
    os.remove(output_path)
    sys.stderr.write("Packed .nomp archive exceeds 32 MiB limit\n")
    sys.exit(1)

digest = hasher.hexdigest()
print(
    f"Packed {output_path} ({archive_size} bytes, {len(files_to_pack)} files, sha256={digest})"
)
PY
