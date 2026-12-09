# uiarc (gabrielbacha's fork of Arc UI)

This repo is a GitHub fork of `kuratlielia/uiarc`, the public shadcn registry of Arc UI. It is the one Arc registry that all of
Gabriel's projects install from (`@gbarc`, served from `public/r` on GitHub). The fork keeps Arc's components and props and
changes their motion: read `MOTION.md` before you change any component.

## Layout

- `registry/components/<name>/`: one folder per component (`<name>.tsx`, usually `<name>.module.css`).
- `registry/blocks/<name>/`: page blocks.
- `registry/foundation.css`: colour, surface, radius, shadow and motion tokens (CSS variables).
- `registry/motion-tokens.ts`: the same motion tokens for `motion` in TypeScript.
- `lib/`: shared code (`arc-provider.tsx`, hooks).
- `registry.json`: the item list (shadcn schema). Keep it identical to upstream unless an item really changes.
- `public/r/`: the built registry, one JSON per item plus `registry.json`. Built by `npm run build:registry`; never edit by hand.
- `scripts/registry-install.mjs`, `scripts/check-registry.mjs`: upstream's install layout and check.
- `scripts/build-registry.mjs`, `scripts/check-motion.mjs`: this fork's build and motion check.

## Commands

- `npm install`
- `npm run build:registry` after any change under `registry/` or `lib/`, then commit `public/r` with the change.
- `npm run check`: typecheck, lint, registry check, built-output check, motion check. Run it before every commit.

## Upstream

- `origin` is `gabrielbacha/uiarc`, `upstream` is `kuratlielia/uiarc`. `main` holds the fork's changes.
- To take new Arc releases: `git fetch upstream && git merge upstream/main`, fix conflicts by applying `MOTION.md` to the
  incoming code, run `npm run build:registry` and `npm run check`, then commit and push. Conflicts in `public/r/*.json`
  are generated files: take either side (`git checkout --ours public/r`) and let `build:registry` rewrite them. A new
  upstream component starts with upstream's motion: bring it in line with `MOTION.md` before it lands in `main`
  (`npm run check:motion` lists what is left).
- Keep fork changes in small commits by theme, so merges stay easy. Record each component change in `CHANGES-FORK.md`.

## GitHub Actions

Checks run only by hand (`workflow_dispatch`); do not add `push`, `pull_request` or `schedule` triggers. Upstream merges may
bring them back: remove them again. Linux only, with `timeout-minutes` and `concurrency` on every job.

## Rules

- Free components only. Never add Arc Pro components or reconstruct them.
- Pushing `main` publishes the registry to every project that installs from it. Run `npm run check` first.
