import { describe, expect, it } from "vitest";
import { valuesAt } from "../model/keyframes";
import type { Clip, Project } from "../model/types";
import { setKeyEase, setKeyValue, toggleKeyframe } from "./commands";

const project = {
  clips: [
    {
      id: "a",
      start: 10,
      duration: 100,
      sourceIn: 0,
      speed: 1,
      opacity: 100,
      transform: { zoom: 50, x: 0, y: 0, rotation: 0 },
    },
  ],
} as unknown as Project;
const first = (p: Project): Clip => p.clips[0];

describe("keyframes", () => {
  it("animates in a straight line between two points and holds outside them", () => {
    let p = toggleKeyframe("a", 10).apply(project);
    p = setKeyValue("a", 30, "x", 40).apply(p);
    expect(valuesAt(first(p), 20).x).toBe(20);
    expect(valuesAt(first(p), 90).x).toBe(40);
  });
  it("keeps the value when the last keyframe is removed", () => {
    let p = setKeyValue("a", 10, "zoom", 80).apply(project);
    p = toggleKeyframe("a", 10).apply(p);
    expect(first(p)).toMatchObject({ keyframes: undefined, transform: { zoom: 80 } });
  });
});

describe("easing", () => {
  const animated = setKeyValue("a", 30, "x", 40).apply(toggleKeyframe("a", 10).apply(project));
  const xAt = (p: Project, f: number) => valuesAt(first(p), f).x;
  it("reshapes the way between two keyframes without moving the ends", () => {
    const p = setKeyEase("a", 15, "in").apply(animated);
    expect([xAt(p, 10), xAt(p, 30)]).toEqual([0, 40]);
    expect(xAt(p, 20)).toBeLessThan(20);
  });
  it("lets a spring pass its target", () => {
    expect(xAt(setKeyEase("a", 10, "spring").apply(animated), 24)).toBeGreaterThan(40);
  });
});
