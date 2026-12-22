import { describe, expect, it } from "vitest";
import type { Project } from "../model/types";
import { slipClip } from "./commands";

const project = {
  assets: [{ id: "v", kind: "video", durationFrames: 100 }],
  clips: [{ id: "a", assetId: "v", start: 5, duration: 40, sourceIn: 10, speed: 1 }],
} as unknown as Project;

describe("slipClip", () => {
  it("moves the source window without leaving the file", () => {
    expect(slipClip("a", 999).apply(project).clips[0]).toMatchObject({ start: 5, sourceIn: 60 });
    expect(slipClip("a", -999).apply(project).clips[0].sourceIn).toBe(0);
  });
});
