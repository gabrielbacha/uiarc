/**
 * Fork only: keeps component styles on the theme tokens, so an app's arc-theme.css reaches every component.
 *   - A corner radius (border-*-radius, or a custom property named *radius) with a length must go through a var(),
 *     such as var(--radius-panel) or calc(7px * var(--radius-scale, 1)).
 *   - An interface duration under 300ms in a transition or animation must be a --duration-* token.
 * A line that ends in a comment starting with "fixed:" or "motion:" is a stated exception.
 *
 *   npm run check:tokens
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.name.endsWith(".module.css")) yield full;
  }
}

const RADIUS = /(?<![\w-])(?:border(?:-[a-z]+){0,2}-radius|--[a-z0-9-]*radius)\s*:\s*([^;}]+)/g;
const MOTION = /(?<![\w-])(?:transition|transition-duration|animation|animation-duration)\s*:\s*([^;}]+)/g;
const SHORT = /(?<![\w.-])(?:[1-9]\d?ms|[12]\d\dms|0?\.(?:0[1-9]|[12]\d?)\d*s)(?![\w-])/;

const breaches = [];
for await (const file of walk("registry")) {
  (await readFile(file, "utf8")).split("\n").forEach((line, index) => {
    if (/^\s*(?:\/\*|\*)/.test(line) || /\/\*\s*(?:fixed|motion):/.test(line)) return;
    for (const [, value] of line.matchAll(RADIUS)) {
      if (/\d(?:px|rem|em)\b/.test(value) && !/var\(/.test(value)) breaches.push(`${file}:${index + 1}  fixed radius "${value.trim()}": use a --radius-* token or calc(Npx * var(--radius-scale, 1))`);
    }
    for (const [, value] of line.matchAll(MOTION)) {
      const fixed = value.replace(/var\([^()]*(?:\([^()]*\))?[^()]*\)/g, "").match(SHORT);
      if (fixed) breaches.push(`${file}:${index + 1}  fixed duration "${fixed[0]}": use a --duration-* token`);
    }
  });
}

if (breaches.length) {
  console.error(`Token check failed:\n${breaches.map(breach => `  ${breach}`).join("\n")}`);
  process.exit(1);
}
console.log("Token check OK.");
