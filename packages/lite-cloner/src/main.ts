import "./style.css";
import {
    addToScene,
    attachControl,
    createArcRotateCamera,
    createBox,
    createEngine,
    createHemisphericLight,
    createSceneContext,
    createSphere,
    createStandardMaterial,
    createTransformNode,
    registerScene,
    setSubtreeVisible,
    startEngine,
} from "babylon-lite";
import type { EngineContext, Mesh, SceneNode, Vec3 } from "babylon-lite";
import { createLinearCloneMatrices, createMeshCloneBinding, createSceneNodeClones, updateMeshCloneBinding, updateSceneNodeClones } from "./cloner/index.js";
import type { LinearClonerOptions, MeshCloneBinding, SceneNodeCloneGroup } from "./cloner/index.js";

const MAX_COUNT = 32;
const DEG_TO_RAD = Math.PI / 180;

interface DemoState {
    target: "mesh" | "node";
    mode: "absolute" | "relative";
    count: number;
    growth: number;
    offset: number;
    position: Vec3;
    rotationDegrees: Vec3;
    scale: Vec3;
}

const initialState: DemoState = {
    target: "mesh",
    mode: "absolute",
    count: 12,
    growth: 1,
    offset: 0,
    position: { x: 14, y: 3.5, z: 0 },
    rotationDegrees: { x: 0, y: 0, z: 0 },
    scale: { x: 0.55, y: 1.45, z: 0.55 },
};

function cloneState(state: DemoState): DemoState {
    return {
        ...state,
        position: { ...state.position },
        rotationDegrees: { ...state.rotationDegrees },
        scale: { ...state.scale },
    };
}

function requiredElement<T extends Element>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) {
        throw new Error(`Missing required element: ${selector}`);
    }
    return element;
}

function attachNode(parent: SceneNode, child: SceneNode): void {
    child.parent = parent;
    parent.children.push(child);
}

function createMaterial(diffuse: [number, number, number], emissive: [number, number, number]): ReturnType<typeof createStandardMaterial> {
    const material = createStandardMaterial();
    material.diffuseColor = diffuse;
    material.emissiveColor = emissive;
    material.specularColor = [0.2, 0.2, 0.2];
    material.specularPower = 48;
    return material;
}

function createNodeSource(engine: EngineContext): SceneNode {
    const root = createTransformNode("node-source");
    const bar = createBox(engine, 1.2);
    bar.name = "node-bar";
    bar.material = createMaterial([0.94, 0.54, 0.22], [0.09, 0.035, 0.01]);
    bar.scaling.set(1.35, 0.22, 0.22);
    attachNode(root, bar);

    const cap = createSphere(engine, { diameter: 0.52, segments: 16 });
    cap.name = "node-cap";
    cap.material = createMaterial([0.45, 0.88, 0.67], [0.02, 0.09, 0.05]);
    cap.position.set(0.82, 0, 0);
    attachNode(root, cap);
    return root;
}

function buildOptions(state: DemoState): LinearClonerOptions {
    return {
        count: state.count,
        mode: state.mode,
        growth: state.growth,
        offset: state.offset,
        position: state.position,
        rotation: {
            x: state.rotationDegrees.x * DEG_TO_RAD,
            y: state.rotationDegrees.y * DEG_TO_RAD,
            z: state.rotationDegrees.z * DEG_TO_RAD,
        },
        scale: state.scale,
    };
}

function updateVisibility(state: DemoState, mesh: Mesh, nodeGroup: SceneNodeCloneGroup): void {
    setSubtreeVisible(mesh, state.target === "mesh");
    setSubtreeVisible(nodeGroup.root, state.target === "node");
}

