import { describe, expect, it } from "vitest";
import { visualLayers } from "./selectors";
import type { Project } from "./types";

const clip = (id: string, trackId: string) => ({
  id,
  trackId,
  assetId: "v",
  start: 0,
  duration: 10,
});
const project = {
  assets: [{ id: "v", kind: "video" }],
  tracks: [
    { id: "top", kind: "overlay" },
    { id: "low", kind: "overlay" },
    { id: "m", kind: "main" },
  ],
  clips: [clip("a", "top"), clip("b", "low"), clip("c", "m")],
} as unknown as Project;

describe("visualLayers", () => {
  it("stacks the main clip at the bottom and the highest track in front", () => {
    expect(visualLayers(project, 0).map((c) => c.id)).toEqual(["c", "b", "a"]);
    expect(visualLayers(project, 10)).toEqual([]);
  });
});
