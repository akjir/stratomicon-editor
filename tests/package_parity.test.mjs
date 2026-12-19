// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Stefan Stark

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const REPOSITORY_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST_PATH = path.join(REPOSITORY_ROOT, "plugin.nom");
const RULESET_PATH = path.join(REPOSITORY_ROOT, "rulesets", "config.nom");
const DEFAULT_NOMP_PATH = path.join(
    REPOSITORY_ROOT,
    "dist",
    "plugins",
    "stratomicon-editor-0.1.0.nomp"
);
const HASH_DOMAIN = Buffer.from("stratomicon-plugin-sha256-v1\n", "utf8");
const EXPECTED_RUNTIME_FILES = [
    "plugin.nom",
    "rulesets/config.nom",
    "ui/stratomicon-editor.css",
    "ui/stratomicon-editor.js",
];

function parseZipArchive(archiveBuffer) {
    const eocdSignature = 0x06054b50;
    let eocdOffset = -1;
    const minSearch = Math.max(0, archiveBuffer.length - 65557);
    for (let offset = archiveBuffer.length - 22; offset >= minSearch; offset -= 1) {
        if (archiveBuffer.readUInt32LE(offset) === eocdSignature) {
            eocdOffset = offset;
            break;
        }
    }
    assert.ok(eocdOffset >= 0, "ZIP EOCD record must exist");

    const entryCount = archiveBuffer.readUInt16LE(eocdOffset + 10);
    const centralDirOffset = archiveBuffer.readUInt32LE(eocdOffset + 16);
    const entries = [];
    let cursor = centralDirOffset;

    for (let index = 0; index < entryCount; index += 1) {
        assert.equal(archiveBuffer.readUInt32LE(cursor), 0x02014b50, "Central directory signature");
        const versionMadeBy = archiveBuffer.readUInt16LE(cursor + 4);
        const flags = archiveBuffer.readUInt16LE(cursor + 8);
        const method = archiveBuffer.readUInt16LE(cursor + 10);
        const compressedSize = archiveBuffer.readUInt32LE(cursor + 20);
        const uncompressedSize = archiveBuffer.readUInt32LE(cursor + 24);
        const nameLength = archiveBuffer.readUInt16LE(cursor + 28);
        const extraLength = archiveBuffer.readUInt16LE(cursor + 30);
        const commentLength = archiveBuffer.readUInt16LE(cursor + 32);
        const externalAttr = archiveBuffer.readUInt32LE(cursor + 38);
        const localHeaderOffset = archiveBuffer.readUInt32LE(cursor + 42);
        const name = archiveBuffer.subarray(cursor + 46, cursor + 46 + nameLength).toString("utf8");

        assert.equal(
            archiveBuffer.readUInt32LE(localHeaderOffset),
            0x04034b50,
            `Local header signature for ${name}`
        );
        const localNameLen = archiveBuffer.readUInt16LE(localHeaderOffset + 26);
        const localExtraLen = archiveBuffer.readUInt16LE(localHeaderOffset + 28);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const rawData = archiveBuffer.subarray(dataStart, dataStart + compressedSize);
        const payload = method === 0 ? rawData : zlib.inflateRawSync(rawData);
        assert.equal(payload.length, uncompressedSize, `Uncompressed length for ${name}`);

        entries.push({ externalAttr, flags, method, name, payload, versionMadeBy });
        cursor += 46 + nameLength + extraLength + commentLength;
    }
    return entries;
}

function computeCanonicalPackageSha256(entries) {
    const sorted = [...entries].sort((left, right) =>
        left.name < right.name ? -1 : left.name > right.name ? 1 : 0
    );
    const hasher = crypto.createHash("sha256");
    hasher.update(HASH_DOMAIN);
    for (const entry of sorted) {
        hasher.update(Buffer.from(entry.name, "utf8"));
        hasher.update(Buffer.from([0]));
        const lengthBuffer = Buffer.alloc(8);
        lengthBuffer.writeBigUInt64BE(BigInt(entry.payload.length), 0);
        hasher.update(lengthBuffer);
        hasher.update(entry.payload);
    }
    return hasher.digest("hex");
}

function collectDirectoryEntries(rootDir, prefix = "") {
    const collected = [];
    for (const dirent of fs.readdirSync(rootDir, { withFileTypes: true })) {
        const fullPath = path.join(rootDir, dirent.name);
        const relPath = prefix ? `${prefix}/${dirent.name}` : dirent.name;
        if (dirent.isDirectory()) {
            collected.push(...collectDirectoryEntries(fullPath, relPath));
        } else if (dirent.isFile()) {
            collected.push({ name: relPath, payload: fs.readFileSync(fullPath) });
        }
    }
    return collected;
}

