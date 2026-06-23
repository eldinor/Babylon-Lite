import { cloneTransformNode, createTransformNode, setSubtreeVisible } from "babylon-lite";
import type { Mat4, SceneNode, TransformNode, Vec3 } from "babylon-lite";
import type { CloneMatrices } from "./types.js";

export interface SceneNodeCloneGroup {
    readonly root: TransformNode;
    readonly wrappers: TransformNode[];
    readonly clones: SceneNode[];
    readonly capacity: number;
    count: number;
}

interface DecomposedTransform {
    position: Vec3;
    rotation: { x: number; y: number; z: number; w: number };
    scale: Vec3;
}

function matrixToTransform(matrix: Mat4): DecomposedTransform {
    const sx = Math.hypot(matrix[0]!, matrix[1]!, matrix[2]!) || 1;
    const sy = Math.hypot(matrix[4]!, matrix[5]!, matrix[6]!) || 1;
    const sz = Math.hypot(matrix[8]!, matrix[9]!, matrix[10]!) || 1;
    const r00 = matrix[0]! / sx;
    const r01 = matrix[4]! / sy;
    const r02 = matrix[8]! / sz;
    const r10 = matrix[1]! / sx;
    const r11 = matrix[5]! / sy;
    const r12 = matrix[9]! / sz;
    const r20 = matrix[2]! / sx;
    const r21 = matrix[6]! / sy;
    const r22 = matrix[10]! / sz;
    const trace = r00 + r11 + r22;
    let x: number;
    let y: number;
    let z: number;
    let w: number;

    if (trace > 0) {
        const s = Math.sqrt(trace + 1) * 2;
        w = 0.25 * s;
        x = (r21 - r12) / s;
        y = (r02 - r20) / s;
        z = (r10 - r01) / s;
    } else if (r00 > r11 && r00 > r22) {
        const s = Math.sqrt(1 + r00 - r11 - r22) * 2;
        w = (r21 - r12) / s;
        x = 0.25 * s;
        y = (r01 + r10) / s;
        z = (r02 + r20) / s;
    } else if (r11 > r22) {
        const s = Math.sqrt(1 + r11 - r00 - r22) * 2;
        w = (r02 - r20) / s;
        x = (r01 + r10) / s;
        y = 0.25 * s;
        z = (r12 + r21) / s;
    } else {
        const s = Math.sqrt(1 + r22 - r00 - r11) * 2;
        w = (r10 - r01) / s;
        x = (r02 + r20) / s;
        y = (r12 + r21) / s;
        z = 0.25 * s;
    }

    return {
        position: { x: matrix[12]!, y: matrix[13]!, z: matrix[14]! },
        rotation: { x, y, z, w },
        scale: { x: sx, y: sy, z: sz },
    };
}

function applyMatrix(node: TransformNode, matrix: Mat4): void {
    const transform = matrixToTransform(matrix);
    node.position.set(transform.position.x, transform.position.y, transform.position.z);
    node.rotationQuaternion.set(transform.rotation.x, transform.rotation.y, transform.rotation.z, transform.rotation.w);
    node.scaling.set(transform.scale.x, transform.scale.y, transform.scale.z);
}

function attach(parent: SceneNode, child: SceneNode): void {
    child.parent = parent;
    parent.children.push(child);
}

export function createSceneNodeClones(source: SceneNode, transforms: CloneMatrices, name = "cloner", capacity = Math.max(1, transforms.count)): SceneNodeCloneGroup {
    if (!Number.isInteger(capacity) || capacity < transforms.count || capacity < 1) {
        throw new Error("createSceneNodeClones: capacity must be a positive integer no smaller than transform count");
    }

    const root = createTransformNode(`${name}-root`);
    const wrappers: TransformNode[] = [];
    const clones: SceneNode[] = [];

    for (let i = 0; i < capacity; i++) {
        const wrapper = createTransformNode(`${name}-${i}`);
        const clone = cloneTransformNode(source);
        attach(root, wrapper);
        attach(wrapper, clone);
        wrappers.push(wrapper);
        clones.push(clone);
        const matrix = transforms.matrices[i];
        if (matrix) {
            applyMatrix(wrapper, matrix);
        } else {
            setSubtreeVisible(wrapper, false);
        }
    }

    return { root, wrappers, clones, capacity, count: transforms.count };
}

export function updateSceneNodeClones(group: SceneNodeCloneGroup, transforms: CloneMatrices): void {
    if (transforms.count > group.capacity) {
        throw new Error(`updateSceneNodeClones: count ${transforms.count} exceeds capacity ${group.capacity}`);
    }
    for (let i = 0; i < group.capacity; i++) {
        const wrapper = group.wrappers[i]!;
        const matrix = transforms.matrices[i];
        if (matrix) {
            applyMatrix(wrapper, matrix);
            if (i >= group.count) {
                setSubtreeVisible(wrapper, true);
            }
        } else if (i < group.count) {
            setSubtreeVisible(wrapper, false);
        }
    }
    group.count = transforms.count;
}
