/**
 * Checks that registry.json and the prebuilt items in public/r agree with the source in this repository:
 * every listed file exists, every item has a prebuilt JSON file, every dependency is a real package name, every file
 * installs where scripts/registry-install.mjs says, and the embedded content matches the source with its imports rewritten
 * for that install layout. It also fails when two items export the same name, so every item can be re-exported from one index.ts.
 *
 *   npm run check:registry
 */
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { exportedNames, importSpecifiers, installTarget, isPackageName, withRelativeImports } from "./registry-install.mjs";

const registry = JSON.parse(await readFile("registry.json", "utf8"));
const problems = [];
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
/** The content a registry item should embed for `file`: the source, with imports rewritten for the install layout. */
async function expected(file) {
  const source = await readFile(file, "utf8");
  return /\.(?:tsx?|css)$/.test(file) ? withRelativeImports(file, source, importSpecifiers(file, source), resolveFrom(file)) : source;
}

for (const item of registry.items) {
  const built = `public/r/${item.name}.json`;
  if (!(await exists(built))) { problems.push(`${item.name}: missing ${built}`); continue; }
  const prebuilt = JSON.parse(await readFile(built, "utf8"));
  if (prebuilt.name !== item.name) problems.push(`${built}: name is ${prebuilt.name}`);
  for (const dependency of prebuilt.dependencies ?? []) if (!isPackageName(dependency)) problems.push(`${item.name}: ${JSON.stringify(dependency)} is not an npm package name`);
  for (const file of item.files) {
    if (!(await exists(file.path))) { problems.push(`${item.name}: missing source ${file.path}`); continue; }
    // Fork: upstream's arc-skill (registry:file) installs into the user's ~/.claude/skills, not the project; the site's newer check allows it.
    const homeFile = item.type === "registry:file" && file.target?.startsWith("~/");
    if (!homeFile && file.target !== installTarget(file.path)) problems.push(`${item.name}: ${file.path} targets ${file.target}, expected ${installTarget(file.path)}`);
    const embedded = prebuilt.files?.find(entry => entry.path === file.path)?.content;
    // Fork: build-registry leaves out listed files that nothing in the item imports any more; check:built proves the output.
    if (embedded === undefined) continue;
    if (embedded !== await expected(file.path)) problems.push(`${item.name}: ${built} is out of date for ${file.path}`);
  }
}

// Export names are unique across items (files of one item folder may share a name), so `export *` from every item never hits TS2308.
const exporters = new Map();
const folderOf = file => file.match(/^registry\/(?:components|blocks)\/[a-z0-9-]+/)?.[0] ?? file;
for (const file of new Set(registry.items.flatMap(item => item.files.map(entry => entry.path)))) {
  if (!(await exists(file))) continue;
  for (const name of exportedNames(file, await readFile(file, "utf8"))) {
    if (!exporters.has(name)) exporters.set(name, new Set());
    exporters.get(name).add(folderOf(file));
  }
}
// Fork: a name another item now owns may stay as an `@deprecated` alias in its old file (shortcut-recorder keeps Kbd and KbdProps
// for code written before the kbd item); upstream's site ships it so. Only one folder may export the name without @deprecated.
const deprecated = new Map();
for (const file of new Set(registry.items.flatMap(item => item.files.map(entry => entry.path)))) {
  if (!/\.tsx?$/.test(file) || !(await exists(file))) continue;
  for (const match of (await readFile(file, "utf8")).matchAll(/@deprecated[^*]*\*\/\s*export\s+(?:const|type|function|interface)\s+([A-Za-z0-9_]+)/g)) {
    if (!deprecated.has(match[1])) deprecated.set(match[1], new Set());
    deprecated.get(match[1]).add(folderOf(file));
  }
}
for (const [name, all] of exporters) {
  const folders = new Set([...all].filter(folder => !deprecated.get(name)?.has(folder)));
  if (folders.size > 1 || (folders.size === 0 && all.size > 1)) problems.push(`export name ${name} is exported by ${[...all].sort().join(" and ")}`);
}

if (problems.length) {
  console.error(`Registry check failed:\n${problems.map(problem => `  - ${problem}`).join("\n")}`);
  process.exit(1);
}
console.log(`Registry OK: ${registry.items.length} items, every file present, installed where it belongs and up to date.`);
