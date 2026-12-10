# What this fork changes

Changes from upstream Arc, newest at the top. The rules behind them are in `MOTION.md`.

## Theming through tokens (2026-12-10)

An app sets its whole look in one file (`arc-theme.css`, the arc skill's "Theme an app"), and every component follows it.
With no settings the look is unchanged, apart from two scrims that differed by a few percent.

- **Corners.** About 200 fixed px radii in 61 components and blocks now use tokens. Sizes equal to a token use it; the
  rest are `calc(Npx * var(--radius-scale, 1))`, so each corner keeps its size. New: `--radius-scale` (multiplies every
  radius), `--radius-xs` 6px, `--radius-sm` 8px, `--radius-md` 12px, `--radius-lg` 16px. `--radius-pill` scales too, so
  0 squares the whole UI.
- **Grey tint.** Every grey takes `--neutral-hue` and `--neutral-chroma` (default 0, so unchanged).
- **Your own accent.** `data-accent="brand"` with `--brand: <colour>` works out every accent and control colour in both
  themes with relative colour (the brand as it is where that is unsupported).
- **Durations.** `--duration-hover` (80ms) replaces the fixed highlight durations in combobox, time-picker and
  number-field (whose 60ms is now 80ms).
- **Scrim.** `--scrim` for dialog, card, drawer, bottom-sheet, user-menu and site-header. Lighter dims mix it with
  transparent at their old strength; bottom-sheet's dark dim moved from black at .52 to the scrim.
- **code-block** syntax colours take `--code-string`, `--code-number` and the other roles, with the old values as defaults.
- `npm run check` runs `scripts/check-tokens.mjs`: it fails on a fixed radius, or a fixed duration under 300ms, in a
  component's CSS, unless the line ends in a `/* fixed: … */` reason.

## Fixes from the Tauri template (2026-12-10)

The Tauri template used to re-apply 28 local edits to upstream Arc after each install. Judged against the fork, most
were already solved here (menus open at once, the dialog's .98 entrance, the sortable table no longer tracks its width
in state, the switch gets the foundation's keyboard outline) or did nothing (a passive scroll listener). Taken in:

- **button**: floating-layer anchors are matched by `aria-expanded` instead of `data-state`, because a tooltip sets
  `data-state` on its trigger and every button with a hint lost its press. The spinner waits `--button-busy-delay`
  (150ms) before it covers the label, in CSS, so quick actions never flash it; `aria-busy` still follows `loading` at once.
  A pressed ghost button fills deeper than its hover.
- **input, textarea, password-field, password-strength**: an invalid field adds a 1px inner red line on focus; before,
  its red border hid the focus change.
- **Tokens with fallbacks that keep the look**: `--field-border` on text fields (input, textarea, password-field,
  password-strength, phone-input, money-input, search-field); `--control-selected` on segmented-control's chosen segment.
- `MOTION.md`: the WebKit rules (no animated widths or container variables, no `popLayout`).
- **sparkline**: the value never wraps ("44 ms" broke onto two lines in a narrow card); the label truncates instead.

## Caught up with uiarc.dev (2026-12-10)

Upstream's GitHub repository stopped receiving changes to existing items on 2026-11-01; the site kept publishing. The
fork now tracks the site: `scripts/sync-site.mjs` writes it into the `upstream-site` branch, which `main` merges
(AGENTS.md, "Upstream"). This first merge took in 149 changed files and three new items. Most site changes retuned
motion the fork had already removed (spring and duration tokens, glides that land at once on keyboard moves, entry
scales); those were dropped. Carried over:

- **Compact scale.** Upstream's new default: smaller type, controls and radii, `--text-field` (16px on phones, so iOS never
  zooms a focused field), and `data-arc-density="comfortable"` for the earlier scale. Fields across the library use
  `--text-field`; chip-group, number-field, code-block, user-menu, json-viewer and hero-section follow the new sizes.
- **Touch targets.** Close buttons in dialog, drawer, card and bottom-sheet stay 2rem with a 40px invisible ring on coarse
  pointers; small buttons get 44px; chips fill the row gap; copy-button icon buttons get 40px.
- **Props and exports.** segmented-control `fullWidth`; expanding-search `anchor="center"`; copy-button `CopyGlyph` (its
  `pulse` and `reduced` props do nothing in the fork: there is no drawn tick); shortcut-recorder's `Kbd` renamed
  `ShortcutKbd` (old names kept as deprecated aliases).
- **Fixes.** The iOS copy fix in `use-copy-feedback`; json-viewer imports `writeClipboard` (upstream fixed the self-call the
  fork had fixed); textarea `resize: none` on touch; button `touch-action: manipulation`; progress' completion colour waits
  for the fill; password-strength and notification-center ticks pop from .7.
- **New items.** `kbd`: still, with a plain CSS press. `wave-text`: an effects item; the fork stops its frame loop off
  screen and under reduced motion, and sets `will-change` only while letters move. `arc-skill`: upstream's Claude skill,
  with the fork's motion rules (`skills/arc/motion.md`, checklist, instructions) and `@gbarc` install names.
- **Fork's own.** tabs and segmented-control scroll their strip smoothly through CSS `scroll-behavior` under
  `prefers-reduced-motion: no-preference` instead of a JS `matchMedia` hook (which broke under jsdom and ignored an
  app's own reduced-motion setting). search-field `hideLabel` (label for screen readers only) and `size="sm"` (toolbar size), from Skillroom.
  tooltip reads the warm (skip-delay) state when the pointer arrives instead of subscribing to it, so a
  tooltip opening no longer re-renders every tooltip on the page (from Skillroom).
- `check-registry.mjs` (upstream's older public copy) accepts `arc-skill`'s `~/.claude` targets and deprecated alias
  exports, as the site does. 25 of 148 items depend on `motion`.

## Plumbing

- `motion` 15 (upstream: 13). It runs transform and opacity animations natively in the browser, off the main thread.
- `scripts/build-registry.mjs` builds `public/r`; its output matches upstream's except that `registryDependencies` point at
  this fork and `motion` is listed only for items that import it.
- CI runs by hand only.
- The build ships only the files reachable by imports from an item's own folder, and lists a registry dependency on
  another code item only when a file imports it. So `metric-card`, `billing-toggle` and others no longer install
  `animated-counter` after dropping it. `check-registry.mjs` (upstream) skips files the build left out; `check:built`
  proves the output.
- `npm run check` includes `check:motion` (`scripts/check-motion.mjs`), which fails on blur, backdrop-filter,
  `layoutId`, `layout`, `popLayout`, `whileHover`, `transition: all` and animated width or height outside the effects
  components.
- Result: 24 of 145 items depend on `motion` (upstream: all of them), each for a gesture (drag, swipe, scrub, hold) or
  an effect.

## Other components (by group)

Same rules as the core components. "(motion: …)" names what still uses `motion`; every other item listed has no motion
code. No public prop was removed; the props that no longer do anything are listed at the end.

**Forms and inputs.** textarea, password-field, search-field, combobox, multi-select, money-input, tag-input,
chip-group, file-dropzone, inline-edit, password-strength, shortcut-recorder, mention-input, rich-text-editor, rating:
no digit rolls, word blur swaps, height or width presence, shakes, idle loops or gliding highlights; menus open in 120ms
and close at once; messages fade in (opacity only); presses are CSS scale .96–.97 (some were .86–.94).
- segmented-control, toggle-group (single): one indicator moved by CSS variables, like tabs. radio-group, radio-cards:
  the checked item draws its own ring; nothing glides between items.
- billing-toggle: CSS thumb; prices are plain formatted text (no `animated-counter`).
- expanding-search: keeps a CSS width transition (220ms), since expanding is the component's purpose.
- signature-pad: Clear empties the pad at once (the 0.56s wipe is gone).
- number-field, scrub-input (motion: scrub rubber band); slider, range-histogram-slider, ruler-slider (motion: drag and
  release velocity). Readouts are plain text; the limit kick and invalid shake are gone.

**Actions, menus and pickers.** action-swap, action-button, split-button, button-group, floating-button-group,
expanding-button-group, copy-button, icon-morph, reactions, context-menu, calendar, date-picker, time-picker: no label
width morphs, per-letter morphs, blur swaps, bursts or stagger; context-menu and split-button menus follow
dropdown-menu; calendar months swap at once; icons crossfade with opacity and scale at 120ms where the changed icon is
the feedback.
- date-range-picker, morph-select, phone-input: the trigger no longer morphs into the panel. The panel opens below the
  trigger (fade, 4px rise, .98 scale, 160ms) and closes at once; morph-select and phone-input have their search inside
  the panel. This changes their layout slightly. date-range-picker also replaces the thin spaces `formatRange` puts
  around the dash with plain ones, since Node and browsers differ and the text no longer hides inside a client-only roll.
- color-picker (motion: swatch reorder): the panel fades and scales in instead of a clip-path grow; no drop-shadow
  filter, number roll or invalid shake.
- theme-switch (and the eclipse, split and rise variants, which share its files): sun and moon crossfade in CSS.
- hold-to-confirm, confirm-morph (motion: the hold fill, as a transform); swipe-actions (motion: drag); user-menu
  (motion: the mobile sheet drag; the desktop panel follows dropdown-menu).

**Data display, tables and disclosure.** avatar-group, metric-card, empty-state, breadcrumb, pagination, tree-view,
filter-toolbar, sortable-data-table, code-block, timeline, json-viewer, tree-table, chat-thread, comment-thread,
scroll-area: no count-ups, row reorder or height animation, `layoutId` selection, draw-in on scroll or blur swaps; new
messages and rows fade in (opacity only); chevrons rotate in CSS.
- metric-card: the value is formatted text (no `animated-counter`).
- expandable-card, expandable-text: height animates in CSS from a measured variable (220ms open, 160ms close), like
  accordion.
- hover-card: CSS, like popover. filter-toolbar: its menu is its own surface instead of growing out of the button.
- image-compare (motion: drag): no backdrop-filter (the caption chip is a little more opaque instead).
- reorderable-list, carousel, card-stack, bottom-sheet, resizable-panels (motion: drag, flick and throw with velocity;
  decorative lifts, staggers and number rolls removed; throws settle in about 0.22s).
- json-viewer: also fixes an upstream bug where its local `writeClipboard` called itself forever.

**Charts.** sparkline, gauge, bar-chart, activity-heatmap, line-chart, donut-chart, streamgraph, brush-chart, ridgeline,
treemap, waffle-chart, slope-chart (all no motion): no draw-in on view, count-up, morph on data change or idle pulse.
Paths are memoised and rebuilt only when data or size changes; crosshair, cursor and tooltip move at once. brush-chart's
brush still follows the pointer 1:1, with no spring when the window moves. line-chart's loading band still pulses while
`loading` is set.

**Effects** (kept on purpose, exempt from the motion check; per-frame work removed): text-shimmer is a CSS
`background-position` loop that pauses off screen; text-morph, slot-text and animated-counter animate transform and
opacity only (no blur, no width springs) and land at once off screen; elastic-slider's fill slides by transform instead
of animating `clip-path`; text-reveal and in-view-title use an IntersectionObserver instead of scroll listeners.

**Feedback.** alert, progress, skeleton, usage-meter, onboarding-checklist, stepper, countdown, announcement-bar,
otp-input, command-palette, file-upload, notification-center, cookie-consent (all no motion): entrances are at most an
opacity fade with a 4px rise; nothing collapses its height on exit; progress fills are CSS transforms; digits change at
once; error shakes and idle pulses are gone. cookie-consent: the bar, panel and reopen button are separate surfaces
instead of one shape morph. command-palette: CSS highlight on `aria-selected`. An uncontrolled alert calls `onDismiss`
at once.

**Blocks** (all no motion): no scroll-into-view entrances, staggered reveals, count-ups, `layoutId` morphs, backdrop
blurs or hover zooms; steps and panels fade in after the first; headers are solid once scrolled.
- blog-grid: the card-to-reader morph is replaced by an in-place reader panel that fades in.
- logo-marquee: new prop `autoScroll`, off by default (a static row). When on, a CSS loop that pauses off screen, on
  hover and under reduced motion.
- hero-section: `HeroMesh` `speed` defaults to 0 (upstream 1), so the idle drift is opt-in.

**Props that no longer do anything** (kept so upstream code compiles): hero-section `animateIn`, stats-band
`duration`.

## Core components

All of these keep their props and markup structure. Those marked "no motion" no longer import `motion`, and the registry
item drops the dependency.

- **button** (no motion): press is a CSS `:active` scale of .97; the label no longer morphs its width; the spinner fades in
  while `loading`; hover shadows removed.
- **dialog** (no motion): plain dim backdrop (no blur); content fades and scales in from .98 over 160ms, out over 100ms,
  in CSS on Radix `data-state`; the title no longer crossfades.
- **drawer**: drag and fling stay on `motion`; backdrop blur and the title crossfade removed.
- **popover**: CSS only, retuned to 4px offset, scale .98, 160ms in, 100ms out.
- **dropdown-menu** (no motion): opens in 120ms (opacity and .98 scale), closes at once; the highlight is a CSS background
  on `[data-highlighted]`; no item stagger, gliding highlight or trigger label morph.
- **select** (no motion): opens like the menu; the value swaps at once instead of rolling.
- **tooltip** (no motion): CSS fade and .98 scale; the resize spring and text crossfade removed.
- **tabs** (no motion): the indicator is one element moved by CSS variables measured from the active tab (160ms); panels
  switch at once; no `layoutId`.
- **accordion** (no motion): height animates in CSS from Radix's `--radix-accordion-content-height` (220ms open, 160ms
  close); the chevron rotates in CSS; no blur.
- **switch** (no motion): the thumb moves with a CSS translate and stretches a little while pressed; no width spring or
  squash.
- **checkbox** (no motion): the fill scales in and the mark draws with CSS (`stroke-dashoffset` on a one-unit path);
  check and dash swap at once instead of morphing.
- **toast**: swipe kept; enter and exit are a short transform and opacity tween; text swaps at once (no blur crossfade,
  height morph or check-mark draw).
- **toast-stack**: swipe and the transform-driven stack kept; heights change at once; icon, title, description and action
  swap without crossfade or width animation.
- **card** (no motion): no hover lift, shadow change or photo zoom by default; new `interactive` prop for a quiet hover
  (border and shadow, nothing moves; on by default when `details` is set); the quick look is a plain dialog (fade and .98
  scale) instead of a shared-layout morph; no word stagger or backdrop blur.
- **badge** (no motion): static; only colour transitions. No width spring or text crossfade.
- **avatar** (no motion): the photo fades in without a blur; the status dot pops in with a CSS keyframe and leaves at
  once.
- **input** (no motion): helper and error copy fade in (opacity only); no height spring, word blur or digit roll.

## Foundation

- `motion-tokens.ts` and `foundation.css`: durations cut to 100 / 120 / 160 / 220ms (upstream 120 / 160 / 240 / 480ms, CSS
  spring 580ms → 220ms); one ease-out curve `cubic-bezier(.23,1,.32,1)` behind `enter`, `standard` and the new `out`; all
  springs `visualDuration` ≤ 0.22 with no bounce; `blur` tokens set to 0 and deprecated; new `--duration-exit`.
- `foundation.css`: a reduced-motion block shortens the longer durations and stops the CSS spring.
