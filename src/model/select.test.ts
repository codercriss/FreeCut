import { describe, expect, it } from "vitest";
import { clipsFrom } from "./select";
import type { Project } from "./types";

const project = {
  tracks: [{ id: "m" }, { id: "s", locked: true }],
  clips: [
    { id: "a", trackId: "m", start: 0, duration: 10 },
    { id: "b", trackId: "m", start: 10, duration: 10 },
    { id: "c", trackId: "s", start: 0, duration: 30 },
  ],
} as unknown as Project;

describe("clipsFrom", () => {
  it("selects all, or only what is at or after the playhead, skipping locked tracks", () => {
    expect(clipsFrom(project, 0)).toEqual(["a", "b"]);
    expect(clipsFrom(project, 10)).toEqual(["b"]);
  });
});
