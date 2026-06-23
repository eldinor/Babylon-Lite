# Babylon Lite App Development

This note is a practical map for building applications with this checkout. It supplements `GUIDANCE.md`, which remains authoritative.

## Where App Code Belongs

- Reusable engine/runtime work belongs in `packages/babylon-lite/src/**` and requires the engine validation workflow.
- Standalone showcase applications in this repository live in `lab/lite/src/demos/<slug>.ts`, with an HTML host at `lab/lite/demo-<slug>.html`.
- Small rendering examples and parity fixtures live in `lab/lite/src/lite/sceneN.ts`. They are useful API references, but application work should not inherit test-only `canvas.dataset.*` signaling unless the host UI needs it.
- A separate consumer app should be a normal Vite TypeScript project importing `babylon-lite`. See `vite-babylon-lite-template-brief.md`.

The local workspace package currently exposes TypeScript source through `packages/babylon-lite/package.json`; Vite consumes it directly. Published builds expose declarations and bundled output from `dist`.

## Current Bootstrap Shape

```ts
import {
    addToScene,
    attachControl,
    createArcRotateCamera,
    createBox,
    createEngine,
    createHemisphericLight,
    createSceneContext,
    createStandardMaterial,
    registerScene,
    startEngine,
} from "babylon-lite";

const canvas = document.querySelector<HTMLCanvasElement>("#renderCanvas");
if (!canvas) {
    throw new Error("Missing #renderCanvas");
}

const engine = await createEngine(canvas);
const scene = createSceneContext(engine);

const camera = createArcRotateCamera(Math.PI / 4, Math.PI / 3, 6, { x: 0, y: 0.5, z: 0 });
scene.camera = camera;
attachControl(camera, canvas, scene);

addToScene(scene, createHemisphericLight([0, 1, 0], 0.8));

const material = createStandardMaterial();
material.diffuseColor = [0.25, 0.55, 1];

const box = createBox(engine, 1.5);
box.material = material;
addToScene(scene, box);

await registerScene(scene);
await startEngine(engine);
```

Important current signatures:

- `createArcRotateCamera(alpha, beta, radius, target)` has no name or scene argument; `target` is a `{ x, y, z }` value.
- `attachControl(camera, canvas, scene?)` returns a detach function.
- `createBox(engine, size?)` takes a numeric size, not an options object.
- `createStandardMaterial()` takes no options; mutate its state fields after creation.
- Assign `scene.camera` explicitly for a manually created camera. `createDefaultCamera(scene)` computes and assigns a camera from scene bounds.

## Ownership And Lifecycle

- Create entities as plain state, configure them, then call `addToScene(scene, entity)`.
- Do not expect class methods such as `scene.add`, `mesh.dispose`, or `engine.runRenderLoop`.
- Register only after asynchronous assets and the initial scene graph are ready. Registration builds deferred material/renderable work and the frame graph.
- `startEngine(engine)` resolves after the first rendered frame; the loop continues afterward.
- For teardown, retain control-detach callbacks, then use the exported standalone lifecycle functions: `unregisterScene`, `disposeScene`, `stopEngine`, and `disposeEngine` as appropriate.
- Use `onBeforeRender(scene, callback)` for frame updates. Keep application input/UI ownership outside engine state.

## Assets And Optional Features

- Load glTF with `loadGltf(engine, url)` and add the returned asset container to the scene.
- Load IBL/environment data with `loadEnvironment`, `loadHdrEnvironment`, or the explicit `babylon-lite/loader-env/load-dds-env` subpath when DDS behavior is required.
- Configure decoder URLs before loading Draco, KTX2, or other compressed assets. Repository demos centralize this in `lab/lite/src/demos/demo-asset-url.ts`.
- Prefer `new URL("./asset.ext", import.meta.url).href` or the demo helper for portable asset URLs.
- Optional rendering features must remain behind the engine's extension/dynamic-import architecture. App code opts into features; it should not reach into raw GPU handles or private fields unless it is deliberately implementing an advanced internal integration.

## Choosing Examples

- Basic glTF + environment: `lab/lite/src/lite/scene1.ts`.
- Procedural geometry + standard material: early `lab/lite/src/lite/scene*.ts` files.
- Shadows: `lab/lite/src/lite/scene4.ts` and the shadow architecture docs.
- Animated compressed glTF and production loading UX: `lab/lite/src/demos/bath-day.ts`.
- Scene-less frame graph/effect rendering: `lab/lite/src/demos/torus-states.ts`.
- Worker/OffscreenCanvas rendering: `lab/lite/src/demos/offscreen*.ts`.
- Larger game architecture: `platformer.ts`, `minecraft.ts`, `doom.ts`, and `quake.ts`; use these for subsystem patterns, not as minimal starters.

For unfamiliar APIs, check `packages/babylon-lite/src/index.ts`, the relevant architecture doc under `docs/lite/architecture`, and a working lab scene in that order.

## Running App Work

- `pnpm dev:lab` builds production-style scene/demo bundles and starts the lab at `http://localhost:5174`.
- `pnpm build:bundle-demos` rebuilds demo bundles without starting Vite.
- `pnpm typecheck:lab` validates lab TypeScript.
- Documentation-only exploration needs no parity run.
- Changes under `packages/babylon-lite/src/**` require formatting/lint plus the full agent-allowed guardrails described in `GUIDANCE.md`. Never run `pnpm test:perf` as an agent.

## Design Checklist For A New App

1. Start with the actual canvas/application experience, not a marketing page.
2. Handle missing WebGPU clearly because there is intentionally no WebGL fallback.
3. Keep canvas sizing stable in CSS; let engine resize handling follow the display size.
4. Load independent assets concurrently, then register the scene once.
5. Keep URLs, attribution, loading/error states, controls, and teardown explicit at the app layer.
6. Import only used exports and preserve dynamic feature boundaries so the production bundle remains small.
