import { describe, expect, it } from "vitest";
import { planAudio } from "../engine/audioPlan";
import type { Project } from "../model/types";
import { detachAudio, setTrackHidden } from "./commands";

const project = {
  settings: { fps: 30 },
  assets: [{ id: "v", kind: "video", source: { type: "stored", mediaId: "f" } }],
  tracks: [
    { id: "m", kind: "main" },
    { id: "s", kind: "audio" },
  ],
  clips: [{ id: "a", trackId: "m", assetId: "v", start: 0, duration: 30, sourceIn: 0, speed: 1 }],
} as unknown as Project;

describe("detachAudio", () => {
  const after = detachAudio(["a"], ["x"]).apply(project);
  it("plays the sound once, from the new audio clip", () => {
    expect(planAudio(after, 0).items.map((i) => i.clipId)).toEqual(["x"]);
  });
  it("does nothing a second time", () => {
    expect(detachAudio(["a"], ["y"]).apply(after)).toBe(after);
  });
});

describe("setTrackHidden", () => {
  it("hides a track, and does nothing if it already is", () => {
    const hidden = setTrackHidden("m", true).apply(project);
    expect(hidden.tracks[0].hidden).toBe(true);
    expect(setTrackHidden("m", true).apply(hidden)).toBe(hidden);
  });
});
