/**
 * Fork only: builds public/r/<item>.json from registry.json and the source, the way scripts/check-registry.mjs expects.
 * Upstream builds these files in a private repository; this fork builds its own.
 *
 * Two things differ from upstream's output, both applied here so registry.json itself stays identical to upstream:
 *   - registryDependencies on https://uiarc.dev/r/ point at this fork's registry (REGISTRY_BASE), so a project that installs
 *     from the fork gets the fork's tokens and components, not upstream's.
 *   - `motion` is listed as a dependency only when a file of the item really imports it, and a registry dependency on
 *     another item with code (a component or lib) only when a file of the item imports one of that item's files. The
 *     fork removed motion and helpers from many components without touching registry.json.
 *
 *   npm run build:registry            writes public/r
 *   npm run build:registry -- --check fails if public/r is not what this script would write
 */
import { readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { importSpecifiers, withRelativeImports } from "./registry-install.mjs";

export const REGISTRY_BASE = "https://raw.githubusercontent.com/gabrielbacha/uiarc/main/public/r/";
const UPSTREAM_BASE = "https://uiarc.dev/r/";

const check = process.argv.includes("--check");
const registry = JSON.parse(await readFile("registry.json", "utf8"));
const exists = async file => { try { return (await stat(file)).isFile(); } catch { return false; } };

async function findFile(importPath) {
  for (const candidate of [importPath, `${importPath}.ts`, `${importPath}.tsx`, `${importPath}.css`, `${importPath}.module.css`, path.join(importPath, "index.ts"), path.join(importPath, "index.tsx")]) {
    if (await exists(candidate)) return candidate;
  }
  return null;
}
const resolveFrom = file => specifier => {
  if (specifier.startsWith("./") || specifier.startsWith("../")) return findFile(path.normalize(path.join(path.dirname(file), specifier)));
  if (specifier.startsWith("@/")) return findFile(specifier.slice(2));
  return null;
};

const byName = new Map(registry.items.map(item => [item.name, item]));
const hasCode = item => item.files.some(file => /\.tsx?$/.test(file.path));

const stale = [];
for (const item of registry.items) {
  // Read every listed file, then keep the ones reachable by imports from the item's own folder (or all, for items such
  // as the foundation that have no folder of their own). Files a fork change stopped importing are not shipped.
  const read = new Map();
  for (const file of item.files) {
    const source = await readFile(file.path, "utf8");
    const specifiers = /\.(?:tsx?|css)$/.test(file.path) ? importSpecifiers(file.path, source) : [];
    const targets = [];
    for (const specifier of specifiers) { const target = await resolveFrom(file.path)(specifier); if (target) targets.push(path.normalize(target)); }
    read.set(path.normalize(file.path), { file, source, specifiers, targets });
  }
  const home = path.dirname(item.files[0].path);
  const roots = item.files.filter(file => path.dirname(file.path).startsWith(home) && /^registry\/(?:components|blocks)\//.test(home));
  const reachable = new Set(roots.length ? [] : item.files.map(file => path.normalize(file.path)));
  const queue = roots.map(file => path.normalize(file.path));
  while (queue.length) { const next = queue.pop(); if (reachable.has(next) || !read.has(next)) continue; reachable.add(next); queue.push(...read.get(next).targets); }
  const files = [];
  const imported = new Set();
  let importsMotion = false;
  for (const [key, { file, source, specifiers, targets }] of read) {
    if (!reachable.has(key)) continue;
    if (specifiers.some(specifier => specifier === "motion" || specifier.startsWith("motion/"))) importsMotion = true;
    for (const target of targets) imported.add(target);
    const content = specifiers.length || /\.(?:tsx?|css)$/.test(file.path) ? await withRelativeImports(file.path, source, specifiers, resolveFrom(file.path)) : source;
    files.push({ ...file, content });
  }
  const built = { $schema: "https://ui.shadcn.com/schema/registry-item.json", ...item, files };
  if (built.dependencies) built.dependencies = built.dependencies.filter(dependency => dependency !== "motion" || importsMotion);
  if (built.registryDependencies) built.registryDependencies = built.registryDependencies.filter(dependency => {
    const dep = dependency.startsWith(UPSTREAM_BASE) ? byName.get(dependency.slice(UPSTREAM_BASE.length).replace(/\.json$/, "")) : undefined;
    return !dep || !hasCode(dep) || dep.files.some(file => imported.has(path.normalize(file.path)));
  }).map(dependency => dependency.replace(UPSTREAM_BASE, REGISTRY_BASE));
  const out = `public/r/${item.name}.json`;
  const json = `${JSON.stringify(built)}`;
  if (check) {
    if (!(await exists(out)) || (await readFile(out, "utf8")) !== json) stale.push(out);
  } else {
    await writeFile(out, json);
  }
}

// registry.json itself is served too, for `shadcn` search and listing.
const index = `${JSON.stringify({ ...registry, homepage: "https://github.com/gabrielbacha/uiarc" }, null, 2)}\n`;
if (check) {
  if (!(await exists("public/r/registry.json")) || (await readFile("public/r/registry.json", "utf8")) !== index) stale.push("public/r/registry.json");
  if (stale.length) {
    console.error(`public/r is out of date (run npm run build:registry):\n${stale.map(file => `  - ${file}`).join("\n")}`);
    process.exit(1);
  }
  console.log(`public/r is up to date: ${registry.items.length} items.`);
} else {
  await writeFile("public/r/registry.json", index);
  console.log(`Built ${registry.items.length} items into public/r.`);
}
