import { ADJUSTMENT_ID } from "./adjustment";
import type { Asset, Clip, Frame, Id, Project, Track } from "./types";

export const trackById = (p: Project, id: Id): Track | undefined =>
  p.tracks.find((t) => t.id === id);
export const assetById = (p: Project, id: Id): Asset | undefined =>
  p.assets.find((a) => a.id === id);
export const clipById = (p: Project, id: Id): Clip | undefined => p.clips.find((c) => c.id === id);

export const clipEnd = (c: Clip): Frame => c.start + c.duration;

export const clipsOnTrack = (p: Project, trackId: Id): Clip[] =>
  p.clips.filter((c) => c.trackId === trackId).sort((a, b) => a.start - b.start);

/** Project length = the end of the last clip (0 for an empty project). */
export function projectDuration(p: Project): Frame {
  let end = 0;
  for (const c of p.clips) end = Math.max(end, clipEnd(c));
  return end;
}

/**
 * Every picture showing at `frame`, bottom to top: the main track first, then overlays in the order they are stacked
 * (the higher a track is in the list, the nearer the front). End is exclusive.
 */
export function visualLayers(p: Project, frame: Frame): Clip[] {
  const layers: Clip[] = [];
  for (let i = p.tracks.length - 1; i >= 0; i -= 1) {
    const track = p.tracks[i];
    if (track.kind === "audio" || track.hidden) continue;
    const hit = p.clips.find((c) => {
      if (c.trackId !== track.id || frame < c.start || frame >= clipEnd(c)) return false;
      if (c.assetId === ADJUSTMENT_ID) return false; // nothing of its own to draw
      const a = assetById(p, c.assetId);
      return !!a && (a.kind === "video" || a.kind === "image");
    });
    if (!hit) continue;
    if (track.kind === "main") layers.unshift(hit);
    else layers.push(hit);
  }
  return layers;
}

/** The base picture at `frame` (what playback keeps in step with): the main clip, else the lowest overlay. */
export const activeVisualClip = (p: Project, frame: Frame): Clip | undefined =>
  visualLayers(p, frame)[0];

/** The main video track's first clip — the default selection when the editor opens. */
export function defaultSelection(p: Project): Id[] {
  const main = p.tracks.find((t) => t.kind === "main");
  const first = main ? clipsOnTrack(p, main.id)[0] : undefined;
  return first ? [first.id] : [];
}

/**
 * Which clips a "Split" at `frame` would cut: only clips the playhead is strictly INSIDE (a cut at a clip's very first
 * or last frame would leave an empty piece). If some clips are selected, only those; with nothing selected, the clip
 * on the main track under the playhead (what people expect to be cut). Empty = nothing to split here.
 */
export function splitTargets(p: Project, selected: readonly Id[], frame: Frame): Id[] {
  const inside = p.clips.filter((c) => frame > c.start && frame < clipEnd(c));
  if (selected.length > 0) return inside.filter((c) => selected.includes(c.id)).map((c) => c.id);
  const main = p.tracks.find((t) => t.kind === "main");
  return inside.filter((c) => main && c.trackId === main.id).map((c) => c.id);
}
