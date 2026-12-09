/**
 * Fork only: checks the mechanical rules of MOTION.md in registry/ and lib/. Prints every breach with file:line and fails
 * when there is one, except in the effects components and the ALLOW list.
 *
 *   npm run check:motion            fail on breaches
 *   npm run check:motion -- --count print a count per rule and per component, never fail
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

/** Components whose purpose is decoration (MOTION.md section 6). */
const EFFECTS = new Set(["slot-text", "text-morph", "text-reveal", "in-view-title", "animated-counter", "elastic-slider", "text-shimmer", "wave-text"]);

/** Real exceptions: "<path>:<rule>" with the reason. */
const ALLOW = new Map([
  // ["registry/components/foo/foo.tsx:layoutId", "why"],
]);

const RULES = [
  { id: "blur", test: line => /(?<![.\w])blur\(/.test(line) && !/\bblur\(\s*0(?:px)?\s*\)/.test(line), why: "animated or static blur filter" },
  { id: "backdrop-filter", test: line => /backdrop-filter\s*:(?!\s*none)/.test(line) || /backdropFilter/.test(line), why: "backdrop-filter" },
  { id: "layoutId", test: line => /\blayoutId\s*=/.test(line), why: "shared layout animation" },
  { id: "layout", test: line => /<motion\.[a-zA-Z]+[^>]*\slayout(?:=|\s|>|$)/.test(line) || /^\s*layout(?:="position"|=\{[^}]*\}|)\s*$/.test(line), why: "layout projection" },
  { id: "popLayout", test: line => /mode=["']popLayout["']/.test(line), why: "popLayout presence" },
  { id: "whileHover", test: line => /\bwhileHover\b/.test(line), why: "hover animation in JS" },
  { id: "transition-all", test: line => /transition\s*:\s*all\b/.test(line) || /transition-property\s*:\s*all\b/.test(line), why: "transition: all" },
  { id: "size-animate", test: line => /animate\(\s*(?:width|height)\b/.test(line) || /\b(?:animate|initial|exit)=\{\{[^}]*\b(?:height|width)\s*:/.test(line), why: "animated width or height" },
];

const countMode = process.argv.includes("--count");

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (/\.(?:tsx?|css)$/.test(entry.name)) yield full;
  }
}

const componentOf = file => file.match(/^registry\/(?:components|blocks)\/([a-z0-9-]+)/)?.[1] ?? file;
const breaches = [];
for (const root of ["registry", "lib"]) {
  for await (const file of walk(root)) {
    if (EFFECTS.has(componentOf(file))) continue;
    const lines = (await readFile(file, "utf8")).split("\n");
    lines.forEach((line, index) => {
      if (/^\s*(?:\/\/|\*|\/\*)/.test(line)) return;
      for (const rule of RULES) {
        if (rule.test(line) && !ALLOW.has(`${file}:${rule.id}`)) breaches.push({ file, line: index + 1, rule });
      }
    });
  }
}

if (countMode) {
  const byRule = new Map();
  const byComponent = new Map();
  for (const { file, rule } of breaches) {
    byRule.set(rule.id, (byRule.get(rule.id) ?? 0) + 1);
    byComponent.set(componentOf(file), (byComponent.get(componentOf(file)) ?? 0) + 1);
  }
  console.log(`${breaches.length} breaches in ${byComponent.size} components`);
  for (const [id, count] of [...byRule].toSorted((a, b) => b[1] - a[1])) console.log(`  ${id}: ${count}`);
  console.log([...byComponent].toSorted((a, b) => b[1] - a[1]).map(([name, count]) => `${name} ${count}`).join(", "));
  process.exit(0);
}
if (breaches.length) {
  console.error(`Motion check failed (MOTION.md):\n${breaches.map(({ file, line, rule }) => `  ${file}:${line}  ${rule.id}: ${rule.why}`).join("\n")}`);
  process.exit(1);
}
console.log("Motion check OK.");
