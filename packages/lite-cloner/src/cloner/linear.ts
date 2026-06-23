import { mat4Compose } from "babylon-lite";
import type { CloneMatrices, LinearClonerOptions } from "./types.js";

function validateFinite(name: string, value: number): void {
    if (!Number.isFinite(value)) {
        throw new Error(`createLinearCloneMatrices: ${name} must be finite`);
    }
}

function validateOptions(options: LinearClonerOptions): void {
    if (!Number.isInteger(options.count) || options.count < 0) {
        throw new Error("createLinearCloneMatrices: count must be a non-negative integer");
    }
    validateFinite("offset", options.offset ?? 0);
    validateFinite("growth", options.growth ?? 1);
    for (const [name, vector] of [
        ["position", options.position],
        ["rotation", options.rotation],
        ["scale", options.scale],
    ] as const) {
        if (vector) {
            validateFinite(`${name}.x`, vector.x);
            validateFinite(`${name}.y`, vector.y);
            validateFinite(`${name}.z`, vector.z);
        }
    }
}

function eulerToQuaternion(rx: number, ry: number, rz: number): readonly [number, number, number, number] {
    const cx = Math.cos(rx * 0.5);
    const sx = Math.sin(rx * 0.5);
    const cy = Math.cos(ry * 0.5);
    const sy = Math.sin(ry * 0.5);
    const cz = Math.cos(rz * 0.5);
    const sz = Math.sin(rz * 0.5);
    return [sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz + sx * sy * cz, cx * cy * cz - sx * sy * sz];
}

export function createLinearCloneMatrices(options: LinearClonerOptions): CloneMatrices {
    validateOptions(options);

    const count = options.count;
    const position = options.position ?? { x: 0, y: 2, z: 0 };
    const rotation = options.rotation ?? { x: 0, y: 0, z: 0 };
    const scale = options.scale ?? { x: 1, y: 1, z: 1 };
    const growth = options.growth ?? 1;
    const offset = options.offset ?? 0;
    const relative = options.mode === "relative";
    const denominator = count > 1 ? count - 1 : 1;
    const offsetProgress = (relative ? offset : offset / denominator) * growth;
    const matrices = new Array(count);

    for (let i = 0; i < count; i++) {
        const progress = (relative ? i : i / denominator) * growth;
        const positionProgress = progress + offsetProgress;
        const [qx, qy, qz, qw] = eulerToQuaternion(rotation.x * progress, rotation.y * progress, rotation.z * progress);
        matrices[i] = mat4Compose(
            position.x * positionProgress,
            position.y * positionProgress,
            position.z * positionProgress,
            qx,
            qy,
            qz,
            qw,
            1 + (scale.x - 1) * progress,
            1 + (scale.y - 1) * progress,
            1 + (scale.z - 1) * progress
        );
    }

    return { matrices, count };
}
