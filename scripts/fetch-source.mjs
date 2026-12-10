#!/usr/bin/env node
// Bootstraps a fresh clone of the repository: downloads the source bundle
// (a .tar.gz served by the public demo deployment), verifies its SHA-256 and
// extracts it. No-op when the source tree is already present, so it stays
// harmless after the repository has been expanded.
import { existsSync, writeFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BUNDLE_URL = "https://madaris-demo-ji71.zai-ai.site/setup/madaris-source.tar.gz";
const BUNDLE_SHA256 = "fdfe89e1c2e3ac48d2ae2ebe465e13af623830a0c45ba61fe4e0b3ec32b2cf1f";

if (existsSync(path.join(root, "src", "app", "layout.tsx"))) {
  console.log("Source tree already present — nothing to fetch.");
  process.exit(0);
}

console.log(`Fetching source bundle from ${BUNDLE_URL} …`);
const res = await fetch(BUNDLE_URL);
if (!res.ok) {
  console.error(`Download failed: HTTP ${res.status}`);
  process.exit(1);
}
const bytes = Buffer.from(await res.arrayBuffer());

const hash = createHash("sha256").update(bytes).digest("hex");
if (hash !== BUNDLE_SHA256) {
  console.error(`Checksum mismatch for source bundle:\n  expected ${BUNDLE_SHA256}\n  got      ${hash}`);
  process.exit(1);
}

const archive = path.join(root, ".madaris-source.tar.gz");
writeFileSync(archive, bytes);
const extract = spawnSync("tar", ["-xzf", archive, "-C", root], { stdio: "inherit" });
rmSync(archive, { force: true });
if (extract.error || extract.status !== 0) {
  console.error("Extraction failed — is tar available on this system?");
  process.exit(1);
}
console.log("Source bundle extracted.");
