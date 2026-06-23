# Portable Brief: Minimal Vite + Babylon Lite Template

Copy this note into a different workspace when asking Codex to create a minimal Vite + Babylon Lite starter. It is intentionally self-contained.

## Goal

Create a tiny TypeScript Vite app that uses `babylon-lite` to render a basic WebGPU scene on first load. The template should be suitable as a clean starting point for experiments, not a copy of this repository's lab/parity harness.

Use the public Babylon Lite API shape:

- `createEngine(canvas)`
- `createSceneContext(engine)`
- `addToScene(scene, entity)`
- `createArcRotateCamera(...)` or `createDefaultCamera(scene)`
- `createHemisphericLight(...)`
- a simple mesh factory such as `createBox`, `createSphere`, or `createGround`
- `createStandardMaterial(...)` or `createPbrMaterial(...)`
- `registerScene(scene)`
- `startEngine(engine)`

Remember the architecture rule: Babylon Lite public objects are pure state; behavior is provided by standalone functions. Do not write code that expects `scene.add(...)`, `engine.runRenderLoop(...)`, `mesh.dispose()`, etc.

## Desired Project Shape

```text
my-babylon-lite-app/
  index.html
  package.json
  tsconfig.json
  vite.config.ts
  src/
    main.ts
    style.css
```

## Package Setup

Use Vite 8 + TypeScript. Preferred package manager is `pnpm`, but the template should also be understandable to npm users.

If `babylon-lite` is published in the environment:

```powershell
pnpm add babylon-lite
pnpm add -D vite@^8 typescript @webgpu/types
```

If working from a local clone instead, use one of these approaches:

- Link/workspace dependency if the template is inside the same pnpm workspace.
- Use a local file dependency pointing at the package directory or packed tarball.

Example `package.json`:

```json
{
    "name": "babylon-lite-vite-template",
    "private": true,
    "type": "module",
    "scripts": {
        "dev": "vite",
        "build": "tsc --noEmit && vite build",
        "preview": "vite preview"
    },
    "dependencies": {
        "babylon-lite": "^0.1.0"
    },
    "devDependencies": {
        "@webgpu/types": "^0.1.52",
        "typescript": "^5.7.0",
        "vite": "^8.0.0"
    }
}
```

Adjust the `babylon-lite` version or dependency source to match what is available, but keep Vite on major version 8 for this template.

## TypeScript Config

Use DOM and WebGPU types:

```json
{
    "compilerOptions": {
        "target": "ES2022",
        "useDefineForClassFields": true,
        "module": "ESNext",
        "lib": ["ES2022", "DOM", "DOM.Iterable"],
        "types": ["@webgpu/types"],
        "skipLibCheck": true,
        "moduleResolution": "bundler",
        "allowImportingTsExtensions": false,
        "isolatedModules": true,
        "moduleDetection": "force",
        "noEmit": true,
        "strict": true
    },
    "include": ["src"]
}
```

## Vite Config

Keep it minimal:

```ts
import { defineConfig } from "vite";

export default defineConfig({
    server: {
        host: "127.0.0.1",
        port: 5173,
    },
});
```

## HTML

```html
<!doctype html>
<html lang="en">
    <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Babylon Lite + Vite</title>
    </head>
    <body>
        <canvas id="app"></canvas>
        <script type="module" src="/src/main.ts"></script>
    </body>
</html>
```

## CSS

```css
html,
body {
    width: 100%;
    height: 100%;
    margin: 0;
    overflow: hidden;
    background: #111318;
}

#app {
    display: block;
    width: 100vw;
    height: 100vh;
}
```

## Main Scene

The exact mesh/material factory signatures may evolve, so when creating the template from a local repo, first inspect `packages/babylon-lite/src/index.ts` and one or two simple scenes under `lab/lite/src/lite/scene*.ts`. Prefer matching the current local examples over guessing.

Use this as the intended starter shape:

```ts
import "./style.css";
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

async function main(): Promise<void> {
    const canvas = document.querySelector<HTMLCanvasElement>("#app");
    if (!canvas) {
        throw new Error("Canvas #app was not found.");
    }
    if (!navigator.gpu) {
        canvas.replaceWith(document.createTextNode("WebGPU is not available in this browser."));
        return;
    }

    const engine = await createEngine(canvas);
    const scene = createSceneContext(engine);
    scene.clearColor = { r: 0.07, g: 0.08, b: 0.1, a: 1 };

    const camera = createArcRotateCamera(Math.PI / 4, Math.PI / 3, 5, { x: 0, y: 0.8, z: 0 });
    attachControl(camera, canvas, scene);
    scene.camera = camera;

    addToScene(scene, createHemisphericLight([0, 1, 0], 0.8));

    const material = createStandardMaterial();
    material.diffuseColor = [0.25, 0.55, 1];
    material.specularColor = [0.08, 0.08, 0.08];

    const box = createBox(engine, 1.4);
    box.material = material;
    box.position.set(0, 0.7, 0);
    addToScene(scene, box);

    await registerScene(scene);
    await startEngine(engine);
}

void main().catch((err: unknown) => {
    console.error(err);
});
```

If the current Babylon Lite API differs from this example, adapt it to the source examples. In particular, verify mesh factory options and camera factory signatures.

## Template Requirements For Future Codex

When asked to build this template:

1. Create the files listed above.
2. Install dependencies only if the user wants commands run; otherwise write the files and report the install command.
3. Check the actual Babylon Lite exports before finalizing imports.
4. Do not add Babylon.js, WebGL fallback, Three.js, React, UI frameworks, parity harness files, or large assets.
5. Keep the first screen as the actual rendering canvas, not a landing page.
6. Ensure `main.ts` handles missing WebGPU gracefully.
7. Start the Vite dev server after implementation if dependencies are installed and give the local URL.

## Quick Verification

After creating the template:

```powershell
pnpm install
pnpm build
pnpm dev
```

Open the printed Vite URL in a WebGPU-capable browser. Chrome/Edge with WebGPU enabled is the expected target.
