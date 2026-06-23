import { describe, expect, it } from "vitest";
import { createLinearCloneMatrices } from "../src/cloner/linear.js";

function expectClose(actual: number, expected: number): void {
    expect(actual).toBeCloseTo(expected, 6);
}

describe("createLinearCloneMatrices", () => {
    it("creates the default absolute distribution", () => {
        const result = createLinearCloneMatrices({ count: 3 });

        expect(result.count).toBe(3);
        expect(result.matrices).toHaveLength(3);
        expectClose(result.matrices[0]![13]!, 0);
        expectClose(result.matrices[1]![13]!, 1);
        expectClose(result.matrices[2]![13]!, 2);
    });

    it("treats vectors as first-to-last changes in absolute mode", () => {
        const result = createLinearCloneMatrices({
            count: 3,
            position: { x: 4, y: 2, z: -2 },
            rotation: { x: 0, y: Math.PI / 2, z: 0 },
            scale: { x: 3, y: 2, z: 1 },
        });

        const middle = result.matrices[1]!;
        const last = result.matrices[2]!;
        expect([middle[12], middle[13], middle[14]]).toEqual([2, 1, -1]);
        expectClose(Math.hypot(middle[0]!, middle[1]!, middle[2]!), 2);
        expectClose(Math.hypot(middle[4]!, middle[5]!, middle[6]!), 1.5);
        expectClose(last[0]!, 0);
        expectClose(last[2]!, -3);
        expectClose(last[8]!, 1);
        expectClose(last[10]!, 0);
    });

    it("uses per-step changes in relative mode", () => {
        const result = createLinearCloneMatrices({
            count: 3,
            mode: "relative",
            position: { x: 2, y: 0, z: 0 },
            scale: { x: 2, y: 1, z: 1 },
        });

        expect(result.matrices.map((matrix) => matrix[12])).toEqual([0, 2, 4]);
        expectClose(result.matrices[2]![0]!, 3);
    });

    it("applies growth and offset", () => {
        const result = createLinearCloneMatrices({
            count: 3,
            position: { x: 4, y: 0, z: 0 },
            growth: 0.5,
            offset: 1,
        });

        expect(result.matrices.map((matrix) => matrix[12])).toEqual([1, 2, 3]);
    });

    it("handles zero and one clone", () => {
        expect(createLinearCloneMatrices({ count: 0 })).toEqual({ matrices: [], count: 0 });
        const one = createLinearCloneMatrices({ count: 1, position: { x: 5, y: 0, z: 0 }, offset: 2 });
        expect(one.matrices[0]![12]).toBe(10);
    });

    it("does not mutate inputs", () => {
        const position = { x: 1, y: 2, z: 3 };
        const rotation = { x: 0.1, y: 0.2, z: 0.3 };
        const scale = { x: 2, y: 3, z: 4 };
        createLinearCloneMatrices({ count: 2, position, rotation, scale });
        expect(position).toEqual({ x: 1, y: 2, z: 3 });
        expect(rotation).toEqual({ x: 0.1, y: 0.2, z: 0.3 });
        expect(scale).toEqual({ x: 2, y: 3, z: 4 });
    });

    it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])("rejects invalid count %s", (count) => {
        expect(() => createLinearCloneMatrices({ count })).toThrow("count must be a non-negative integer");
    });
});
