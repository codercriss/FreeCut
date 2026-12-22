import { describe, expect, it } from "vitest";
import type { Project } from "../model/types";
import { addTrack, moveTrack, removeTrack } from "./commands";
import { linked } from "./linkage";

const project = {
  tracks: [
    { id: "m", kind: "main" },
    { id: "s", kind: "audio" },
  ],
  clips: [
    { id: "a", trackId: "m", start: 0, duration: 10, linkId: "k" },
    { id: "b", trackId: "s", start: 0, duration: 10, linkId: "k" },
  ],
} as unknown as Project;

describe("tracks", () => {
  it("deletes a track without taking linked clips elsewhere", () => {
    const after = linked(removeTrack("s")).apply(project);
    expect(after.clips.map((c) => c.id)).toEqual(["a"]);
  });
  it("keeps the main track and only reorders like with like", () => {
    expect(removeTrack("m").apply(project)).toBe(project);
    const two = addTrack("audio", "t").apply(project);
    expect(
      moveTrack("t", -1)
        .apply(two)
        .tracks.map((t) => t.id),
    ).toEqual(["m", "t", "s"]);
    expect(moveTrack("s", -1).apply(two)).toBe(two);
  });
});