test("plugin.nom conforms to STRAT-PLUGIN 0.3.0 external manifest invariants without WASM", () => {
    const rawBytes = fs.readFileSync(MANIFEST_PATH);
    assert.ok(rawBytes.length <= 256 * 1024, "plugin.nom must stay <= 256 KiB");
    const manifest = rawBytes.toString("utf8");

    assert.ok(manifest.startsWith("NOM 1.0.0\n"), "manifest must begin with NOM 1.0.0");
    assert.match(manifest, /plugin_spec\s+0\.3\.0/);
    assert.match(manifest, /\bid\s+stratomicon-editor\b/);
    assert.match(manifest, /\bversion\s+0\.1\.0\b/);
    assert.match(manifest, /\borigin\s+external\b/);
    assert.match(manifest, /\bconfig:read\b/);
    assert.match(manifest, /\bconfig:write\b/);
    assert.match(manifest, /\bfile:read\b/);
    assert.match(manifest, /\bfile:write\b/);
    assert.doesNotMatch(manifest, /\brequired\s+true\b/);
    assert.doesNotMatch(manifest, /\bribbon_bottom\b/);
    assert.doesNotMatch(manifest, /\blog:read\b/);
    assert.doesNotMatch(manifest, /\blog:manage\b/);
    assert.doesNotMatch(manifest, /\bbottom_panel\b/);
    assert.doesNotMatch(manifest, /\bwasm:execute\b/);
    assert.doesNotMatch(manifest, /^\s*wasm\s+/m);

    const viewportBlock = manifest.match(/ui_slot\s+slot-viewport[\s\S]*?\}/);
    assert.ok(viewportBlock, "viewport ui_slot block must exist");
    assert.match(viewportBlock[0], /\btabs\s+true\b/);
    assert.match(viewportBlock[0], /\bdefault\s+false\b/);
});

test("rulesets/config.nom conforms to STRAT-RULESET 0.5.0 config schema framing", () => {
    const ruleset = fs.readFileSync(RULESET_PATH, "utf8");
    assert.ok(ruleset.startsWith("NOM 1.0.0\n"));
    assert.match(ruleset, /\bruleset_spec\s+0\.5\.0\b/);
    assert.match(ruleset, /\bnamespace\s+stratomicon-editor\b/);
    assert.match(ruleset, /\bdirective\s+stratomicon-editor_config\b/);
    assert.match(ruleset, /\bname\s+tab_size\b/);
    assert.match(ruleset, /\brange\s+2\s+8\b/);
    assert.match(ruleset, /\bname\s+word_wrap\b/);
    assert.match(ruleset, /\bname\s+line_numbers\b/);
});

test("pack-plugin.sh creates deterministic STRAT-PLUGIN 0.3.0 .nomp archive with unpacked SHA-256 parity", () => {
    assert.ok(fs.existsSync(DEFAULT_NOMP_PATH), "dist/plugins/stratomicon-editor-0.1.0.nomp must exist");
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "stratomicon-editor-pack-"));
    try {
        const secondArchive = path.join(tempDir, "second.nomp");
        execFileSync(path.join(REPOSITORY_ROOT, "scripts", "pack-plugin.sh"), [secondArchive], {
            cwd: REPOSITORY_ROOT,
        });

        const firstBytes = fs.readFileSync(DEFAULT_NOMP_PATH);
        const secondBytes = fs.readFileSync(secondArchive);
        assert.ok(firstBytes.length <= 32 * 1024 * 1024, ".nomp must stay <= 32 MiB");
        assert.equal(firstBytes.equals(secondBytes), true, "packing must be deterministic byte-for-byte");

        const entries = parseZipArchive(firstBytes);
        assert.ok(entries.length <= 512, "entry count must stay <= 512");
        assert.deepEqual(
            entries.map((entry) => entry.name),
            EXPECTED_RUNTIME_FILES
        );

        const foldedNames = new Set();
        for (const entry of entries) {
            assert.ok(entry.method === 0 || entry.method === 8, `allowed ZIP codec for ${entry.name}`);
            assert.equal(entry.flags & 1, 0, `encryption disallowed for ${entry.name}`);
            const unixHost = (entry.versionMadeBy >> 8) === 3;
            if (unixHost) {
                const fileMode = (entry.externalAttr >>> 16) & 0xf000;
                assert.notEqual(fileMode, 0xa000, `symlink disallowed for ${entry.name}`);
            }
            const lower = entry.name.toLowerCase();
            assert.equal(foldedNames.has(lower), false, `case collision disallowed: ${entry.name}`);
            foldedNames.add(lower);
            assert.ok(!entry.name.startsWith("docs/"), "docs dir must be excluded");
            assert.ok(!entry.name.startsWith("scripts/"), "scripts dir must be excluded");
            assert.ok(!entry.name.startsWith("tests/"), "tests dir must be excluded");
            assert.ok(!entry.name.startsWith("types/"), "types dir must be excluded");
            assert.ok(!entry.name.startsWith(".github/"), ".github dir must be excluded");
            assert.ok(!entry.name.startsWith(".agents/"), ".agents dir must be excluded");
            assert.ok(entry.name !== "AGENTS.md", "AGENTS.md must be excluded");
            assert.ok(
                entry.name !== "stratomicon-editor.code-workspace",
                "stratomicon-editor.code-workspace must be excluded"
            );
        }

        const extractedDir = path.join(tempDir, "unpacked");
        for (const entry of entries) {
            const targetPath = path.join(extractedDir, entry.name);
            fs.mkdirSync(path.dirname(targetPath), { recursive: true });
            fs.writeFileSync(targetPath, entry.payload);
        }

        const archiveDigest = computeCanonicalPackageSha256(entries);
        const unpackedDigest = computeCanonicalPackageSha256(collectDirectoryEntries(extractedDir));
        assert.equal(archiveDigest, unpackedDigest, "unpacked directory and .nomp SHA-256 must match");
    } finally {
        fs.rmSync(tempDir, { force: true, recursive: true });
    }
});

