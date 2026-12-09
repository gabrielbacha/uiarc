/**
 * Fork only: builds public/r/<item>.json from registry.json and the source, the way scripts/check-registry.mjs expects.
 * Upstream builds these files in a private repository; this fork builds its own.
 *
 * Two things differ from upstream's output, both applied here so registry.json itself stays identical to upstream:
 *   - registryDependencies on https://uiarc.dev/r/ point at this fork's registry (REGISTRY_BASE), so a project that installs
 *     from the fork gets the fork's tokens and components, not upstream's.
 *   - `motion` is listed as a dependency only when a file of the item really imports it.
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

const stale = [];
for (const item of registry.items) {
  const files = [];
  let importsMotion = false;
  for (const file of item.files) {
    const source = await readFile(file.path, "utf8");
    const specifiers = /\.(?:tsx?|css)$/.test(file.path) ? importSpecifiers(file.path, source) : [];
    if (specifiers.some(specifier => specifier === "motion" || specifier.startsWith("motion/"))) importsMotion = true;
    const content = specifiers.length || /\.(?:tsx?|css)$/.test(file.path) ? await withRelativeImports(file.path, source, specifiers, resolveFrom(file.path)) : source;
    files.push({ ...file, content });
  }
  const built = { $schema: "https://ui.shadcn.com/schema/registry-item.json", ...item, files };
  if (built.dependencies) built.dependencies = built.dependencies.filter(dependency => dependency !== "motion" || importsMotion);
  if (built.registryDependencies) built.registryDependencies = built.registryDependencies.map(dependency => dependency.replace(UPSTREAM_BASE, REGISTRY_BASE));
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
