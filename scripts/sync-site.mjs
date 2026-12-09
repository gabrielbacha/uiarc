/**
 * Fork only: copies the free items that https://uiarc.dev serves into the working tree, so the `upstream-site` branch holds
 * upstream Arc as published. Upstream's GitHub repository only adds new items; changes to existing ones reach the site alone.
 *
 * Run it in a checkout of the `upstream-site` branch, never on main (see AGENTS.md, "Upstream"):
 *   node <path to main's>/scripts/sync-site.mjs
 * It writes registry.json, every listed source file, and public/r/<item>.json as the site serves it, removes source files
 * the site no longer lists, and refuses any item that is not free: Arc Pro source must never enter this repository.
 *
 * The site serves files as installed: imports of other Arc files are rewritten to relative paths between install locations
 * (`@/lib/motion-tokens` becomes `../lib/motion-tokens`). This script turns them back into the specifiers the source uses
 * (the file's previous specifier for the same target, else `@/lib/...` for lib files and a relative path otherwise), then
 * checks that installing the result again gives exactly what the site serves.
 */
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { importSpecifiers, installPath, withRelativeImports } from "./registry-install.mjs";

const SITE = "https://uiarc.dev/r";
const ALLOWED_ROOTS = ["registry/", "lib/", "skills/", "types/"];

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}
async function readText(file) {
  try {
    return await readFile(file, "utf8");
  } catch {
    return null;
  }
}
function safePath(file) {
  const normal = path.posix.normalize(file);
  if (normal.startsWith("/") || normal.includes("..") || !ALLOWED_ROOTS.some(root => normal.startsWith(root))) throw new Error(`refusing to write ${file}`);
  return normal;
}
const isFile = async file => {
  try {
    return (await stat(file)).isFile();
  } catch {
    return false;
  }
};
const EXTENSIONS = ["", ".ts", ".tsx", ".css", ".module.css", "/index.ts", "/index.tsx"];
async function findFile(base) {
  for (const extension of EXTENSIONS) if (await isFile(`${base}${extension}`)) return `${base}${extension}`;
  return null;
}
/** The repo file a source specifier points at, as build-registry resolves it. */
const resolveFrom = file => specifier => {
  if (specifier.startsWith("./") || specifier.startsWith("../")) return findFile(path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier)));
  if (specifier.startsWith("@/")) return findFile(specifier.slice(2));
  return null;
};
/** installPath backwards: arc/lib/x is lib/x, arc/blocks/x and arc/<root file> live under registry/, arc/<item>/x under registry/components/. */
async function fromInstall(installed) {
  const rest = installed.slice("arc/".length);
  const options = rest.startsWith("lib/") ? [rest] : [`registry/components/${rest}`, `registry/${rest}`];
  for (const option of options) {
    const found = await findFile(option);
    if (found) return found;
  }
  return null;
}
const installed = async (file, specifier, resolve) => (await withRelativeImports(file, `"${specifier}"`, [specifier], resolve)).slice(1, -1);

/** Turns the site's install-relative imports in `content` back into source specifiers. */
async function asSource(file, content, previous) {
  if (!/\.(?:tsx?|css)$/.test(file)) return content;
  const resolve = resolveFrom(file);
  const known = new Map();
  if (previous !== null)
    for (const specifier of importSpecifiers(file, previous)) if (await resolve(specifier)) known.set(await installed(file, specifier, resolve), specifier);
  let next = content;
  for (const specifier of new Set(importSpecifiers(file, content))) {
    if (!specifier.startsWith(".")) continue;
    let source = known.get(specifier);
    if (!source) {
      const target = await fromInstall(path.posix.normalize(path.posix.join(path.posix.dirname(installPath(file)), specifier)));
      if (!target) continue;
      const bare = /\.tsx?$/.test(specifier) ? target : target.replace(/\.tsx?$/, "").replace(/\/index$/, specifier.endsWith("/index") ? "/index" : "");
      if (target.startsWith("lib/")) source = `@/${bare}`;
      else {
        source = path.posix.relative(path.posix.dirname(file), bare);
        if (!source.startsWith(".")) source = `./${source}`;
      }
    }
    if (source !== specifier) for (const quote of ['"', "'"]) next = next.replaceAll(`${quote}${specifier}${quote}`, `${quote}${source}${quote}`);
  }
  return next;
}

