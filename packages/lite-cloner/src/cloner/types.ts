import type { Mat4, Vec3 } from "babylon-lite";

export interface LinearClonerOptions {
    count: number;
    position?: Vec3;
    rotation?: Vec3;
    scale?: Vec3;
    offset?: number;
    growth?: number;
    mode?: "absolute" | "relative";
}

export interface CloneMatrices {
    readonly matrices: readonly Mat4[];
    readonly count: number;
}
