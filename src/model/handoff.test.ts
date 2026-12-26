import { describe, expect, it } from "vitest";
import { handoffAt } from "./handoff";
import type { Project } from "./types";

const clip = (id: string, assetId: string, start: number, sourceIn: number) => ({
  id,
  assetId,
  trackId: "m",
  start,
  duration: 30,
  sourceIn,
  speed: 1,
});
const project = {
  tracks: [{ id: "m", kind: "main" }],
  assets: [
    { id: "v", kind: "video" },
    { id: "w", kind: "video" },
  ],
  clips: [clip("a", "v", 0, 0), clip("b", "v", 30, 30), clip("c", "w", 60, 0)],
} as unknown as Project;

describe("handoffAt", () => {
  it("prepares another file early, but not footage that simply carries on", () => {
    expect(handoffAt(project, 25, 20, 10)).toBeNull();
    expect(handoffAt(project, 45, 20, 10)?.id).toBe("c");
    expect(handoffAt(project, 75, 20, 10)).toBeNull();
  });
});
