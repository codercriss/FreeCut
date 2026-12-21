import { describe, expect, it } from "vitest";
import type { Project } from "../model/types";
import { duplicateClips } from "./commands";

const project = {
  tracks: [{ id: "m", kind: "main" }],
  clips: [
    { id: "a", trackId: "m", start: 0, duration: 10 },
    { id: "b", trackId: "m", start: 10, duration: 5 },
  ],
} as unknown as Project;
const starts = (p: Project) => Object.fromEntries(p.clips.map((c) => [c.id, c.start]));

describe("duplicateClips", () => {
  it("makes room on the main track with the magnet on", () => {
    expect(starts(duplicateClips(["a"], ["x"], true).apply(project))).toEqual({
      a: 0,
      x: 10,
      b: 20,
    });
  });
  it("uses the first free space with the magnet off", () => {
    expect(starts(duplicateClips(["a"], ["x"], false).apply(project))).toEqual({
      a: 0,
      b: 10,
      x: 15,
    });
  });
  it("ignores unknown clips", () => {
    expect(duplicateClips(["z"], ["x"], true).apply(project)).toBe(project);
  });
});
