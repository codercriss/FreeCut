import { describe, expect, it } from "vitest";
import type { Project } from "../model/types";
import { setClipSpeed } from "./commands";

const project = {
  tracks: [{ id: "m", kind: "main" }],
  clips: [
    { id: "a", trackId: "m", start: 0, duration: 40, speed: 1 },
    { id: "b", trackId: "m", start: 40, duration: 10, speed: 1 },
  ],
} as unknown as Project;

describe("setClipSpeed", () => {
  it("changes the length and moves what follows", () => {
    const [a, b] = setClipSpeed(["a"], 2, true).apply(project).clips;
    expect([a.duration, a.speed, b.start]).toEqual([20, 2, 20]);
  });
  it("refuses to run into the next clip without the magnet", () => {
    expect(setClipSpeed(["a"], 0.5, false).apply(project)).toBe(project);
  });
});
