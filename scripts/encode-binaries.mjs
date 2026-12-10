#!/usr/bin/env node
// Adds or replaces a binary asset in assets-b64/ (text chunks + manifest), so
// binary files can live in the repository as reviewable text.
//   node scripts/encode-binaries.mjs public/guide/madaris-demo.mp4 [more paths...]
import { readFileSync, writeFileSync, unlinkSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHUNK_CHARS = 600_000;

const targets = process.argv.slice(2);
if (targets.length === 0) {
  console.error("Usage: node scripts/encode-binaries.mjs <repo-relative-path> [...]");
  process.exit(1);
}

const manifestPath = path.join(root, "assets-b64", "manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
manifest.files ??= {};
manifest.sizes ??= {};
manifest.hashes ??= {};

for (const rel of targets) {
  if (rel.includes("..") || path.isAbsolute(rel)) {
    console.error(`Refusing unsafe path: ${rel}`);
    process.exit(1);
  }
  const data = readFileSync(path.join(root, rel));
  const stem = rel.split("/").join("__"); // public/guide/x.mp4 → public__guide__x.mp4

  // Drop stale chunks (the new encoding may need a different count).
  for (const f of readdirSync(path.join(root, "assets-b64"))) {
    if (f.startsWith(stem + ".") && f.endsWith(".b64")) {
      unlinkSync(path.join(root, "assets-b64", f));
      console.log(`removed stale chunk ${f}`);
    }
  }

  const b64 = data.toString("base64");
  const count = Math.max(1, Math.ceil(b64.length / CHUNK_CHARS));
  for (let i = 0; i < count; i++) {
    const name = `${stem}.${String(i + 1).padStart(3, "0")}.b64`;
    writeFileSync(path.join(root, "assets-b64", name), b64.slice(i * CHUNK_CHARS, (i + 1) * CHUNK_CHARS));
    console.log(`wrote assets-b64/${name}`);
  }

  manifest.files[rel] = Array.from({ length: count }, (_, i) => `assets-b64/${stem}.${String(i + 1).padStart(3, "0")}.b64`);
  manifest.sizes[rel] = data.length;
  manifest.hashes[rel] = createHash("sha256").update(data).digest("hex");
  console.log(`manifest updated: ${rel} (${data.length} bytes, ${count} chunk(s))`);
}

writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log("assets-b64/manifest.json written.");
