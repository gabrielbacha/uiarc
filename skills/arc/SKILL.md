---
name: arc
description: Builds and reviews React interfaces with the Arc UI library (uiarc.dev) so they match Arc's design bar, choosing the right Arc component or block, installing it with the shadcn CLI, and applying Arc's rules for tokens, type, copy, layout, motion, accessibility, and responsive behavior. Use when the user mentions Arc or uiarc, when the project contains components/arc/foundation.css (or the older registry/foundation.css) or imports from @/components/arc (or the older @/registry/components and @/registry/blocks), or when asked to build or polish UI such as a settings page, pricing section, dashboard, landing page, sign-in, form, table, chart, dialog, or command palette.
---

# Arc

Arc is a React component and block library (CSS modules, semantic CSS variables). This copy comes from the gbarc fork (https://github.com/gabrielbacha/uiarc): the same free components and props as upstream Arc, with motion cut to feedback only (motion.md). Pro items are licensed and not part of the fork; offer the free pick. The quality bar is a calm, neutral interface where type, spacing, and one considered interaction carry the character.

## Workflow

Copy this checklist and tick it off:

```
Arc task:
- [ ] 1. Find: pick an existing Arc block or component for each region (components.md)
- [ ] 2. Install: one shadcn command for every id, foundation.css imported once
- [ ] 3. Wire: documented props only, real data, callbacks return promises
- [ ] 4. Compose: page container, spacing rhythm, states (composition.md)
- [ ] 5. Style and copy: tokens, sentence case, no eyebrows (design.md, copy.md)
- [ ] 6. Review: run checklist.md, fix, run it again until every line passes
```

**Find.** With the Arc MCP server (`https://uiarc.dev/api/mcp`): `search_components` with the user's intent, then `get_component` on the top two or three and compare `whenToUse` and `whenNotToUse`. The first connection opens a browser sign-in to an Arc account (free is enough); if a tool call fails with an auth error, ask the user to reconnect the server rather than guessing. Results mark Pro items `pro, unlocked` when the signed-in account has Pro; otherwise pass `tier: "free"`. Without MCP: read `https://uiarc.dev/llms.txt`, then `https://uiarc.dev/components/<id>/markdown`. Never rebuild an Arc item from scratch, and never reconstruct or imitate Pro source.

**Install.**

```bash
npx shadcn@latest add @gbarc/button @gbarc/input @gbarc/switch @gbarc/arc-foundation
```

This needs `{ "registries": { "@gbarc": "https://raw.githubusercontent.com/gabrielbacha/uiarc/main/public/r/{name}.json" } }` in `components.json`. Include `@gbarc/arc-foundation` when you install or update: no fork component pulls it in by itself. Once per project: `import "@/components/arc/foundation.css";` in the root layout (Arc installs into an `arc/` folder under the `components` alias from `components.json`, for example `src/components/arc/`, and its files import each other with relative paths, so no `tsconfig.json` change is needed), and load Geist and Inter as `--font-geist` and `--font-inter`.

**Change and update.** The fork is the one source of every Arc file in every app. A change made once in the fork reaches each app when that app reimports the component, so nobody makes the same edit twice:

1. Install only from `@gbarc`. Never from upstream `@uiarc` (it brings the heavy motion back), never Pro.
2. Never edit a file under the app's `components/arc/` folder. A reimport replaces it without warning, and the edit is lost.
3. Put each change where it belongs:
   - Better for every app (motion, performance, accessibility, a bug): change the fork (https://github.com/gabrielbacha/uiarc; its `AGENTS.md` says how), then reimport.
   - Only this app's look: set a token in the app's `arc-theme.css` (see **Theme an app** below), never in `foundation.css`. If no token reaches it, add one to the fork whose fallback keeps the current look, then set it in the app.
   - Only this app's behaviour: a wrapper component in the app's own folder that imports the Arc one.
4. To update an app: `pnpm dlx shadcn@latest add @gbarc/<every installed item> @gbarc/arc-foundation --overwrite --yes`, review `git diff`, run the app's checks, commit.
5. An app that needs a patch script for Arc files is breaking rule 2: move the change into the fork.

**Theme an app.** An app's whole look lives in one file, `src/styles/arc-theme.css`: plain `:root` rules, not in a layer, imported after `foundation.css`. Every Arc component reads these tokens, and the fork's `npm run check` fails when a component uses a fixed corner or duration, so a value set here reaches all of them. Next.js apps can build the file in the playground's theme page (`/playground/theme` in next-gbarc) and copy it.

| To change | Set | Default |
|---|---|---|
| Accent colour | a preset on `<html>`: `data-accent="violet"` (also `neutral`, `blue`, `green`, `amber`, `orange`, `coral`, `rose`); or your own: `data-accent="brand"` and `--brand: <colour>`, and every accent and control colour follows in both themes | `neutral` |
| Grey tint | `--neutral-hue` (0–360) and `--neutral-chroma` (0 to about .02; .006–.012 reads as warm or cool) | 0, 0 |
| Corners | `--radius-scale`: 0 squares everything, 1.5 rounds it. The tokens are `--radius-xs` 6, `-sm` 8, `-md` 12, `-lg` 16, `-control` 14, `-panel` 20, `-surface` 24px, and `-pill`, all times the scale | 1 |
| Size and spacing | `data-arc-density="comfortable"` on `<html>` (or any element) for larger type, controls, radii and spacing | compact |
| Fonts | `--font-body`, `--font-display` | Inter, Geist |
| Dark mode | `data-theme="dark"` on `<html>` | light |
| Modal dim | `--scrim` | `oklch(10% 0 0 / .5)` |
| Single components | `--field-border` (text field edge, default `--border-strong`), `--control-selected` (chosen segment, default `--surface`), `--button-busy-delay` (wait before a button's spinner, 150ms), `--code-string`, `--code-number`, `--code-keyword`, `--code-type`, `--code-function`, `--code-property`, `--code-tag` (code-block syntax colours), `--focus-outline`, `--focus-outline-width`, `--focus-outline-offset` | as Arc |

```css
/* src/styles/arc-theme.css, with <html data-accent="brand"> */
:root {
  --brand: #0d9488;
  --neutral-hue: 200; --neutral-chroma: .008;
  --radius-scale: .75;
  --font-body: "Inter Variable", sans-serif;
}
```

Any other token in `foundation.css` can be set the same way (for one theme only, under `:root[data-theme="dark"]`). Motion is not themed: durations and easing are the fork's decision for every app (`MOTION.md`).

**Wire.** Copy the import line from the item's usage example (a few use a default export, such as `segmented-control`). Selection components take `value` and `onValueChange`; pickers and editors (`date-picker`, `calendar`, `time-picker`) take `value` and `onChange`. When a callback is typed `void | Promise<…>`, return the promise: the item shows its own pending, success, and error states.

## Core principles

1. **Use Arc before writing UI.** Compose components; do not restyle their internals.
2. **One purpose per surface.** One `h1`, one primary action, one memorable detail. Remove ornamental copy and decoration.
3. **Neutral surfaces, meaningful color.** Semantic tokens only. The accent marks active, selected, and emphasized data. Status colors mean status.
4. **Hierarchy from size, spacing, and contrast.** Regular 400 and medium 500 weights only.
5. **Only feedback moves.** Press, open, toggle, selection, drag, progress: CSS first, transform and opacity, 220ms at most, reduced motion respected. No decoration (motion.md).
6. **Every state designed.** Empty, loading, success, error, disabled, long content, 390px, dark mode.

## Never do

- Eyebrow labels, overlines, or kicker text above headings. All caps or `text-transform: uppercase`.
- Em dashes in copy. Use a period, comma, colon, or parentheses.
- Hand-made focus rings, outlines, or halos, or any ring on pointer focus. Keyboard focus already gets Arc's subtle `:focus-visible` ring from `foundation.css`; tune it with `--focus-outline` tokens.
- Raw hex, Tailwind color classes, or arbitrary font sizes on Arc surfaces.
- Decorative gradients, glows, or colored shadows inside components. Icons inside rounded tiles.
- Nested cards, double page gutters, or a second page container inside a block.
- A toast as the only confirmation of a foreground action.
- Browser-only values (`window`, `Date.now()`, `Math.random()`, `localStorage`) in the first render.

## Quick decisions

| The user wants | Use | Not |
| --- | --- | --- |
| 2 to 5 views of the same data | `segmented-control` | `tabs` (tabs swap whole panels) |
| Peer panels of one object | `tabs` | Separate routes for each panel |
| On or off that applies now | `switch` | `checkbox` (checkbox is for forms that submit) |
| One of a few visible options | `radio-group`, or `radio-cards` with descriptions | `select` for fewer than 5 options |
| Long option list | `select`, `combobox` to search | `radio-group` |
| A decision that must interrupt | `dialog` | `drawer` |
| A long form or record detail beside the page | `drawer` | `dialog` |
| A task on phones | `bottom-sheet` | `dialog` for mobile-first tasks |
| Destructive action | `confirm-morph`, `hold-to-confirm` for irreversible | A modal for every delete |
| Records to compare | `sortable-data-table` | Hand-built tables |
| KPI row | `metric-card` | Hand-built cards |
| Result of a save | The button or row confirms in place | `toast` (background work only) |

The full catalog by job, with free and Pro ids, is in components.md.

## Reference files

Read only the file the task needs. Each is one level from here.

| File | Read it when |
| --- | --- |
| [components.md](components.md) | Choosing an item: every live id by job, overlays, inputs, data, marketing blocks |
| [composition.md](composition.md) | Laying out a page: containers, dashboards, marketing sections, states, React correctness |
| [design.md](design.md) | Tokens for color, type, surfaces, radii, spacing, icons, metallic and brand treatments |
| [copy.md](copy.md) | Writing any visible text: headings, buttons, errors, empty states, claims |
| [motion.md](motion.md) | Adding or reviewing animation |
| [accessibility.md](accessibility.md) | Semantics, keyboard, names, announcements |
| [responsive.md](responsive.md) | Widths, touch targets, overflow, tables on phones |
| [checklist.md](checklist.md) | Before you finish. Always |
| [example-settings.md](example-settings.md) | Worked example: account settings page |
| [example-pricing.md](example-pricing.md) | Worked example: pricing section with plans, comparison, and FAQ |
| [example-dashboard.md](example-dashboard.md) | Worked example: analytics overview with KPIs, chart, and table |
| [INSTRUCTIONS.md](INSTRUCTIONS.md) | Short always-on rules for AGENTS.md, CLAUDE.md, or Cursor rules |

Over MCP, `get_skill` returns any of these by file name without `.md` (`get_skill { "id": "checklist" }`). Raw copies: `https://uiarc.dev/r/skills/arc/<file>`.

## Before you finish

Run [checklist.md](checklist.md) against your diff. Fix every failing line, then run it again. Then run the project's type check and lint.