test("stratomicon-editor.code-workspace stays aligned with repo tooling and check-rules.py detects drift", () => {
    const workspacePath = path.join(REPOSITORY_ROOT, "stratomicon-editor.code-workspace");
    assert.ok(fs.existsSync(workspacePath), "stratomicon-editor.code-workspace must exist");

    const script = [
        "import importlib.util, json, pathlib, sys",
        "repo_root = pathlib.Path(sys.argv[1])",
        "temp_root = pathlib.Path(sys.argv[2])",
        "spec = importlib.util.spec_from_file_location('check_rules', repo_root / 'scripts' / 'check-rules.py')",
        "mod = importlib.util.module_from_spec(spec)",
        "spec.loader.exec_module(mod)",
        "assert '.code-workspace' in mod.TEXT_EXTENSIONS, '.code-workspace must be hygiene-checked'",
        "repo_errors = []",
        "mod.check_workspace_config(repo_errors, root=repo_root)",
        "assert repo_errors == [], f'unexpected repo workspace errors: {repo_errors}'",
        "drift_errors = []",
        "mod.check_workspace_config(drift_errors, root=temp_root)",
        "print(json.dumps(drift_errors))",
    ].join("\n");

    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "stratomicon-editor-workspace-"));
    try {
        fs.mkdirSync(path.join(tempDir, "scripts"), { recursive: true });
        fs.mkdirSync(path.join(tempDir, "tests"), { recursive: true });
        fs.writeFileSync(
            path.join(tempDir, "plugin.nom"),
            "NOM 1.0.0\nplugin x 2026-12-19T00:00:00Z {\n    id stratomicon-editor\n}\n"
        );
        fs.writeFileSync(path.join(tempDir, ".gitignore"), "/dist\n/coverage\n");
        const addedScript = path.join(tempDir, "scripts", "new-tool.sh");
        fs.writeFileSync(addedScript, "#!/usr/bin/env bash\n");
        fs.chmodSync(addedScript, 0o755);

        const driftedWorkspace = {
            folders: [{ name: "wrong-name", path: "." }],
            settings: {
                "editor.insertSpaces": true,
                "editor.tabSize": 4,
                "files.encoding": "utf8",
                "files.eol": "\r\n",
                "files.insertFinalNewline": true,
                "files.trimFinalNewlines": true,
                "files.trimTrailingWhitespace": true,
                "[markdown]": { "files.trimTrailingWhitespace": false },
                "files.watcherExclude": { "**/dist/**": true },
                "search.exclude": { "**/dist/**": true },
            },
            tasks: {
                version: "2.0.0",
                tasks: [
                    {
                        label: "Stale task",
                        type: "shell",
                        command: "bash",
                        args: ["scripts/missing.sh"],
                        problemMatcher: [
                            {
                                owner: "broken",
                                pattern: { regexp: "[unclosed" },
                            },
                        ],
                    },
                ],
            },
            launch: {
                version: "0.2.0",
                configurations: [
                    {
                        name: "Broken launch",
                        type: "node",
                        request: "launch",
                        runtimeArgs: ["--test", "tests/missing.test.mjs"],
                    },
                ],
            },
        };
        fs.writeFileSync(
            path.join(tempDir, "stratomicon-editor.code-workspace"),
            `${JSON.stringify(driftedWorkspace, null, 4)}\n`
        );

        const stdout = execFileSync("python3", ["-B", "-c", script, REPOSITORY_ROOT, tempDir], {
            cwd: REPOSITORY_ROOT,
            encoding: "utf8",
        });
        const driftErrors = JSON.parse(stdout);
        const joined = driftErrors.join("\n");
        assert.match(joined, /wrong-name/);
        assert.match(joined, /files\.eol/);
        assert.match(joined, /\[markdown\]/);
        assert.match(joined, /scripts\/missing\.sh/);
        assert.match(joined, /scripts\/new-tool\.sh/);
        assert.match(joined, /coverage/);
        assert.match(joined, /tests\/missing\.test\.mjs/);
        assert.match(joined, /problemMatcher/);
    } finally {
        fs.rmSync(tempDir, { force: true, recursive: true });
    }
});
