# What this fork changes

Changes from upstream Arc, newest at the top. The rules behind them are in `MOTION.md`.

## Plumbing

- `motion` 15 (upstream: 13). It runs transform and opacity animations natively in the browser, off the main thread.
- `scripts/build-registry.mjs` builds `public/r`; its output matches upstream's except that `registryDependencies` point at
  this fork and `motion` is listed only for items that import it.
- CI runs by hand only.

## Foundation

- `motion-tokens.ts` and `foundation.css`: durations cut to 100 / 120 / 160 / 220ms (upstream 120 / 160 / 240 / 480ms, CSS
  spring 580ms → 220ms); one ease-out curve `cubic-bezier(.23,1,.32,1)` behind `enter`, `standard` and the new `out`; all
  springs `visualDuration` ≤ 0.22 with no bounce; `blur` tokens set to 0 and deprecated; new `--duration-exit`.
- `foundation.css`: a reduced-motion block shortens the longer durations and stops the CSS spring.
- `ArcProvider`: the outermost provider wraps the app in `MotionConfig reducedMotion="user"`.
