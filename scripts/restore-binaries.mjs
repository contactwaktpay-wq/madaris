#!/usr/bin/env node
// Rebuilds the repository's binary assets from the base64 chunks in assets-b64/.
// Binaries (demo video, PWA icons) cannot travel through the GitHub contents API
// as raw bytes: they are stored as text chunks + manifest, and reassembled here
// after `npm install` (postinstall) — a fresh clone is immediately runnable.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = path.join(root, "assets-b64", "manifest.json");

if (!existsSync(manifestPath)) {
  console.error("assets-b64/manifest.json not found — binary assets cannot be restored.");
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
let restored = 0;

for (const [file, chunks] of Object.entries(manifest.files)) {
  const decoded = Buffer.concat(
    chunks.map((chunk) => Buffer.from(readFileSync(path.join(root, chunk), "utf8").trim(), "base64"))
  );

  const expectedSize = manifest.sizes?.[file];
  if (expectedSize !== undefined && decoded.length !== expectedSize) {
    console.error(`Size mismatch for ${file}: expected ${expectedSize}, got ${decoded.length}`);
    process.exit(1);
  }

  const expectedHash = manifest.hashes?.[file];
  if (expectedHash !== undefined) {
    const hash = createHash("sha256").update(decoded).digest("hex");
    if (hash !== expectedHash) {
      console.error(`Checksum mismatch for ${file}: expected ${expectedHash}, got ${hash}`);
      process.exit(1);
    }
  }

  const target = path.join(root, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, decoded);
  restored += 1;
  console.log(`restored ${file} (${decoded.length} bytes)`);
}

console.log(`${restored} binary asset(s) restored from assets-b64/.`);