/** Keeps the line ending at the end of an existing file, so a sync changes only what upstream changed. */
function sameEnding(next, previous) {
  if (previous === null) return next;
  return previous.endsWith("\n") ? `${next.replace(/\n*$/, "")}\n` : next.replace(/\n+$/, "");
}

const registry = await getJson(`${SITE}/registry.json`);
const before = JSON.parse((await readText("registry.json")) ?? '{"items":[]}');

const items = [];
for (const entry of registry.items) {
  const tier = entry.meta?.tier;
  if (tier !== undefined && tier !== "free") {
    console.log(`skip ${entry.name}: tier ${tier}`);
    continue;
  }
  items.push(entry);
}

// Fetch in small batches, to be gentle with the site.
const fetched = [];
for (let i = 0; i < items.length; i += 8) {
  fetched.push(...(await Promise.all(items.slice(i, i + 8).map(async entry => ({ entry, text: await (await fetch(`${SITE}/${entry.name}.json`)).text() })))));
}

// Items bundle copies of the files they import, so one path can come from several items. The item that owns the file wins:
// the one whose folder holds it, else the item that lists the fewest files (arc-motion-tokens for lib/motion-tokens.ts).
const candidates = new Map();
for (const { entry, text } of fetched) {
  const item = JSON.parse(text);
  if (item.meta?.tier !== undefined && item.meta.tier !== "free") throw new Error(`${entry.name} is not free`);
  for (const file of item.files ?? []) {
    const target = safePath(file.path);
    if (!candidates.has(target)) candidates.set(target, []);
    candidates.get(target).push({ name: entry.name, count: item.files.length, content: file.content ?? "" });
  }
  await mkdir("public/r", { recursive: true });
  await writeFile(`public/r/${entry.name}.json`, text);
}
const owner = (target, list) =>
  list.find(c => target.split("/").includes(c.name)) ?? [...list].sort((a, b) => a.count - b.count || (a.name < b.name ? -1 : 1))[0];

const written = new Set();
const disagreements = [];
const pending = [];
let changed = 0;
// Write every file first, so new imports between new files resolve; then map imports back to source specifiers.
for (const [target, list] of candidates) {
  const chosen = owner(target, list);
  if (list.some(c => c.content !== chosen.content)) disagreements.push(`${target} (from ${chosen.name})`);
  written.add(target);
  const previous = await readText(target);
  pending.push({ target, served: chosen.content, previous });
  if (previous === null) {
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, chosen.content);
  }
}
const mismatches = [];
for (const { target, served, previous } of pending) {
  const next = sameEnding(await asSource(target, served, previous), previous);
  const again = /\.(?:tsx?|css)$/.test(target) ? await withRelativeImports(target, next, importSpecifiers(target, next), resolveFrom(target)) : next;
  if (again.replace(/\n+$/, "") !== served.replace(/\n+$/, "")) mismatches.push(target);
  if (next !== previous) {
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, next);
    changed++;
  }
}
if (disagreements.length) console.log(`items disagree on ${disagreements.length} files; kept the owner's copy: ${disagreements.join(", ")}`);

// Source files the previous registry listed and the site no longer does.
const removed = [];
for (const item of before.items ?? [])
  for (const file of item.files ?? []) {
    const target = path.posix.normalize(file.path);
    if (!written.has(target) && (await readText(target)) !== null) {
      await rm(target);
      removed.push(target);
    }
  }
const kept = new Set(items.map(item => item.name));
for (const item of before.items ?? []) if (!kept.has(item.name)) await rm(`public/r/${item.name}.json`, { force: true });

// registry.json in the repository's own shape: the site adds a $schema to every item.
const shaped = { ...registry, items: items.map(item => Object.fromEntries(Object.entries(item).filter(([key]) => key !== "$schema"))) };
await writeFile("registry.json", `${JSON.stringify(shaped, null, 2)}\n`);

if (mismatches.length) {
  console.error(`${mismatches.length} files do not install back to what the site serves: ${mismatches.join(" ")}`);
  process.exitCode = 1;
}
console.log(`${items.length} items, ${changed} files changed, ${removed.length} removed${removed.length ? `: ${removed.join(" ")}` : ""}`);
