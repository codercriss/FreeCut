import { describe, expect, it } from "vitest";
import { motionOf, STILL } from "./motion";
import type { Clip } from "./types";

const key = (at: number, x: number) => ({ at, x, y: 0, zoom: 50, rotation: 0, opacity: 100 });
const clip = {
  start: 0,
  duration: 60,
  sourceIn: 0,
  speed: 1,
  opacity: 100,
  transform: { zoom: 50, x: 0, y: 0, rotation: 0 },
  sections: { transform: true, blend: true, effects: true },
  effects: [{ type: "motionblur", strength: 100 }],
  keyframes: [key(0, 0), key(20, 40)],
} as unknown as Clip;

describe("motionOf", () => {
  it("smears along the movement and is still when nothing moves", () => {
    expect(motionOf(clip, 10, 1, 1).x).toBeCloseTo(0.04);
    expect(motionOf(clip, 40, 1, 1)).toMatchObject({ x: 0, y: 0, zoom: 0 });
    expect(motionOf({ ...clip, effects: [] }, 10, 1, 1)).toBe(STILL);
  });
});
