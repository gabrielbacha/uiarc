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

- `origin` is `gabrielbacha/uiarc`. Upstream Arc publishes to https://uiarc.dev; its GitHub repository
  (`upstream`, `kuratlielia/uiarc`) only receives new items and lags the site (last change 2026-11-01 when the fork
  caught up on 2026-12-10). The branch `upstream-site` is upstream as the site serves it, and is what `main` merges.
- To take new Arc releases:
  1. `git worktree add ../uiarc-site upstream-site` (or check the branch out elsewhere), then in it run
     `node <this repo>/scripts/sync-site.mjs`. It writes every free item the site serves, restores source import
     specifiers, checks that each file installs back to what the site serves, and refuses anything not free.
  2. Commit there ("Sync from uiarc.dev (date)") and push `upstream-site`.
  3. In `main`: `git merge upstream-site`. Fix conflicts by keeping the fork's calm version and carrying over the site's
     non-motion changes (fixes, props, sizes, accessibility); read the site's diff for every changed folder
     (`git diff <previous upstream-site> upstream-site -- registry/components/<name>`), since clean merges can bring
     motion back too. Conflicts in `public/r/*.json` are generated: take ours and let `build:registry` rewrite them.
  4. A new upstream component starts with upstream's motion: bring it in line with `MOTION.md` before it lands in
     `main` (`npm run check:motion` lists what is left). The `skills/arc` files are the fork's own guidance where they
     mention motion or install names; keep the fork's text.
  5. `npm run build:registry`, `npm run check`, commit, push.
- Keep fork changes in small commits by theme, so merges stay easy. Record each component change in `CHANGES-FORK.md`.

## GitHub Actions

Checks run only by hand (`workflow_dispatch`); do not add `push`, `pull_request` or `schedule` triggers. Upstream merges may
bring them back: remove them again. Linux only, with `timeout-minutes` and `concurrency` on every job.

## Rules

- Free components only. Never add Arc Pro components or reconstruct them.
- Pushing `main` publishes the registry to every project that installs from it. Run `npm run check` first.
- Apps never edit their copies of Arc files; a fix for every app is made here and reimported. The rules for apps are in
  `skills/arc/SKILL.md` ("Change and update").
- A look that only one app wants becomes a token with a fallback that keeps the current look (`var(--field-border,
  var(--border-strong))`), never a fork-wide change. List new tokens in that skill section.

## Consumers

Repos that install from `@gbarc` (check them after a change that could break a prop or a class):

- `next-gbarc` (Tailwind bridge in `src/styles/theme.css`). Has every free item and the
  playground: live demos of all of them at `/playground` in `pnpm dev`. To see a change before pushing it, serve this
  repo's `public/r` (`python3 -m http.server 8765` in it), point `@gbarc` in next-gbarc's `components.json` at
  `http://localhost:8765/{name}.json`, reinstall, and restore the URL before committing; when you add or rename an item, add its demo in `src/app/playground/`.
- `Tauri-React-Boilerplate` (CSS modules, no Tailwind; app tokens in `src/styles/arc-theme.css`). **On hold since 2026-12-10: do not reimport into it or change it until Gabriel says so.**
