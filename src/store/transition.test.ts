import { describe, expect, it } from "vitest";
import { lookAt } from "../model/keyframes";
import type { Project } from "../model/types";
import { setTransition } from "./commands";

const clip = (id: string, start: number) => ({
  id,
  trackId: "m",
  start,
  duration: 30,
  opacity: 100,
  transform: { zoom: 50, x: 0, y: 0, rotation: 0 },
  sections: { transform: true, blend: true },
});
const project = {
  tracks: [{ id: "m", kind: "main" }],
  clips: [clip("a", 0), clip("b", 30), clip("c", 90)],
} as unknown as Project;

describe("setTransition", () => {
  it("fades one clip out and the touching one in", () => {
    const [a, b, c] = setTransition("a", "fade", 20).apply(project).clips;
    expect([lookAt(a, 29).opacity, lookAt(b, 30).opacity, lookAt(b, 45).opacity]).toEqual([
      0, 0, 1,
    ]);
    expect(c.transIn).toBeUndefined();
  });
  it("does nothing without a touching clip", () => {
    expect(setTransition("b", "fade", 20).apply(project)).toBe(project);
  });
});