function bindInterface(state: DemoState, refresh: () => void, mesh: Mesh, nodeGroup: SceneNodeCloneGroup): void {
    const countInput = requiredElement<HTMLInputElement>("#countInput");
    const growthInput = requiredElement<HTMLInputElement>("#growthInput");
    const offsetInput = requiredElement<HTMLInputElement>("#offsetInput");
    const countOutput = requiredElement<HTMLOutputElement>("#countOutput");
    const growthOutput = requiredElement<HTMLOutputElement>("#growthOutput");
    const offsetOutput = requiredElement<HTMLOutputElement>("#offsetOutput");
    const instanceReadout = requiredElement<HTMLElement>("#instanceReadout");

    const syncReadouts = (): void => {
        countOutput.value = String(state.count);
        growthOutput.value = state.growth.toFixed(2);
        offsetOutput.value = state.offset.toFixed(2);
        instanceReadout.textContent = `${state.count} ${state.target === "mesh" ? "instances" : "nodes"}`;
    };

    countInput.addEventListener("input", () => {
        state.count = Number(countInput.value);
        syncReadouts();
        refresh();
    });
    growthInput.addEventListener("input", () => {
        state.growth = Number(growthInput.value);
        syncReadouts();
        refresh();
    });
    offsetInput.addEventListener("input", () => {
        state.offset = Number(offsetInput.value);
        syncReadouts();
        refresh();
    });

    for (const button of document.querySelectorAll<HTMLButtonElement>("[data-target]")) {
        button.addEventListener("click", () => {
            state.target = button.dataset.target === "node" ? "node" : "mesh";
            for (const peer of document.querySelectorAll<HTMLButtonElement>("[data-target]")) {
                const selected = peer === button;
                peer.classList.toggle("is-selected", selected);
                peer.setAttribute("aria-pressed", String(selected));
            }
            updateVisibility(state, mesh, nodeGroup);
            syncReadouts();
        });
    }

    for (const button of document.querySelectorAll<HTMLButtonElement>("[data-mode]")) {
        button.addEventListener("click", () => {
            state.mode = button.dataset.mode === "relative" ? "relative" : "absolute";
            for (const peer of document.querySelectorAll<HTMLButtonElement>("[data-mode]")) {
                const selected = peer === button;
                peer.classList.toggle("is-selected", selected);
                peer.setAttribute("aria-pressed", String(selected));
            }
            refresh();
        });
    }

    const vectors: Array<[string, Vec3]> = [
        ["position", state.position],
        ["rotation", state.rotationDegrees],
        ["scale", state.scale],
    ];
    for (const [name, vector] of vectors) {
        const inputs = requiredElement<HTMLElement>(`[data-vector="${name}"]`).querySelectorAll<HTMLInputElement>("input");
        const axes: Array<keyof Vec3> = ["x", "y", "z"];
        inputs.forEach((input, index) => {
            input.addEventListener("input", () => {
                const axis = axes[index];
                if (axis) {
                    vector[axis] = Number(input.value);
                    refresh();
                }
            });
        });
    }

    requiredElement<HTMLButtonElement>("#resetButton").addEventListener("click", () => {
        const reset = cloneState(initialState);
        state.target = reset.target;
        state.mode = reset.mode;
        state.count = reset.count;
        state.growth = reset.growth;
        state.offset = reset.offset;
        Object.assign(state.position, reset.position);
        Object.assign(state.rotationDegrees, reset.rotationDegrees);
        Object.assign(state.scale, reset.scale);
        countInput.value = String(state.count);
        growthInput.value = String(state.growth);
        offsetInput.value = String(state.offset);
        for (const [name, vector] of vectors) {
            const inputs = requiredElement<HTMLElement>(`[data-vector="${name}"]`).querySelectorAll<HTMLInputElement>("input");
            inputs[0]!.value = String(vector.x);
            inputs[1]!.value = String(vector.y);
            inputs[2]!.value = String(vector.z);
        }
        for (const button of document.querySelectorAll<HTMLButtonElement>("[data-target]")) {
            const selected = button.dataset.target === state.target;
            button.classList.toggle("is-selected", selected);
            button.setAttribute("aria-pressed", String(selected));
        }
        for (const button of document.querySelectorAll<HTMLButtonElement>("[data-mode]")) {
            const selected = button.dataset.mode === state.mode;
            button.classList.toggle("is-selected", selected);
            button.setAttribute("aria-pressed", String(selected));
        }
        updateVisibility(state, mesh, nodeGroup);
        syncReadouts();
        refresh();
    });

    syncReadouts();
}

async function createDemo(canvas: HTMLCanvasElement): Promise<void> {
    const engine = await createEngine(canvas);
    const scene = createSceneContext(engine);
    scene.clearColor = { r: 0.055, g: 0.065, b: 0.06, a: 1 };
    const camera = createArcRotateCamera(-1.12, 1.06, 24, { x: 7, y: 1, z: 0 });
    if (window.matchMedia("(max-width: 760px)").matches) {
        camera.radius = 30;
    }
    scene.camera = camera;
    attachControl(camera, canvas, scene);

    addToScene(scene, createHemisphericLight([0, 1, 0], 0.92));

    const state = cloneState(initialState);
    const initialTransforms = createLinearCloneMatrices(buildOptions(state));

    const mesh = createBox(engine, 1.05);
    mesh.name = "thin-instance-source";
    mesh.material = createMaterial([0.34, 0.76, 0.92], [0.025, 0.08, 0.11]);
    const meshBinding: MeshCloneBinding = createMeshCloneBinding(engine, mesh, initialTransforms);

    const nodeSource = createNodeSource(engine);
    const nodeGroup = createSceneNodeClones(nodeSource, initialTransforms, "node-clone", MAX_COUNT);
    setSubtreeVisible(nodeGroup.root, false);

    addToScene(scene, mesh);
    addToScene(scene, nodeGroup.root);

    const refresh = (): void => {
        const transforms = createLinearCloneMatrices(buildOptions(state));
        updateMeshCloneBinding(meshBinding, transforms);
        updateSceneNodeClones(nodeGroup, transforms);
    };

    bindInterface(state, refresh, mesh, nodeGroup);

    await registerScene(scene);
    await startEngine(engine);
    const status = requiredElement<HTMLElement>("#runtimeStatus");
    status.textContent = "Linear · WebGPU";
    canvas.dataset.ready = "true";
}

async function main(): Promise<void> {
    const canvas = requiredElement<HTMLCanvasElement>("#renderCanvas");
    if (!navigator.gpu) {
        throw new Error("WebGPU is not available in this browser.");
    }
    await createDemo(canvas);
}

void main().catch((error: unknown) => {
    const panel = requiredElement<HTMLElement>("#errorPanel");
    panel.hidden = false;
    panel.textContent = error instanceof Error ? error.message : String(error);
    requiredElement<HTMLElement>("#runtimeStatus").textContent = "Initialization failed";
});
