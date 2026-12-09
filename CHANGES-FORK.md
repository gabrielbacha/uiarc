# What this fork changes

Changes from upstream Arc, newest at the top. The rules behind them are in `MOTION.md`.

## Plumbing

- `motion` 15 (upstream: 13). It runs transform and opacity animations natively in the browser, off the main thread.
- `scripts/build-registry.mjs` builds `public/r`; its output matches upstream's except that `registryDependencies` point at
  this fork and `motion` is listed only for items that import it.
- CI runs by hand only.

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
- **checkbox**: unchanged apart from the new tokens.
- **toast**: swipe kept; enter and exit are a short transform and opacity tween; text swaps at once (no blur crossfade,
  height morph or check-mark draw).
- **toast-stack**: swipe and the transform-driven stack kept; heights change at once; icon, title, description and action
  swap without crossfade or width animation.
- **card** (no motion): no hover lift, shadow change or photo zoom by default; new `interactive` prop for a quiet hover
  (border and shadow, nothing moves; on by default when `details` is set); the quick look is a plain dialog (fade and .98
  scale) instead of a shared-layout morph; no word stagger or backdrop blur.
- **badge** (no motion): static; only colour transitions. No width spring or text crossfade.
- **avatar**: the photo fades in without a blur; the status dot still pops.
- **input** (no motion): helper and error copy fade in (opacity only); no height spring, word blur or digit roll.

## Foundation

- `motion-tokens.ts` and `foundation.css`: durations cut to 100 / 120 / 160 / 220ms (upstream 120 / 160 / 240 / 480ms, CSS
  spring 580ms → 220ms); one ease-out curve `cubic-bezier(.23,1,.32,1)` behind `enter`, `standard` and the new `out`; all
  springs `visualDuration` ≤ 0.22 with no bounce; `blur` tokens set to 0 and deprecated; new `--duration-exit`.
- `foundation.css`: a reduced-motion block shortens the longer durations and stops the CSS spring.
- `ArcProvider`: the outermost provider wraps the app in `MotionConfig reducedMotion="user"`.
