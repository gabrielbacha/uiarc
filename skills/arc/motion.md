# Arc motion (gbarc fork)

This is the calm fork of Arc (registry `@gbarc`, https://github.com/gabrielbacha/uiarc). Its components animate only
feedback: a press, an open or close, a toggle, the selection indicator, a drag, progress. Everything here follows the
fork's `MOTION.md`; where upstream Arc's docs suggest more motion, this file wins.

## Contents
- Tokens
- Rules
- Patterns with code
- Reduced motion

## Tokens

CSS first. The variables come from `foundation.css`:

| Variable | Value | Use for |
| --- | --- | --- |
| `--duration-instant` | 100ms | Press feedback |
| `--duration-fast` | 120ms | Colour and opacity changes, menus opening |
| `--duration-exit` | 100ms | Anything leaving: exits are faster than entrances |
| `--duration-standard` | 160ms | Overlays entering, indicators moving |
| `--duration-considered` | 220ms | The rare larger reveal; nothing runs longer |
| `--ease-out` | `cubic-bezier(.23, 1, .32, 1)` | Every entrance and move |

From script, `@/components/arc/lib/motion-tokens` has the same durations in seconds and two springs, `spring.snappy`
(0.18s) and `spring.smooth` (0.22s), both `bounce: 0`. Use a spring only where a gesture hands over velocity: a drag, a
swipe, a fling, a scrub. There is no blur group.

## Rules

1. Animate only `transform` and `opacity`. Height may animate only through a measured CSS variable (Radix's
   `--radix-accordion-content-height`, or one you set from a ResizeObserver) with a CSS transition. Never animate `filter`,
   `backdrop-filter`, `width`, or `left`/`top`.
2. Drive state animation from Radix attributes in CSS: `[data-state="open"]`, `[data-highlighted]`, `[data-state="checked"]`.
   Radix waits for an exit keyframe before it unmounts, so no `forceMount` or `AnimatePresence` is needed for overlays.
3. Text that changes swaps at once. No crossfades, rolls, letter or word staggers, or width that follows new text.
4. Numbers jump to their new value with `font-variant-numeric: tabular-nums`. `animated-counter` is an effects item for a
   marketing moment, not for product UI.
5. Presses: `:active { scale: .97 }` over `--duration-instant` (`.96` for icon buttons). An element that anchors a popover
   or menu answers its press with colour, because the popup positions against the pressed size.
6. Menus and selects open in 120ms (opacity and scale .98 from the Radix transform origin) and close at once.
7. Overlays: a plain dim backdrop, content in at opacity plus scale .98 over `--duration-standard`, out at opacity over
   `--duration-exit`.
8. No hover lifts, image zooms, scroll-in entrances, draw-in charts, or idle loops. A loop is allowed only while it shows
   live status (a spinner).
9. Effects items (`text-shimmer`, `wave-text`, `text-morph`, `text-reveal`, `slot-text`, `in-view-title`,
   `animated-counter`, `elastic-slider`) exist for decoration. Use them sparingly, never in routine product UI, and never
   inside another component.

## Patterns with code

Selected indicator moved by CSS variables (what `tabs` and `segmented-control` do):

```css
.indicator {
  translate: var(--indicator-x) 0;
  width: var(--indicator-width);
  transition: translate var(--duration-standard) var(--ease-out), width var(--duration-standard) var(--ease-out);
}
```

Set `--indicator-x` and `--indicator-width` from the active element's `offsetLeft` and `offsetWidth` in a ResizeObserver.

Menu or popover that opens fast and closes at once:

```css
.menu { transform-origin: var(--radix-dropdown-menu-content-transform-origin); }
.menu[data-state="open"] { animation: menu-in var(--duration-fast) var(--ease-out); }
@keyframes menu-in { from { opacity: 0; scale: .98; } }
```

Disclosure that animates its height through a measured variable:

```css
.panel[data-state="open"] { animation: panel-open var(--duration-considered) var(--ease-out); }
.panel[data-state="closed"] { animation: panel-close var(--duration-exit) var(--ease-out); }
@keyframes panel-open { from { height: 0; } to { height: var(--radix-accordion-content-height); } }
@keyframes panel-close { from { height: var(--radix-accordion-content-height); } to { height: 0; } }
```

Hover and press:

```css
.row { transition: background-color var(--duration-fast) var(--ease-out); }
.row:hover, .row[data-selected] { background: var(--surface-muted); }
.press { transition: scale var(--duration-instant) var(--ease-out); }
.press:active { scale: .97; }
@media (prefers-reduced-motion: reduce) { .press, .row { transition: none; } .press:active { scale: none; } }
```

Save confirmation in place: pass the promise to the Arc item (`onConfirm`, `onSave`) or set `loading` on `button`, then
change its label to "Saved". Do not add a toast for a foreground action.

## Reduced motion

`foundation.css` shortens the movement durations under `prefers-reduced-motion: reduce`. Each CSS animation also has a
`@media (prefers-reduced-motion: reduce)` rule that keeps the fade and drops the movement. A component that still uses
`motion` reads `useReducedMotion()` and sets `{ duration: 0 }` for travel. Keep the final state, focus, and feedback.
