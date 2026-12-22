import { describe, expect, it } from "vitest";
import type { Project } from "../model/types";
import { insertFreeze, replaceClipAsset } from "./commands";

const project = {
  tracks: [{ id: "m", kind: "main" }],
  assets: [
    { id: "v", kind: "video", source: { type: "stored" }, durationFrames: 100 },
    { id: "i", kind: "image", source: { type: "stored" } },
    { id: "short", kind: "video", source: { type: "stored" }, durationFrames: 4 },
  ],
  clips: [
    { id: "a", trackId: "m", assetId: "v", start: 0, duration: 10, sourceIn: 0, speed: 1 },
    { id: "b", trackId: "m", assetId: "v", start: 10, duration: 5, sourceIn: 0, speed: 1 },
  ],
} as unknown as Project;
const layout = (p: Project) =>
  p.clips.map((c) => [c.id, c.start, c.duration]).sort((x, y) => Number(x[1]) - Number(y[1]));

describe("freeze and replace", () => {
  it("inserts a still and moves the rest along", () => {
    const after = insertFreeze("a", 4, "i", ["s", "r"], 3).apply(project);
    expect(layout(after)).toEqual([
      ["a", 0, 4],
      ["s", 4, 3],
      ["r", 7, 6],
      ["b", 13, 5],
    ]);
  });
  it("shortens a clip to fit shorter media and closes the gap", () => {
    const after = replaceClipAsset("a", "short", true).apply(project);
    expect(layout(after)).toEqual([
      ["a", 0, 4],
      ["b", 4, 5],
    ]);
  });
});
