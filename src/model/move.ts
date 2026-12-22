import type { AssetKind, Clip, Frame, Id, Project, TrackKind } from "./types";

/**
 * Moving a clip along its track (cross-track dragging comes later).
 *
 * Two behaviours, one function so the on-screen drag and the command can never disagree:
 *
 *  FREE (any track with the magnet off, and every non-main track): the clip may go anywhere that fits. It can never
 *  overlap another clip, so it lands in the NEAREST gap big enough for it — which may be on the far side of a
 *  neighbour (it hops over it). Nothing else moves.
 *
 *  REORDER (the main track with the Main track magnet on): moving is re-ordering. The clip is taken out (the clips
 *  after it close the gap, as in a ripple delete) and put back between two clips: right after the previous one,
 *  pushing the rest later only as far as needed. Whether it goes before or after a neighbour is decided by which side
 *  of that neighbour's middle the dragged clip's middle is on. Dropping it back where it was changes nothing.
 */
export interface MoveTarget {
  mode: "free" | "reorder";
  /** The track the clip will be on after the move (its own track unless it was dragged to another). */
  trackId: Id;
  /** Where the clip will start once the move is applied. */
  start: Frame;
  /** Where to DRAW it while it is being dragged (free: where it will land; reorder: follows the finger). */
  shown: Frame;
  /** Reorder only: the frame (in today's layout) of the gap it will be dropped into, for an insertion marker. */
  indicator: Frame | null;
  /** Dropping here would change nothing. */
  noop: boolean;
  /** Reorder only: how many OTHER clips (in order) come before it after the move; -1 for a free move. */
  index: number;
}

/** Which tracks can hold which assets: pictures (video, photos) on the main and overlay tracks, sound on audio tracks. */
export function trackAccepts(track: TrackKind, asset: AssetKind): boolean {
  return track === "audio" ? asset === "audio" : asset === "video" || asset === "image";
}

const end = (c: Clip) => c.start + c.duration;
const byStart = (a: Clip, b: Clip) => a.start - b.start;

/** The nearest legal start for a clip of `duration`, among the gaps left by `others` (sorted by start). */
function nearestFit(others: Clip[], duration: number, desired: number): number {
  let best = Infinity;
  let bestDist = Infinity;
  let gapStart = 0;
  const consider = (lo: number, hi: number) => {
    if (hi - lo < duration) return; // does not fit
    const s = Math.min(Math.max(desired, lo), hi - duration);
    const dist = Math.abs(s - desired);
    if (dist < bestDist) {
      bestDist = dist;
      best = s;
    }
  };
  for (const o of others) {
    consider(gapStart, o.start);
    gapStart = Math.max(gapStart, end(o));
  }
  consider(gapStart, Infinity);
  return best;
}

