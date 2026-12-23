import { describe, expect, it } from "vitest";
import { lookAt } from "./keyframes";
import type { Clip } from "./types";

const clip = {
  start: 10,
  duration: 60,
  opacity: 100,
  transform: { zoom: 50, x: 0, y: 0, rotation: 0 },
  sections: { transform: true, blend: true },
  animIn: { name: "fade", frames: 15 },
  animOut: { name: "slide", frames: 15 },
} as unknown as Clip;

describe("preset animations", () => {
  it("enters, holds still, then leaves", () => {
    expect(lookAt(clip, 10).opacity).toBe(0);
    expect(lookAt(clip, 40)).toMatchObject({ opacity: 1, x: 0, scale: 1 });
    expect(lookAt(clip, 69).x).toBe(100);
  });
});
