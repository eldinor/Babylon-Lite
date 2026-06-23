import { createTransformNode } from "babylon-lite";
import { describe, expect, it } from "vitest";
import { createLinearCloneMatrices } from "../src/cloner/linear.js";
import { createSceneNodeClones, updateSceneNodeClones } from "../src/cloner/scene-node-adapter.js";

describe("SceneNode cloner adapter", () => {
    it("creates wrappers and cloned hierarchies", () => {
        const source = createTransformNode("source", 0, 2, 0);
        const child = createTransformNode("child", 1, 0, 0);
        child.parent = source;
        source.children.push(child);

        const group = createSceneNodeClones(source, createLinearCloneMatrices({ count: 2, position: { x: 4, y: 0, z: 0 } }), "test", 4);

        expect(group.capacity).toBe(4);
        expect(group.count).toBe(2);
        expect(group.root.children).toEqual(group.wrappers);
        expect(group.wrappers[0]!.children[0]).toBe(group.clones[0]);
        expect(group.clones[0]).not.toBe(source);
        expect(group.clones[0]!.children[0]).not.toBe(child);
        expect(group.clones[0]!.position.y).toBe(2);
        expect(group.wrappers[1]!.position.x).toBe(4);
        expect(group.wrappers[2]!.visible).toBe(false);
    });

    it("updates transforms and active visibility within capacity", () => {
        const source = createTransformNode("source");
        const group = createSceneNodeClones(source, createLinearCloneMatrices({ count: 1 }), "test", 3);

        updateSceneNodeClones(group, createLinearCloneMatrices({ count: 3, position: { x: 6, y: 0, z: 0 } }));
        expect(group.count).toBe(3);
        expect(group.wrappers[2]!.position.x).toBe(6);
        expect(group.wrappers[2]!.visible).toBe(true);

        updateSceneNodeClones(group, createLinearCloneMatrices({ count: 1 }));
        expect(group.wrappers[1]!.visible).toBe(false);
        expect(group.wrappers[2]!.visible).toBe(false);
    });

    it("preserves rotation and scaling after matrix decomposition", () => {
        const source = createTransformNode("source");
        const group = createSceneNodeClones(source, createLinearCloneMatrices({ count: 2, rotation: { x: 0, y: Math.PI / 2, z: 0 }, scale: { x: 2, y: 3, z: 4 } }));
        const wrapper = group.wrappers[1]!;
        expect(wrapper.scaling.x).toBeCloseTo(2);
        expect(wrapper.scaling.y).toBeCloseTo(3);
        expect(wrapper.scaling.z).toBeCloseTo(4);
        expect(Math.abs(wrapper.rotationQuaternion.y)).toBeCloseTo(Math.SQRT1_2);
        expect(Math.abs(wrapper.rotationQuaternion.w)).toBeCloseTo(Math.SQRT1_2);
    });

    it("rejects updates beyond capacity", () => {
        const source = createTransformNode("source");
        const group = createSceneNodeClones(source, createLinearCloneMatrices({ count: 1 }), "test", 2);
        expect(() => updateSceneNodeClones(group, createLinearCloneMatrices({ count: 3 }))).toThrow("exceeds capacity");
    });
});
