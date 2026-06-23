# Babylon Lite Agent Notes

These notes are for future agent sessions and for working from memory outside the repo. They are not a replacement for `GUIDANCE.md`; always read `GUIDANCE.md` first because it is the source of truth.

## What This Repo Is

Babylon Lite is a WebGPU-only, tree-shakable TypeScript rendering engine that aims to match Babylon.js pixels with a much smaller runtime bundle. The repository is not just source code: it contains an evidence harness with Babylon.js reference scenes, Lite scene ports, golden screenshots, parity tests, and bundle-size checks.

The main engine package is `packages/babylon-lite`. The lab/gallery is under `lab`, with scene pairs in `lab/lite/src/bjs` and `lab/lite/src/lite`. Visual regression assets live under `reference/lite`. Automated checks live under `tests/lite`.

## First Things To Remember

- Read `GUIDANCE.md` at session start and after compaction.
- Public APIs are plain state plus standalone functions. Do not add methods to public interfaces.
- Scene owns entities. Components do not reference the scene.
- Do not expose raw WebGPU handles in user-facing APIs.
- Optional features should be dynamic-imported extension modules, not hardcoded in core paths.
- Avoid module-level side effects and module-level `new Map()` / `new Set()` caches.
- Runtime bundle size is measured by JS actually fetched in Playwright, with specific exclusions for local NME payload modules and `text-shaper`.
- Do not update bundle ceilings, MAD thresholds, or golden references unless the user explicitly asks.
- Do not run `pnpm test:perf`; perf is user/CI-only.

## Important Commands

- `pnpm dev:lab`: build bundle scenes and start the lab.
- `pnpm build`: build the `babylon-lite` package.
- `pnpm build:bundle-scenes`: generate scene bundles and bundle metadata.
- `pnpm test`: build bundle scenes, then run parity and bundle-size tests.
- `pnpm test:parity`: run visual parity tests.
- `pnpm test:bundle-size`: run bundle ceiling checks.
- `pnpm run lint:fix`: auto-fix ESLint/Prettier issues.
- `pnpm run lint`: ESLint plus TypeScript checks.
- `pnpm run analyze-bundle <sceneN>`: inspect retained modules/tokens for bundle work.

Follow `GUIDANCE.md` test scoping: full parity is required when engine/runtime code under `packages/babylon-lite/src/**` changes, but lab-only/docs/static changes do not require parity unless requested.

## Note Index

- `architecture-map.md`: engine, scene, frame-graph, loader, and parity architecture.
- `workflow-notes.md`: change-scope and validation rules.
- `app-development.md`: practical conventions for building Babylon Lite applications and demos.
- `vite-babylon-lite-template-brief.md`: portable brief for scaffolding a separate minimal Vite app.
- `babylon-lite-playground-plan.md`: design notes for a future playground experience.

## Git Note

In this local checkout, plain `git status` hit Git's safe-directory guard. Use a per-command override instead of changing global config:

```powershell
git -c safe.directory=C:/Users/Fiolent23/newrepos/babylon-lite/Babylon-Lite status --short
```

