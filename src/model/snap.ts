import type { Frame, Id, Project } from "./types";

/**
 * Auto snapping: while a clip or one of its ends is being dragged, an edge near something "interesting" jumps onto it,
 * so edits line up exactly without frame-by-frame fiddling.
 *
 * What it snaps to: the very start (frame 0), the playhead, and the start and end of every OTHER clip on any track.
 * How near is "near" is a distance in pixels at the current zoom (turned into frames by the caller), so it feels the
 * same zoomed in or out.
 */
export interface SnapResult {
  /** How many frames to add to the dragged position to land on the point (0 = no snap). */
  delta: number;
  /** The frame it snapped to, or null if nothing was near enough. */
  point: Frame | null;
}

/** Every frame worth snapping to, de-duplicated and sorted. `exclude` = the clips being dragged (never snap to yourself). */
export function snapPoints(p: Project, exclude: ReadonlySet<Id>, playhead: Frame | null): Frame[] {
  const set = new Set<Frame>([0]);
  if (playhead !== null && Number.isFinite(playhead)) set.add(Math.round(playhead));
  for (const c of p.clips) {
    if (exclude.has(c.id)) continue;
    set.add(c.start);
    set.add(c.start + c.duration);
  }
  return [...set].sort((a, b) => a - b);
}

/**
 * The smallest move, of any of the dragged `edges` (frames), that puts one exactly on a point — if that move is within
 * `threshold` frames. A clip being moved offers both its edges (start and end); a trim offers just the edge it holds.
 * Ties go to the earlier point. `threshold` below 0.5 snaps nothing.
 */
export function snapDelta(
  edges: readonly number[],
  points: readonly Frame[],
  threshold: number,
): SnapResult {
  let best: SnapResult = { delta: 0, point: null };
  let bestDist = Infinity;
  for (const e of edges) {
    for (const pt of points) {
      const dist = Math.abs(pt - e);
      if (dist <= threshold && dist < bestDist) {
        bestDist = dist;
        best = { delta: pt - e, point: pt };
      }
      if (pt - e > threshold) break; // points are sorted: the rest are further away
    }
  }
  return threshold < 0.5 ? { delta: 0, point: null } : best;
}
