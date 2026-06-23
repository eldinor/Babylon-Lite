import type { EngineContext, Mesh } from "babylon-lite";
import { describe, expect, it } from "vitest";
import { createLinearCloneMatrices } from "../src/cloner/linear.js";
import { createMeshCloneBinding, packCloneMatrices, updateMeshCloneBinding } from "../src/cloner/mesh-adapter.js";

function mockEngine(): EngineContext {
    return { _renderingContexts: [] } as unknown as EngineContext;
}

function mockEngineWithRenderingContext(): { engine: EngineContext; context: { _renderableVersion: number } } {
    const context = { _renderableVersion: 4 };
    const engine = { _renderingContexts: [context] } as unknown as EngineContext;
    return { engine, context };
}

function mockMesh(): Mesh {
    return { children: [], thinInstances: null } as unknown as Mesh;
}

describe("mesh cloner adapter", () => {
    it("packs matrices contiguously", () => {
        const transforms = createLinearCloneMatrices({ count: 2, position: { x: 3, y: 0, z: 0 } });
        const target = new Float32Array(32);
        packCloneMatrices(transforms, target);
        expect(target[12]).toBe(0);
        expect(target[28]).toBe(3);
    });

    it("creates a power-of-two thin-instance capacity", () => {
        const mesh = mockMesh();
        const binding = createMeshCloneBinding(mockEngine(), mesh, createLinearCloneMatrices({ count: 3 }));
        expect(binding.capacity).toBe(4);
        expect(binding.count).toBe(3);
        expect(mesh.thinInstances?.count).toBe(3);
        expect(mesh.thinInstances?._capacity).toBe(4);
    });

    it("reuses storage while updates fit capacity", () => {
        const mesh = mockMesh();
        const { engine, context } = mockEngineWithRenderingContext();
        const binding = createMeshCloneBinding(engine, mesh, createLinearCloneMatrices({ count: 3 }));
        const initial = binding.matrices;
        updateMeshCloneBinding(binding, createLinearCloneMatrices({ count: 4, position: { x: 9, y: 0, z: 0 } }));
        expect(binding.matrices).toBe(initial);
        expect(binding.count).toBe(4);
        expect(binding.matrices[60]).toBe(9);
        expect(context._renderableVersion).toBe(5);
    });

    it("grows storage when capacity is exceeded", () => {
        const mesh = mockMesh();
        const binding = createMeshCloneBinding(mockEngine(), mesh, createLinearCloneMatrices({ count: 2 }));
        const initial = binding.matrices;
        updateMeshCloneBinding(binding, createLinearCloneMatrices({ count: 5 }));
        expect(binding.matrices).not.toBe(initial);
        expect(binding.capacity).toBe(8);
        expect(mesh.thinInstances?._capacity).toBe(8);
        expect(mesh.thinInstances?.count).toBe(5);
    });

    it("rejects meshes with children", () => {
        const mesh = mockMesh();
        mesh.children.push({} as never);
        expect(() => createMeshCloneBinding(mockEngine(), mesh, createLinearCloneMatrices({ count: 1 }))).toThrow("leaf meshes only");
    });
});
