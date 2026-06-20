# Babylon Lite Workflow Notes

## Session Startup

1. Read `GUIDANCE.md`.
2. Check the request scope: engine/runtime, lab/demo, docs, tests, release, or investigation.
3. Inspect nearby source and existing scene/docs patterns before editing.
4. Treat uncommitted changes as user-owned unless you made them in the current session.

## When Editing Engine Runtime

Engine runtime means `packages/babylon-lite/src/**`. Be conservative:

- Preserve pure state interfaces and standalone functions.
- Use dynamic imports for optional feature code.
- Keep material/loader extension logic inside extension modules.
- Do not introduce module-level side effects or eager object caches.
- Prefer typed structures for shader/UBO data; do not parse emitted WGSL strings for metadata.
- Keep WGSL production-minification constraints in mind.
- Use `@internal` fields on the same public interface instead of creating paired public/internal types.
- If exposing mutable internals differently from public readonly fields, use paired aliased fields only when genuinely needed.

Validation for runtime changes generally requires:

```powershell
pnpm run lint:fix
pnpm run lint
pnpm test
```

For a specific scene during iteration, run its individual parity spec first, then full `pnpm test` before declaring success. Never run `pnpm test:perf`.

## When Editing Lab, Demos, Docs, Or Static Assets

Lab-only UI, docs, thumbnails, manifests, and static presentation changes do not require parity tests unless the user asks. Use lightweight validation appropriate to the change, such as static inspection or a lab build if needed.

Keep thumbnail rules separate from chat screenshots:

- Committed thumbnails under `lab/public/thumbnails` are JPG only, 1280x720.
- Parity goldens remain PNG under `reference/lite/**`.
- Screenshots shared in a request should be low-quality JPG and under the request size limit.

## Adding Or Fixing A Scene

Before implementing:

1. Read the BJS scene source for the exact APIs/features used.
2. Search existing Lite scenes for the same features.
3. Reuse established Lite patterns.
4. For rendering changes, capture/compare with Spector.GPU rather than guessing.

A new scene normally needs:

- `lab/lite/sceneN.html`
- `lab/lite/src/lite/sceneN.ts`
- `lab/lite/babylon-ref-sceneN.html`
- `lab/lite/src/bjs/sceneN.ts`
- rollup input in `lab/vite.config.ts`
- parity spec under `tests/lite/parity/scenes`
- golden at `reference/lite/sceneN-slug/babylon-ref-golden.png`
- thumbnail at `lab/public/thumbnails/sceneN.jpg`
- scene card in `lab/index.html`
- bundle-size ceiling in `tests/lite/parity/bundle-size.spec.ts` through `scene-config.json`
- `scene-config.json` entry with `id`, `slug`, `name`, `maxMad`, and optional `maxRawKB`

Do not raise MAD thresholds, bundle ceilings, or regenerate goldens without explicit user approval.

## Bundle Size Investigations

Use this flow:

1. Run or inspect `pnpm build:bundle-scenes` output.
2. Read `lab/public/bundle/bundle-info/sceneN.json`.
3. Compare retained exports/modules against what `lab/lite/src/lite/sceneN.ts` actually imports.
4. Use `pnpm run analyze-bundle sceneN` for a visualizer/summary when needed.
5. Look for unconditional imports, module-level side effects, extension code not behind feature gates, or optional chunks fetched when the scene opted out.

Bundle tests measure runtime-fetched JS, not every emitted chunk. A built but unfetched chunk is usually fine.

## Rendering Diff Debugging

Follow the zero-guesswork path from `GUIDANCE.md`:

1. Identify the mesh/material at the hotspot.
2. Create or use an isolated scene with only the problematic mesh.
3. Capture Babylon.js and Lite with Spector.GPU.
4. Compare UBO values, shader source, pipeline state, texture bindings, and draw order.
5. Fix the math or state.
6. Verify isolated parity first, then the full relevant scene, then full guardrails if runtime changed.

## Useful Mental Model

The codebase is optimized around three constraints at once:

- Babylon.js pixel equivalence.
- WebGPU-native execution.
- Runtime byte discipline.

Most implementation choices make sense when viewed through all three lenses. A fix that improves visual output but eagerly loads optional code may still be wrong. A tiny bundle change that guesses at rendering math may also be wrong. The intended path is capture, understand, document/specify, implement the smallest correct WebGPU path, then validate.

