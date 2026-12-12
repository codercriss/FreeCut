import { describe, expect, it } from "vitest";
import { createSampleProject } from "./sample";
import { snapDelta, snapPoints } from "./snap";
import type { Clip, Project } from "./types";

const base = createSampleProject(1);
const proto = base.clips.find((c) => c.id === "clip-main")!;
const mk = (id: string, start: number, duration: number, trackId = "track-main"): Clip => ({
  ...proto,
  id,
  trackId,
  start,
  duration,
});
const proj = (clips: Clip[]): Project => ({ ...base, clips });

describe("snapPoints", () => {
  const p = proj([mk("A", 100, 50), mk("B", 300, 100), mk("O", 120, 40, "track-overlay-1")]);

  it("are frame 0, the playhead, and every clip's start and end, on every track, sorted and de-duplicated", () => {
    expect(snapPoints(p, new Set(), 200)).toEqual([0, 100, 120, 150, 160, 200, 300, 400]);
  });
  it("leave out the clips being dragged (never snap to yourself)", () => {
    expect(snapPoints(p, new Set(["A", "O"]), null)).toEqual([0, 300, 400]);
  });
  it("ignore a missing or odd playhead", () => {
    expect(snapPoints(p, new Set(), null)).not.toContain(Number.NaN);
    expect(snapPoints(p, new Set(), Number.NaN)).toEqual([0, 100, 120, 150, 160, 300, 400]);
  });
  it("round a fractional playhead to a whole frame", () => {
    expect(snapPoints(proj([]), new Set(), 41.6)).toEqual([0, 42]);
  });
});

describe("snapDelta", () => {
  const points = [0, 100, 300, 400];

  it("moves an edge onto a point that is close enough", () => {
    expect(snapDelta([97], points, 5)).toEqual({ delta: 3, point: 100 });
    expect(snapDelta([104], points, 5)).toEqual({ delta: -4, point: 100 });
  });
  it("does nothing when no point is near enough", () => {
    expect(snapDelta([200], points, 5)).toEqual({ delta: 0, point: null });
    expect(snapDelta([106], points, 5)).toEqual({ delta: 0, point: null });
  });
  it("an edge already exactly on a point reports it (delta 0 but a point, so the line can show)", () => {
    expect(snapDelta([300], points, 5)).toEqual({ delta: 0, point: 300 });
  });
  it("with two edges (a clip being moved), the closest edge wins", () => {
    // start 95 is 5 from 100; end 298 is 2 from 300 → the end snaps
    expect(snapDelta([95, 298], points, 6)).toEqual({ delta: 2, point: 300 });
  });
  it("ties go to the earlier point", () => {
    expect(snapDelta([200], [100, 300], 100)).toEqual({ delta: -100, point: 100 });
  });
  it("a threshold under half a frame snaps nothing", () => {
    expect(snapDelta([100], points, 0.2)).toEqual({ delta: 0, point: null });
  });
  it("copes with no points and no edges", () => {
    expect(snapDelta([50], [], 10)).toEqual({ delta: 0, point: null });
    expect(snapDelta([], points, 10)).toEqual({ delta: 0, point: null });
  });
});
