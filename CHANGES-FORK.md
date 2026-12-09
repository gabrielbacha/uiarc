# What this fork changes

Changes from upstream Arc, newest at the top. The rules behind them are in `MOTION.md`.

## Plumbing

- `motion` 15 (upstream: 13). It runs transform and opacity animations natively in the browser, off the main thread.
- `scripts/build-registry.mjs` builds `public/r`; its output matches upstream's except that `registryDependencies` point at
  this fork and `motion` is listed only for items that import it.
- CI runs by hand only.