export function moveTarget(
  p: Project,
  clipId: Id,
  desiredStart: number,
  ripple: boolean,
  toTrackId?: Id,
): MoveTarget | null {
  const clip = p.clips.find((c) => c.id === clipId);
  const track = clip && p.tracks.find((t) => t.id === clip.trackId);
  if (!clip || !track || !Number.isFinite(desiredStart)) return null;
  const desired = Math.max(0, Math.round(desiredStart));

  // dragged onto another track? Only if that track can hold this kind of clip; otherwise it stays where it is
  const asset = p.assets.find((a) => a.id === clip.assetId);
  const dest =
    toTrackId && toTrackId !== track.id ? p.tracks.find((t) => t.id === toTrackId) : undefined;
  if (
    dest &&
    asset &&
    trackAccepts(dest.kind, asset.kind) &&
    // detached sound (a video file on an audio track) must stay sound
    !(dest.kind !== "audio" && p.tracks.find((t) => t.id === clip.trackId)?.kind === "audio")
  ) {
    const there = p.clips.filter((c) => c.trackId === dest.id).sort(byStart);
    if (!(ripple && dest.kind === "main")) {
      const start = nearestFit(there, clip.duration, desired);
      return {
        mode: "free",
        trackId: dest.id,
        start,
        shown: start,
        indicator: null,
        noop: false,
        index: -1,
      };
    }
    // into the main track with the magnet on: dropped between its clips, which make room
    const middle = desired + clip.duration / 2;
    const k = there.filter((o) => o.start + o.duration / 2 < middle).length;
    const start = k === 0 ? 0 : end(there[k - 1]);
    const indicator =
      k < there.length ? there[k].start : there.length ? end(there[there.length - 1]) : 0;
    return {
      mode: "reorder",
      trackId: dest.id,
      start,
      shown: desired,
      indicator,
      noop: false,
      index: k,
    };
  }

  const others = p.clips
    .filter((c) => c.trackId === clip.trackId && c.id !== clip.id)
    .sort(byStart);

  if (!(ripple && track.kind === "main")) {
    const start = nearestFit(others, clip.duration, desired);
    return {
      mode: "free",
      trackId: track.id,
      start,
      shown: start,
      indicator: null,
      noop: start === clip.start,
      index: -1,
    };
  }

  // reorder: how many other clips has the dragged clip's middle passed?
  const middle = desired + clip.duration / 2;
  const k = others.filter((o) => o.start + o.duration / 2 < middle).length;
  const was = others.filter((o) => o.start < clip.start).length;
  const indicator =
    k < others.length ? others[k].start : others.length ? end(others[others.length - 1]) : 0;
  if (k === was)
    return {
      mode: "reorder",
      trackId: track.id,
      start: clip.start,
      shown: desired,
      indicator: null,
      noop: true,
      index: k,
    };

  // close the gap it leaves, then drop it right after the k-th clip
  const closed = others.map((o) =>
    o.start >= end(clip) ? { ...o, start: o.start - clip.duration } : o,
  );
  const start = k === 0 ? 0 : end(closed[k - 1]);
  return {
    mode: "reorder",
    trackId: track.id,
    start,
    shown: desired,
    indicator,
    noop: false,
    index: k,
  };
}

/**
 * Move a clip; `desiredStart` is where the person put it, the result is where it can legally go. `toTrackId` = the
 * track it was dropped on (ignored if that track cannot hold this kind of clip). Leaving the main track with the
 * magnet on closes the gap behind it; arriving on the main track with the magnet on makes room for it.
 */
export function applyMove(
  p: Project,
  clipId: Id,
  desiredStart: number,
  ripple: boolean,
  toTrackId?: Id,
): Project {
  const t = moveTarget(p, clipId, desiredStart, ripple, toTrackId);
  if (!t || t.noop) return p;
  const clip = p.clips.find((c) => c.id === clipId) as Clip;
  if (t.trackId !== clip.trackId) {
    const from = p.tracks.find((tr) => tr.id === clip.trackId);
    const closeBehind = ripple && from?.kind === "main";
    const there = p.clips.filter((c) => c.trackId === t.trackId).sort(byStart);
    const first = t.mode === "reorder" ? there[t.index] : undefined;
    const push = first ? Math.max(0, t.start + clip.duration - first.start) : 0;
    const after = new Set(t.mode === "reorder" ? there.slice(t.index).map((c) => c.id) : []);
    return {
      ...p,
      clips: p.clips.map((c) => {
        if (c.id === clipId) return { ...c, trackId: t.trackId, start: t.start };
        if (closeBehind && c.trackId === clip.trackId && c.start >= end(clip))
          return { ...c, start: c.start - clip.duration };
        if (after.has(c.id)) return { ...c, start: c.start + push };
        return c;
      }),
    };
  }
  if (t.mode === "free") {
    return { ...p, clips: p.clips.map((c) => (c.id === clipId ? { ...c, start: t.start } : c)) };
  }
  const others = p.clips.filter((c) => c.trackId === clip.trackId && c.id !== clipId).sort(byStart);
  const closed = new Map(
    others.map((o) => [o.id, o.start >= end(clip) ? o.start - clip.duration : o.start] as const),
  );
  const k = t.index;
  // the clips from index k on must clear the dropped clip; push them all by the same amount to keep their spacing
  const first = others[k];
  const push = first ? Math.max(0, t.start + clip.duration - (closed.get(first.id) as number)) : 0;
  const after = new Set(others.slice(k).map((o) => o.id));
  return {
    ...p,
    clips: p.clips.map((c) => {
      if (c.id === clipId) return { ...c, start: t.start };
      const base = closed.get(c.id);
      if (base === undefined) return c; // another track
      return { ...c, start: base + (after.has(c.id) ? push : 0) };
    }),
  };
}
