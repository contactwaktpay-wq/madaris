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
process.exit(restore.status ?? 0);
