import { describe, expect, it } from "vitest";
import type { Project } from "../model/types";
import { slideClip } from "./commands";

const clip = (id: string, start: number, sourceIn: number) => ({
  id,
  trackId: "m",
  assetId: "v",
  start,
  duration: 10,
  sourceIn,
  speed: 1,
});
const project = {
  assets: [{ id: "v", kind: "video", durationFrames: 100 }],
  clips: [clip("a", 0, 0), clip("b", 10, 0), clip("c", 20, 20)],
} as unknown as Project;

describe("slideClip", () => {
  it("moves the middle clip while its neighbours absorb the change", () => {
    const [a, b, c] = slideClip("b", 3).apply(project).clips;
    expect([a.duration, b.start, c.start, c.duration, c.sourceIn]).toEqual([13, 13, 23, 7, 23]);
  });
  it("needs a neighbour on both sides and room to give", () => {
    expect(slideClip("a", 3).apply(project)).toBe(project);
    expect(slideClip("b", 10).apply(project)).toBe(project);
  });
});
