# Lite Cloner

A small Babylon Lite cloner built around pure transform generation.

## Current Scope

- Linear absolute and relative distributions.
- Babylon Lite `Vec3` configuration and `Mat4` output.
- Thin-instance binding for one leaf `Mesh`.
- Capacity-based cloned hierarchies for one `SceneNode`.
- Interactive Vite demonstration.

Radial/grid distributions, multiple sources, effectors, nesting, and object-surface cloning are later phases documented in `PLAN.md`.

## Core Usage

```ts
import { addToScene, createBox, createEngine, createSceneContext } from "babylon-lite";
import { createLinearCloneMatrices, createMeshCloneBinding, createSceneNodeClones } from "@babylon-lite/lite-cloner";

const engine = await createEngine(canvas);
const scene = createSceneContext(engine);
const box = createBox(engine);

const transforms = createLinearCloneMatrices({
    count: 12,
    position: { x: 14, y: 3.5, z: 0 },
    rotation: { x: 0, y: Math.PI / 2, z: 0 },
    scale: { x: 0.55, y: 1.45, z: 0.55 },
});

createMeshCloneBinding(engine, box, transforms);
addToScene(scene, box);
```

`Mesh` bindings use thin instances and require a leaf mesh. `SceneNode` bindings clone a real hierarchy into a fixed-capacity pool:

```ts
const group = createSceneNodeClones(sourceNode, transforms, "example", 32);
addToScene(scene, group.root);
```

## Commands

```powershell
pnpm --filter @babylon-lite/lite-cloner dev
pnpm --filter @babylon-lite/lite-cloner test
pnpm --filter @babylon-lite/lite-cloner build
```

The module-runner config loader avoids a Windows esbuild config-loader issue in this checkout.
