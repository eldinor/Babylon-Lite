import { flushThinInstances, invalidateRenderBundles, setThinInstanceCount, setThinInstances } from "babylon-lite";
import type { EngineContext, Mesh } from "babylon-lite";
import type { CloneMatrices } from "./types.js";

export interface MeshCloneBinding {
    readonly engine: EngineContext;
    readonly source: Mesh;
    matrices: Float32Array;
    capacity: number;
    count: number;
}

function capacityFor(count: number): number {
    let capacity = 1;
    while (capacity < count) {
        capacity *= 2;
    }
    return capacity;
}

export function packCloneMatrices(transforms: CloneMatrices, target: Float32Array): void {
    if (target.length < transforms.count * 16) {
        throw new Error("packCloneMatrices: target is too small");
    }
    for (let i = 0; i < transforms.count; i++) {
        const matrix = transforms.matrices[i];
        if (!matrix) {
            throw new Error(`packCloneMatrices: missing matrix at index ${i}`);
        }
        for (let j = 0; j < 16; j++) {
            target[i * 16 + j] = matrix[j]!;
        }
    }
}

export function createMeshCloneBinding(engine: EngineContext, source: Mesh, transforms: CloneMatrices): MeshCloneBinding {
    if (source.children.length > 0) {
        throw new Error("createMeshCloneBinding: the first mesh adapter supports leaf meshes only");
    }
    const capacity = capacityFor(transforms.count);
    const matrices = new Float32Array(capacity * 16);
    packCloneMatrices(transforms, matrices);
    setThinInstances(source, matrices, capacity);
    setThinInstanceCount(source, transforms.count);
    return { engine, source, matrices, capacity, count: transforms.count };
}

export function updateMeshCloneBinding(binding: MeshCloneBinding, transforms: CloneMatrices): void {
    if (transforms.count > binding.capacity) {
        binding.capacity = capacityFor(transforms.count);
        binding.matrices = new Float32Array(binding.capacity * 16);
        packCloneMatrices(transforms, binding.matrices);
        setThinInstances(binding.source, binding.matrices, binding.capacity);
        setThinInstanceCount(binding.source, transforms.count);
    } else {
        packCloneMatrices(transforms, binding.matrices);
        setThinInstanceCount(binding.source, transforms.count);
        flushThinInstances(binding.source);
    }
    // Thin-instance GPU synchronization occurs while the draw is recorded. An
    // opaque cached render bundle would otherwise keep drawing the old matrix
    // buffer contents after an interactive CPU-side update.
    invalidateRenderBundles(binding.engine);
    binding.count = transforms.count;
}
