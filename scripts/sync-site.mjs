/**
 * Fork only: copies the free items that https://uiarc.dev serves into the working tree, so the `upstream-site` branch holds
 * upstream Arc as published. Upstream's GitHub repository only adds new items; changes to existing ones reach the site alone.
 *
 * Run it in a checkout of the `upstream-site` branch, never on main (see AGENTS.md, "Upstream"):
 *   node <path to main's>/scripts/sync-site.mjs
 * It writes registry.json, every listed source file, and public/r/<item>.json as the site serves it, removes source files
 * the site no longer lists, and refuses any item that is not free: Arc Pro source must never enter this repository.
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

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
let changed = 0;
for (const [target, list] of candidates) {
  const chosen = owner(target, list);
  if (list.some(c => c.content !== chosen.content)) disagreements.push(`${target} (from ${chosen.name})`);
  written.add(target);
  const previous = await readText(target);
  const next = sameEnding(chosen.content, previous);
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
const shaped = { ...registry, items: items.map(({ $schema: _schema, ...item }) => item) };
await writeFile("registry.json", `${JSON.stringify(shaped, null, 2)}\n`);

console.log(`${items.length} items, ${changed} files changed, ${removed.length} removed${removed.length ? `: ${removed.join(" ")}` : ""}`);
