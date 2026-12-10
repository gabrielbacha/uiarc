# Motion rules for this fork

Arc animates almost everything. This fork keeps animation only where it tells the user something, and makes what is left cheap.
The rules come from comparing Arc with coss ui, Pace UI, Animate UI and Kokonut UI: coss feels the snappiest because it
animates less and does it in CSS. Every component in `registry/` follows these rules; `scripts/check-motion.mjs` (part of
`npm run check`) fails when a file breaks the mechanical ones.

## 1. What may animate

Only feedback that a state changed:

- press (buttons, pressable rows)
- open and close (dialog, drawer, popover, menu, select, tooltip, toast)
- toggle and check (switch, checkbox, radio)
- the selection indicator (tabs, segmented control, toggle group)
- drag and gesture (sheet drag, swipe, slider thumb, reorder)
- progress and loading (spinner, progress fill, skeleton pulse, typing dots)

Not by default: text blur swaps when a label changes, number rolls and count-ups, per-letter or per-word staggers, list
item staggers, charts drawing in when scrolled into view, idle loops, hover lifts or image zooms on cards and containers,
width or height morphs when content changes, highlights that glide between menu items.

When content changes, it changes at once. A changed label does not animate; a new error message appears without a height
animation.

## 2. Properties

- Animate `transform` (or the separate `translate`, `scale`, `rotate`) and `opacity` only.
- Height may animate only through a measured CSS variable and a CSS transition or keyframes (accordion: Radix's
  `--radix-accordion-content-height`). Never spring `height: auto` in JavaScript.
- No animated `filter` or `backdrop-filter`. Overlays get a plain dim backdrop.
- List transition properties. Never `transition: all`.
- Never animate a width, or a CSS variable on a large container such as the app shell: WebKit (Safari, Tauri on macOS)
  lays out and repaints the whole page on every frame. Move the element with `transform` and let its space open in one step.
- No `AnimatePresence mode="popLayout"` outside the effects components: Motion adds a `<style>` block on every exit, which
  makes WebKit restyle the whole window.

## 3. Timing

| Use | Duration | Token |
|---|---|---|
| Press, colour, hover | 100–120ms | `--duration-instant`, `--duration-fast` / `duration.instant`, `duration.fast` |
| Exit | 100ms | `--duration-exit` / `duration.exit` |
| Enter (overlay, indicator) | 160ms | `--duration-standard` / `duration.standard` |
| Larger reveal (accordion, sheet) | 220ms | `--duration-considered` / `duration.considered` |

- Nothing runs longer than 240ms, except a gesture settling after release.
- Entrances use one ease-out curve: `--ease-out` / `ease.out`, `cubic-bezier(.23, 1, .32, 1)`.
- Exits are faster than entrances.
- Overlays enter from `scale(.98)` and opacity 0, from the trigger side (Radix `--radix-*-transform-origin`). Menus and
  select close at once.

## 4. Engine

- CSS first: transitions or keyframes on Radix `data-state`, `data-side`, `[data-highlighted]` and `[data-disabled]`.
  Radix keeps a closing element mounted until its CSS exit animation ends, so exits need no JavaScript.
- `motion` only for gestures (drag with velocity, swipe, throw), and for the few layouts that must be measured every frame
  of a gesture. A component that no longer needs `motion` stops importing it, and the registry build drops `motion` from its
  dependencies.
- Springs only where a gesture hands over velocity: `bounce: 0`, `visualDuration` at most 0.22 (`spring.snappy`,
  `spring.smooth`).

## 5. Reduced motion

- `foundation.css` sets the movement durations to 0 under `prefers-reduced-motion: reduce`; opacity fades stay.
- A component that still uses `motion` (gestures, effects) checks `useReducedMotion` itself and turns movement into a
  fade or a jump. CSS-only components put their animation off in a `prefers-reduced-motion` rule. There is no app-wide
  `MotionConfig`: it would make every item that includes `ArcProvider` depend on `motion`.

## 6. Effects components

These components exist to be decorative and are only used when someone picks them. They keep their animation, tagged with
the category `effects`, but must not do work every frame when they are off screen, and no other component may depend on
them: `slot-text`, `text-morph`, `text-reveal`, `in-view-title`, `animated-counter`, `elastic-slider`,
`text-shimmer`, `wave-text`.

## 7. Props

Public props stay as they are, so the upstream docs at https://uiarc.dev still describe every component. A prop that only
controlled an animation this fork removed is still accepted and does nothing; `CHANGES-FORK.md` lists them.

## Allowlist for check-motion

`scripts/check-motion.mjs` reports these outside the effects components: `filter`/`backdrop-filter` with `blur(`,
`layoutId`, `layout` props, `mode="popLayout"`, `whileHover`, `transition: all`, and `animate(` on width or height. A
real exception goes into `ALLOW` in that script with a one-line reason.
