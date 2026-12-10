#!/usr/bin/env node
// Runs after `npm install`:
//   0. fetch-source.mjs — download + extract the source bundle on a fresh
//      clone of the bootstrap repository (no-op once the source is present)
//   1. prisma generate — PostgreSQL in production, SQLite for local development
//   2. generate PWA icons from the SVG source
//   3. restore binary assets (PWA icons, demo video) from assets-b64/
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function run(cmd, args) {
  const res = spawnSync(cmd, args, { cwd: root, stdio: "inherit", env: process.env });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

// 0. Source bundle (bootstrap clone → full source tree).
run(process.execPath, ["scripts/fetch-source.mjs"]);

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_PRISMA_URL ?? process.env.POSTGRES_URL ?? "";
const isSqlite = url.startsWith("file:");
const schema = isSqlite ? "prisma/schema.sqlite.prisma" : "prisma/schema.prisma";

// Expose the resolved URL as DATABASE_URL for the Prisma CLI (generate needs it to exist).
if (url && !process.env.DATABASE_URL) process.env.DATABASE_URL = url;

// Prisma requires the env var to exist even though `generate` never connects.
const env = isSqlite ? process.env : { ...process.env, DATABASE_URL: url || "postgresql://placeholder:placeholder@localhost:5432/placeholder" };

run("npx", ["prisma", "generate", "--schema", schema]);

// Rasterize the PWA icons from the SVG source (no binaries in the repository).
// Not fatal on failure: the icons restored from assets-b64/ below are the same
// images and cover the build if sharp is unavailable.
const icons = spawnSync(process.execPath, ["scripts/generate-icons.mjs"], { cwd: root, stdio: "inherit", env });
if (icons.status !== 0) {
  console.warn("generate-icons failed — falling back to the icons restored from assets-b64/.");
}

// Restore the binary assets (demo video, PWA icons) from their base64 chunks.
const restore = spawnSync(process.execPath, ["scripts/restore-binaries.mjs"], { cwd: root, stdio: "inherit", env });
if (restore.status !== 0) process.exit(restore.status ?? 1);

// The silent demo video lives outside the base64 chunks (too large to be
// practical in the repository): it is downloaded from the public demo
// deployment when missing, SHA-256 verified — same guarantee, no binary in git.
import { existsSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";

const VIDEO_URL = "https://madaris-demo-ji71.zai-ai.site/guide/madaris-demo.mp4";
const VIDEO_SHA256 = "f3ed52f56b842132c9746009fabd439497886286f4903073eb64ceb3e047bac4";
const videoPath = path.join(root, "public", "guide", "madaris-demo.mp4");

if (!existsSync(videoPath)) {
  console.log(`Demo video missing — fetching ${VIDEO_URL} …`);
  const res = await fetch(VIDEO_URL);
  if (!res.ok) {
    console.error(`Download failed: HTTP ${res.status}`);
    process.exit(1);
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");
  if (hash !== VIDEO_SHA256) {
    console.error(`Checksum mismatch for demo video:\n  expected ${VIDEO_SHA256}\n  got      ${hash}`);
    process.exit(1);
  }
  mkdirSync(path.dirname(videoPath), { recursive: true });
  writeFileSync(videoPath, bytes);
  console.log(`restored public/guide/madaris-demo.mp4 (${bytes.length} bytes, SHA-256 verified)`);
}

console.log("postinstall complete.");
process.exit(0);
