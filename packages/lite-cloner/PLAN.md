# Babylon Lite Cloner Plan

## Goal

Build the smallest useful cloner for Babylon Lite, beginning with:

- Babylon Lite `Vec3` inputs;
- Babylon Lite `Mat4` outputs;
- one source `Mesh` rendered with thin instances;
- one source `SceneNode` cloned as a real hierarchy;
- linear distribution only.

The first implementation is intentionally narrow. Radial, grid, object-surface, effectors, multiple sources, nesting, and the visual editor come after the core contract is proven.

## Architectural Rules

- Reuse Babylon Lite's exported `Vec3`, `Mat4`, `Mesh`, and `SceneNode` types.
- Public objects are plain state; behavior is provided by standalone functions.
- The distribution layer has no scene, mesh, DOM, or WebGPU dependency.
- A cloner produces transforms. Separate adapters decide how those transforms affect a mesh or node.
- Do not expose raw WebGPU objects or read Babylon Lite `@internal` fields.
- Avoid module-level side effects and eager object caches.
- Use radians, matching Babylon Lite transform APIs.

## Phase 1: Linear Matrix Generator

### Public Input

```ts
import type { Vec3 } from "babylon-lite";

interface LinearClonerOptions {
    count: number;
    position?: Vec3;
    rotation?: Vec3;
    scale?: Vec3;
    offset?: number;
    growth?: number;
    mode?: "absolute" | "relative";
}
```

Defaults should follow bp-cloner where sensible:

- `count`: required, non-negative integer;
- `position`: `{ x: 0, y: 2, z: 0 }`;
- `rotation`: `{ x: 0, y: 0, z: 0 }` in radians;
- `scale`: `{ x: 1, y: 1, z: 1 }`;
- `offset`: `0`;
- `growth`: `1`;
- `mode`: `"absolute"`.

### Public Output

```ts
import type { Mat4 } from "babylon-lite";

interface CloneMatrices {
    readonly matrices: readonly Mat4[];
    readonly count: number;
}

function createLinearCloneMatrices(options: LinearClonerOptions): CloneMatrices;
```

`Mat4[]` is the correct first output because `Mat4` and `mat4Compose` are public Babylon Lite APIs. Packed mutable storage can be added later if profiling justifies exporting or wrapping an `into` helper.

### Linear Semantics

For clone index `i`:

- **Absolute mode:** position, rotation, and scale describe the total change from first clone to last clone.
- **Relative mode:** position, rotation, and scale describe the per-clone step.
- `growth` multiplies interpolation progress.
- `offset` shifts all clones along the configured position vector.
- `count = 0` returns no matrices.
- `count = 1` returns one valid transform without division by zero.
- Invalid, negative, fractional, or non-finite counts throw a clear error.

Rotation input is Euler XYZ in radians and is converted to a quaternion before calling `mat4Compose`.

### Phase 1 Tests

- defaults for counts 0, 1, and 3;
- exact absolute positions;
- exact relative positions;
- scale interpolation;
- Euler rotation matrices;
- growth and offset;
- no mutation of input `Vec3` objects;
- invalid input errors;
- deterministic repeated calls.

## Phase 2: Mesh Adapter

The first mesh adapter supports one leaf `Mesh` with no child hierarchy.

```ts
import type { Mesh } from "babylon-lite";

interface MeshCloneBinding {
    readonly source: Mesh;
    readonly matrices: Float32Array;
    capacity: number;
    count: number;
}

function createMeshCloneBinding(source: Mesh, transforms: CloneMatrices): MeshCloneBinding;
function updateMeshCloneBinding(binding: MeshCloneBinding, transforms: CloneMatrices): void;
```

Behavior:

1. Pack the `Mat4[]` result into one contiguous `Float32Array`.
2. Attach it with Babylon Lite `setThinInstances`.
3. Reuse the same allocation for updates within capacity.
4. Use `setThinInstanceCount` and `flushThinInstances` for in-capacity updates.
5. If capacity grows after scene registration, replace the slab and call Babylon Lite's established render-bundle invalidation helper.

The adapter does not own or dispose the source mesh's geometry. The caller still adds the mesh to the scene with `addToScene`.

### Mesh Limitations In The First Version

- one source mesh;
- leaf geometry only;
- no per-instance colors;
- no source alternation;
- no regular duplicated-mesh mode;
- no automatic scene registration or disposal.

