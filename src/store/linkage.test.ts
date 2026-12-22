import { describe, expect, it } from "vitest";
import type { Project } from "../model/types";
import { removeClips } from "./commands";
import { linked } from "./linkage";

const clip = (id: string, trackId: string, start: number, linkId?: string) => ({
  id,
  trackId,
  start,
  duration: 10,
  sourceIn: 0,
  linkId,
});
const project = {
  tracks: [
    { id: "m", kind: "main" },
    { id: "s", kind: "audio" },
  ],
  clips: [clip("a", "m", 0), clip("b", "m", 10, "k"), clip("sound", "s", 10, "k")],
} as unknown as Project;
const starts = (p: Project) => Object.fromEntries(p.clips.map((c) => [c.id, c.start]));

describe("linked", () => {
  it("shifts the sound when the magnet shifts its picture", () => {
    expect(starts(linked(removeClips(["a"], true)).apply(project))).toEqual({ b: 0, sound: 0 });
  });
  it("deletes the pair together", () => {
    expect(starts(linked(removeClips(["sound"], false)).apply(project))).toEqual({ a: 0 });
  });
});
