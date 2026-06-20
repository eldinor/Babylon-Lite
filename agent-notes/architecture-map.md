# Babylon Lite Architecture Map

## Core Package

`packages/babylon-lite/src/index.ts` is the public API barrel. The package is configured with `"sideEffects": false`, and the codebase is written to make tree-shaking meaningful. Public exports cover engine/surface setup, scene ownership, frame graph tasks, materials, loaders, meshes, lights, picking, sprites, text, physics, navigation, and advanced features.

The package layout is feature-oriented:

- `engine`: WebGPU adapter/device, surfaces, swapchain render targets, render loop, screenshots, GPU timing.
- `scene`: scene state, `addToScene`, registration/disposal, hierarchy, visibility, material swaps.
- `frame-graph`: ordered task execution, render tasks, post/copy/geometry/shadow/transmission tasks.
- `material`: Standard, PBR, ShaderMaterial, NodeMaterial, GridMaterial, plugin system, shader fragments.
- `loader-gltf`, `loader-env`, `loader-hdr`, `loader-babylon`, `loader-skybox`, `loader-splat`: asset ingestion.
- `mesh`: mesh state, generators, CSG, thin instances, Gaussian splatting support.
- `math`, `camera`, `light`, `render`, `texture`, `shadow`, `skeleton`, `morph`, `animation`, `sprite`, `text`, `physics`, `navigation`, `gizmo`, `large-world`, `vat`, `resource`.

## Engine Flow

`createEngine(canvas, options)` requests a WebGPU adapter/device, creates a primary `SurfaceContext`, configures the canvas surface, and returns an `EngineContext` that is itself the primary surface. Additional surfaces can share the same device.

`startEngine(engine)` drives `requestAnimationFrame`; each frame calls `resizeEngine` and `renderFrame`. `renderFrame` creates a command encoder, refreshes each active surface's swapchain render target, calls each registered rendering context's `_update()`, then `_record()`, handles optional screenshot/GPU timing hooks, submits, and updates `drawCallCount`.

Large-world/high-precision features are gated by options and loaded dynamically. HPM installs a Float64 allocator only when requested; floating-origin runtime hooks are imported only when `useFloatingOrigin` is true.

## Scene Flow

`createSceneContext(surface)` creates pure scene state and eagerly adds a default frame graph with a default `RenderTask` targeting the bound surface. The scene owns arrays of meshes, lights, animations, shadow generators, renderables, pre-passes, and deferred builders.

`addToScene(scene, entity)` routes by entity shape:

- Asset containers are unpacked recursively and can contribute camera, clear color, animation groups, and entities.
- Meshes are stored in `scene.meshes`, associated with their material group builder, and queued into deferred builders.
- Lights are pushed into `scene.lights`.
- Children are recursively added and parent links are set.

`registerScene(scene)` runs `buildScene`, sorts renderables, preloads frame graph tasks, builds the frame graph, and registers the scene with its surface. `registerSceneWithShadowSupport` inserts a shadow task first.

## Frame Graph

The frame graph is an ordered list of tasks. Build has two phases:

1. Each task records its passes/resources.
2. Every recorded pass initializes after all tasks have recorded.

Execution walks tasks in order and either calls a task-specific `execute()` or each pass's `_execute()`.

`RenderTask` is the default scene draw task. It records a render pass, mirrors scene renderables into opaque/direct/transparent buckets, caches opaque render bundles, writes per-pass scene uniforms, refreshes lights, updates draw bindings, sorts transparent draws, and executes bundles/direct draws. Swapchain targets are refreshed per frame; offscreen targets are built during record.

## Materials And Renderables

Materials own shader composition and renderable builders. Render tasks do not import shader files directly; they ask material-produced renderables for pipelines and draw bindings.

PBR is a good reference pattern:

- `buildPbrRenderables(scene, meshes, envTextures)` scans meshes once for scene-wide feature needs.
- Optional shader pieces and extensions are dynamically imported only if the scene needs them.
- A per-scene composer closure is created, then `rebuildSingle(scene, mesh, materialOverride?)` builds each renderable.
- Material swaps and per-pass overrides reuse the same single-mesh rebuild path via `_buildGroup._rebuildSingle`.
- Mesh/material UBO data is version-gated to avoid per-frame rewrites when unchanged.

## glTF Loading

`loadGltf(engine, url)` parses GLB or glTF, builds parent/world matrix caches, conditionally loads the glTF feature registry, runs feature hooks, extracts mesh data, uploads meshes/materials, builds a TransformNode hierarchy, and returns an `AssetContainer`.

The loader intentionally avoids hardcoded feature branches in core. Optional behavior comes from `GltfFeature` hooks:

- `preParse`
- `preMesh`
- `applyMaterial`
- `wrapTexture`
- `applyMesh`
- `applyAsset`

The feature registry is itself only imported when the asset can possibly trigger a feature: extensions, animations, skins, morph targets, or ORM composition.

## Parity Harness

The repo keeps Babylon.js reference scenes and Lite ports side by side:

- BJS reference source: `lab/lite/src/bjs/sceneN.ts`
- Lite scene source: `lab/lite/src/lite/sceneN.ts`
- BJS reference HTML: `lab/lite/babylon-ref-sceneN.html`
- Lite HTML: `lab/lite/sceneN.html`
- Golden PNG: `reference/lite/sceneN-slug/babylon-ref-golden.png`
- Parity spec: `tests/lite/parity/scenes/sceneN-slug.spec.ts`
- Scene metadata and MAD/bundle ceilings: `scene-config.json`

`tests/lite/parity/compare-utils.ts` loads scene config, waits for `canvas.dataset.ready`, compares PNGs by mean absolute difference, can compare masked regions, and writes diff artifacts for reports.

`tests/lite/parity/bundle-size.spec.ts` loads production bundle pages, intercepts runtime JS responses, computes fetched raw/gzip bytes, subtracts allowed ignored payloads, and enforces `maxRawKB` from `scene-config.json`.

