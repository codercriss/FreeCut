import type { Clip, Id, Project } from "./types";

/**
 * Trimming a clip: dragging one of its two ends.
 *
 * `edge: "end"`   — `delta` is how many frames the END moves (negative = shorter, positive = longer).
 * `edge: "start"` — `delta` is how many frames the START edge moves (positive = cut from the front, negative = longer).
 *
 * Rules (one place, so the on-screen drag and the command can never disagree):
 *  - a clip keeps at least one frame;
 *  - it can never show more of the file than the file has (stills have no limit);
 *  - normally it may not run into a neighbour on its track (clips on a track never overlap);
 *  - on the MAIN track with the magnet on ("ripple") it never needs room: later main-track clips are pushed or pulled
 *    by the change instead, and trimming the front keeps the clip where it is and moves what follows (the gap closes).
 */
export type TrimEdge = "start" | "end";

export interface TrimBounds {
  min: number;
  max: number;
}

interface Ctx {
  clip: Clip;
  rip: boolean;
  still: boolean;
  assetFrames: number;
  others: Clip[];
}

function context(p: Project, clipId: Id, ripple: boolean): Ctx | null {
  const clip = p.clips.find((c) => c.id === clipId);
  const asset = clip && p.assets.find((a) => a.id === clip.assetId);
  const track = clip && p.tracks.find((t) => t.id === clip.trackId);
  if (!clip || !asset || !track) return null;
  return {
    clip,
    rip: ripple && track.kind === "main",
    still: asset.kind === "image",
    assetFrames: asset.durationFrames,
    others: p.clips.filter((c) => c.trackId === clip.trackId && c.id !== clip.id),
  };
}

/** The range `delta` may take for this edge, or null if the clip is unknown. */
export function trimBounds(
  p: Project,
  clipId: Id,
  edge: TrimEdge,
  ripple: boolean,
): TrimBounds | null {
  const ctx = context(p, clipId, ripple);
  if (!ctx) return null;
  const { clip, rip, still, assetFrames, others } = ctx;
  const end = clip.start + clip.duration;
  if (edge === "end") {
    const fileRoom = still
      ? Infinity
      : Math.max(0, Math.floor((assetFrames - clip.sourceIn) / clip.speed) - clip.duration);
    const nextStart = Math.min(
      Infinity,
      ...others.filter((c) => c.start >= end).map((c) => c.start),
    );
    const neighbourRoom = rip ? Infinity : Math.max(0, nextStart - end);
    return { min: -(clip.duration - 1), max: Math.min(fileRoom, neighbourRoom) };
  }
  const fileRoom = still ? Infinity : Math.floor(clip.sourceIn / clip.speed);
  const prevEnd = Math.max(
    0,
    ...others.filter((c) => c.start + c.duration <= clip.start).map((c) => c.start + c.duration),
  );
  const neighbourRoom = rip ? Infinity : Math.max(0, clip.start - prevEnd);
  return { min: 0 - Math.min(fileRoom, neighbourRoom), max: clip.duration - 1 }; // `0 -`, so no room is 0, not -0
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** What a clip's position and length become after a trim (already-clamped `delta`). */
export function trimmedClip(
  clip: Clip,
  edge: TrimEdge,
  delta: number,
  rip: boolean,
  still = false,
): Pick<Clip, "start" | "duration" | "sourceIn"> {
  if (edge === "end") {
    return { start: clip.start, duration: clip.duration + delta, sourceIn: clip.sourceIn };
  }
  return {
    start: rip ? clip.start : clip.start + delta,
    duration: clip.duration - delta,
    // the front moved by `delta` timeline frames = delta × speed source frames (whole frames)
    sourceIn: still ? clip.sourceIn : clip.sourceIn + Math.round(delta * clip.speed),
  };
}

/** Apply a trim. `delta` is clamped to the allowed range; if that leaves nothing to do, the same project comes back. */
export function applyTrim(
  p: Project,
  clipId: Id,
  edge: TrimEdge,
  delta: number,
  ripple: boolean,
): Project {
  const ctx = context(p, clipId, ripple);
  const bounds = trimBounds(p, clipId, edge, ripple);
  if (!ctx || !bounds || !Number.isFinite(delta)) return p;
  const d = clamp(Math.round(delta), bounds.min, bounds.max);
  if (d === 0) return p;
  const { clip, rip, still } = ctx;
  const oldEnd = clip.start + clip.duration;
  const shift = edge === "end" ? d : -d; // what follows moves by this when rippling
  const next = trimmedClip(clip, edge, d, rip, still);
  return {
    ...p,
    clips: p.clips.map((c) => {
      if (c.id === clipId) return { ...c, ...next };
      if (rip && c.trackId === clip.trackId && c.start >= oldEnd)
        return { ...c, start: c.start + shift };
      return c;
    }),
  };
}
