import { describe, expect, it } from "vitest";
import { arrangeEffect, setTransition } from "../store/commands";
import { dissolveAt } from "./dissolve";
import { effectSteps } from "./effects";
import { lookAt } from "./keyframes";
import type { Project } from "./types";

const clip = (id: string, start: number) => ({
  id,
  trackId: "m",
  start,
  duration: 30,
  opacity: 100,
  transform: { zoom: 50, x: 0, y: 0, rotation: 0 },
  sections: { transform: true, blend: true, effects: true },
  effects: [
    { id: "1", type: "blur" },
    { id: "2", type: "rgb" },
  ],
});
const project = {
  tracks: [{ id: "m", kind: "main" }],
  clips: [clip("a", 0), clip("b", 30)],
} as unknown as Project;

describe("dissolve and effect order", () => {
  it("keeps the old picture solid under the new one", () => {
    const p = setTransition("a", "dissolve", 10).apply(project);
    const [a, b] = p.clips;
    expect([lookAt(a, 29).opacity, lookAt(b, 30).opacity]).toEqual([1, 0]);
    expect(dissolveAt(p, 35)?.from.id).toBe("a");
    expect(dissolveAt(p, 40)).toBeNull();
    expect(dissolveAt(p, 25, 10)?.active).toBe(false);
  });
  it("draws effects in the listed order, skipping switched-off ones", () => {
    const moved = arrangeEffect("a", "2", -1).apply(project);
    expect(effectSteps(moved.clips[0]).map((s) => (s.rgb ? "rgb" : "blur"))).toEqual([
      "rgb",
      "blur",
    ]);
    const off = arrangeEffect("a", "1", "toggle").apply(project);
    expect(effectSteps(off.clips[0])).toHaveLength(1);
  });
});