### Phase 2 Tests

- correct matrix packing order;
- thin-instance count matches transform count;
- update reuses storage within capacity;
- growth replaces storage safely;
- count can shrink and grow within capacity;
- source material and geometry remain unchanged;
- a browser smoke test renders the expected number and positions of boxes.

## Phase 3: SceneNode Adapter

A `SceneNode` may represent a transform-only node or a hierarchy containing meshes. Unlike the mesh adapter, this path creates one real cloned hierarchy per output matrix.

```ts
import type { SceneNode, TransformNode } from "babylon-lite";

interface SceneNodeCloneGroup {
    readonly root: TransformNode;
    readonly nodes: readonly TransformNode[];
    readonly clones: readonly SceneNode[];
}

function createSceneNodeClones(source: SceneNode, transforms: CloneMatrices, name?: string): SceneNodeCloneGroup;
```

For every generated matrix:

1. Create a wrapper `TransformNode`.
2. Decompose the generated matrix into wrapper position, quaternion rotation, and scaling.
3. Clone the source hierarchy with Babylon Lite `cloneTransformNode`.
4. Parent the cloned hierarchy beneath the wrapper.
5. Parent every wrapper beneath one returned root node.

The wrapper preserves the source node's own local transform and matches the useful part of bp-cloner's wrapper-node behavior.

The adapter returns plain data and does not add anything to a scene. The caller adds the returned root with `addToScene(scene, group.root)`.

### SceneNode Update Strategy

Do not optimize dynamic node updates initially. Add a simple standalone update function that:

- updates existing wrappers when the count is unchanged;
- creates or removes wrapper/clone pairs when count changes;
- preserves the source hierarchy;
- leaves scene ownership explicit.

If dynamic removal after scene registration requires additional Babylon Lite lifecycle handling, specify and test that before exposing it as supported behavior.

### Phase 3 Tests

- root contains one wrapper per matrix;
- each wrapper contains one cloned source hierarchy;
- generated transform and source local transform compose in the expected order;
- source hierarchy is never mutated;
- child meshes share geometry using Babylon Lite's established clone behavior;
- adding the returned root recursively adds child meshes to the scene;
- updates do not duplicate stale children.

## Phase 4: Minimal Demonstration App

Only after Phases 1-3 are stable, create a small Vite page in `packages/lite-cloner`:

- full-screen Babylon Lite canvas;
- one source box rendered through the mesh thin-instance adapter;
- one simple transform-node hierarchy rendered through the SceneNode adapter;
- segmented control to switch between Mesh and SceneNode examples;
- controls for count, position, rotation, scale, growth, offset, and absolute/relative mode;
- reset command;
- clear WebGPU-unavailable and initialization-error states.

The first app is an inspection tool for the API, not the final full cloner editor.

## Later Phases

Add features only after the linear API and both adapters are validated:

1. Radial matrix generator.
2. Matrix/grid generator.
3. Multiple sources and round-robin source indices.
4. Deterministic random effectors.
5. Nested cloner matrix composition.
6. Object-surface distribution from explicit public CPU geometry.
7. Per-instance colors and optional GPU culling.
8. Polished preset-based editor.

Lights and cameras are out of scope.

## Proposed Initial Files

```text
packages/lite-cloner/
  PLAN.md
  package.json
  tsconfig.json
  vite.config.ts
  index.html
  src/
    main.ts
    style.css
    cloner/
      types.ts
      linear.ts
      mesh-adapter.ts
      scene-node-adapter.ts
      index.ts
  test/
    linear.test.ts
    mesh-adapter.test.ts
    scene-node-adapter.test.ts
```

## Validation

For package-only work:

1. Run focused unit tests.
2. Run the package TypeScript check and production Vite build.
3. Run `pnpm run lint:fix` and `pnpm run lint` from the repository root.
4. Use Playwright to inspect the app at desktop and mobile sizes.

If implementation requires changes under `packages/babylon-lite/src/**`, run the full agent-allowed `pnpm test` guardrail. Never run `pnpm test:perf` as an agent.

## First Deliverable

The first implementation task is only Phase 1:

- define the small public types;
- implement `createLinearCloneMatrices`;
- add exact unit tests;
- do not create the app or rendering adapters yet.
