import { ADJUSTMENT_ID } from "../model/adjustment";
import type { Transition } from "../model/types";
import type { Pose } from "../model/gesture";
import type { Animation } from "../model/types";
import { NO_ADJUST, NO_CROP } from "../model/look";
import type { Adjust } from "../model/types";
import type { Crop } from "../model/types";
import { keyAt, keyPosition, valuesAt } from "../model/keyframes";
import type { Ease, Keyframe, KeyValues } from "../model/types";
import { DEFAULT_SECTIONS, DEFAULT_TRANSFORM, sectionDefaults } from "../model/defaults";
import { clamp } from "../model/time";
import { applyMove } from "../model/move";
import { applyTrim, type TrimEdge } from "../model/trim";
import type { Asset, BlendMode, Clip, ClipSection, Frame, Id, Project } from "../model/types";
import type { Command } from "./projectStore";

/** Return a project with `fn` applied to one clip; the SAME project if the clip is missing or unchanged. */
function mapClip(p: Project, clipId: Id, fn: (c: Clip) => Clip): Project {
  let changed = false;
  const clips = p.clips.map((c) => {
    if (c.id !== clipId) return c;
    const next = fn(c);
    if (next !== c) changed = true;
    return next;
  });
  return changed ? { ...p, clips } : p;
}

const clipCmd = (
  type: string,
  label: string,
  clipId: Id,
  fn: (c: Clip) => Clip,
  coalesce = false,
): Command => ({
  type,
  label,
  coalesceKey: coalesce ? `${type}:${clipId}` : undefined,
  apply: (p) => mapClip(p, clipId, fn),
});

export const renameProject = (name: string): Command => ({
  type: "project.rename",
  label: "Rename project",
  apply: (p) => {
    const next = name.trim();
    return next && next !== p.name ? { ...p, name: next } : p;
  },
});

export const setTrackMuted = (trackId: Id, muted: boolean): Command => ({
  type: "track.mute",
  label: muted ? "Mute track" : "Unmute track",
  apply: (p) => {
    const t = p.tracks.find((x) => x.id === trackId);
    if (!t || t.muted === muted) return p;
    return { ...p, tracks: p.tracks.map((x) => (x.id === trackId ? { ...x, muted } : x)) };
  },
});

export const setClipOpacity = (clipId: Id, opacity: number): Command =>
  clipCmd(
    "clip.opacity",
    "Change opacity",
    clipId,
    (c) => {
      const v = clamp(Math.round(opacity), 0, 100);
      return v === c.opacity ? c : { ...c, opacity: v };
    },
    true,
  );

export const setFilterStrength = (clipId: Id, strength: number): Command =>
  clipCmd(
    "clip.filterStrength",
    "Change filter strength",
    clipId,
    (c) => {
      if (!c.filter) return c;
      const v = clamp(Math.round(strength), 0, 100);
      return v === c.filter.strength ? c : { ...c, filter: { ...c.filter, strength: v } };
    },
    true,
  );

export const setClipZoom = (clipId: Id, zoom: number): Command =>
  clipCmd(
    "clip.zoom",
    "Change zoom",
    clipId,
    (c) => {
      const v = clamp(Math.round(zoom), 0, 100);
      return v === c.transform.zoom ? c : { ...c, transform: { ...c.transform, zoom: v } };
    },
    true,
  );

export const setClipBlend = (clipId: Id, blend: BlendMode): Command =>
  clipCmd("clip.blend", "Change blend mode", clipId, (c) =>
    c.blend === blend ? c : { ...c, blend },
  );

export const setClipSectionEnabled = (
  clipId: Id,
  section: ClipSection,
  enabled: boolean,
): Command =>
  clipCmd("clip.section", `${enabled ? "Enable" : "Disable"} ${section}`, clipId, (c) =>
    c.sections[section] === enabled ? c : { ...c, sections: { ...c.sections, [section]: enabled } },
  );

export const removeClipEffect = (clipId: Id, effectId: Id): Command =>
  clipCmd("clip.removeEffect", "Remove effect", clipId, (c) =>
    c.effects.some((e) => e.id === effectId)
      ? { ...c, effects: c.effects.filter((e) => e.id !== effectId) }
      : c,
  );

export const resetClipSection = (clipId: Id, section: ClipSection): Command =>
  clipCmd("clip.resetSection", `Reset ${section}`, clipId, (c) => {
    const next = { ...c, ...sectionDefaults(section) };
    if (section === "transform" || section === "blend") next.keyframes = undefined;
    if (section === "transform") {
      next.flipX = next.flipY = undefined;
      next.crop = undefined;
    }
    return JSON.stringify(next) === JSON.stringify(c) ? c : next;
  });

/* ───────────── media / timeline commands (Phase 1a) ───────────── */

/** Add imported assets to the library. One command = one undo step for a whole batch. Ids already present are skipped. */
export const addAssets = (assets: Asset[]): Command => ({
  type: "assets.add",
  label: assets.length === 1 ? "Import media" : `Import ${assets.length} files`,
  apply: (p) => {
    const have = new Set(p.assets.map((a) => a.id));
    const fresh = assets.filter((a) => !have.has(a.id));
    return fresh.length ? { ...p, assets: [...p.assets, ...fresh] } : p;
  },
});

export const renameAsset = (assetId: Id, name: string): Command => ({
  type: "asset.rename",
  label: "Rename media",
  apply: (p) => {
    const next = name.trim();
    const a = p.assets.find((x) => x.id === assetId);
    if (!a || !next || next === a.name) return p;
    return { ...p, assets: p.assets.map((x) => (x.id === assetId ? { ...x, name: next } : x)) };
  },
});

/** Remove an asset AND every clip that uses it, as one undoable step (undo brings both back). */
export const removeAsset = (assetId: Id): Command => ({
  type: "asset.remove",
  label: "Delete media",
  apply: (p) => {
    if (!p.assets.some((a) => a.id === assetId)) return p;
    return {
      ...p,
      assets: p.assets.filter((a) => a.id !== assetId),
      clips: p.clips.filter((c) => c.assetId !== assetId),
    };
  },
});

/**
 * Append a clip of `assetId` to the end of the matching track (audio → first audio track, otherwise the main
 * track). `clipId` is passed in so `apply` stays pure.
 */
export const addClipFromAsset = (assetId: Id, clipId: Id): Command => ({
  type: "clip.addFromAsset",
  label: "Add to timeline",
  apply: (p) => {
    const asset = p.assets.find((a) => a.id === assetId);
    if (!asset || asset.durationFrames <= 0 || p.clips.some((c) => c.id === clipId)) return p;
    const track = p.tracks.find((t) => t.kind === (asset.kind === "audio" ? "audio" : "main"));
    if (!track) return p;
    const start = p.clips.reduce(
      (end, c) => (c.trackId === track.id ? Math.max(end, c.start + c.duration) : end),
      0,
    );
    const clip: Clip = {
      id: clipId,
      trackId: track.id,
      assetId,
      start,
      duration: asset.durationFrames,
      sourceIn: 0,
      speed: 1,
      transform: { ...DEFAULT_TRANSFORM },
      opacity: 100,
      blend: "normal",
      filter: null,
      effects: [],
      sections: { ...DEFAULT_SECTIONS },
    };
    return { ...p, clips: [...p.clips, clip] };
  },
});

/** Several commands as ONE step: one tap, one undo (e.g. splitting two selected clips at once). */
export const batch = (type: string, label: string, commands: Command[]): Command => ({
  type,
  label,
  apply: (p) => commands.reduce((acc, c) => c.apply(acc), p),
});

/** The first frame at or after `from` where `length` frames fit on the track. */
const freeStart = (clips: Project["clips"], trackId: Id, from: Frame, length: Frame): Frame =>
  clips
    .filter((c) => c.trackId === trackId)
    .sort((a, b) => a.start - b.start)
    .reduce(
      (at, c) => (c.start < at + length && c.start + c.duration > at ? c.start + c.duration : at),
      from,
    );

const cloneClip = (c: Clip): Clip => JSON.parse(JSON.stringify(c)) as Clip; // a clip is plain data

/**
 * Cut a clip in two at timeline frame `atFrame`: the first piece keeps the clip's id and everything before the cut,
 * the second (`newClipId`) is an independent copy of all its settings starting at the cut. Together they show exactly
 * what the clip showed. Nothing happens if the cut is not strictly inside the clip. `newClipId` is passed in so
 * `apply` stays pure.
 */
export const splitClip = (clipId: Id, atFrame: Frame, newClipId: Id): Command => ({
  type: "clip.split",
  label: "Split",
  apply: (p) => {
    const i = p.clips.findIndex((c) => c.id === clipId);
    if (i < 0 || p.clips.some((c) => c.id === newClipId) || !Number.isInteger(atFrame)) return p;
    const clip = p.clips[i];
    const end = clip.start + clip.duration;
    if (atFrame <= clip.start || atFrame >= end) return p;
    const firstLength = atFrame - clip.start;
    const second: Clip = {
      ...cloneClip(clip),
      id: newClipId,
      linkId: clip.linkId && `${clip.linkId}/${atFrame}`, // the two right halves pair up with each other
      start: atFrame,
      duration: end - atFrame,
      transIn: undefined,
      animIn: undefined, // the entrance stays with the first piece, the exit with the second
      // source frames used by the first piece = its timeline length × speed (kept whole: the model is in whole frames)
      sourceIn: clip.sourceIn + Math.round(firstLength * clip.speed),
    };
    const clips = [...p.clips];
    clips.splice(
      i,
      1,
      { ...clip, duration: firstLength, animOut: undefined, transOut: undefined },
      second,
    );
    return { ...p, clips };
  },
});

/**
 * Delete clips. With `ripple`, clips after a deleted one on the MAIN track move left to close the gap (the "Main track
 * magnet" behaviour); other tracks are never shifted, so overlays and audio stay where they are.
 */
export const removeClips = (clipIds: readonly Id[], ripple: boolean): Command => ({
  type: "clip.remove",
  label: "Delete",
  apply: (p) => {
    const gone = new Set(clipIds.filter((id) => p.clips.some((c) => c.id === id)));
    if (gone.size === 0) return p;
    const removed = p.clips.filter((c) => gone.has(c.id));
    const mainTracks = new Set(p.tracks.filter((t) => t.kind === "main").map((t) => t.id));
    const clips = p.clips
      .filter((c) => !gone.has(c.id))
      .map((c) => {
        if (!ripple || !mainTracks.has(c.trackId)) return c;
        const shift = removed
          .filter((r) => r.trackId === c.trackId && r.start + r.duration <= c.start)
          .reduce((n, r) => n + r.duration, 0);
        return shift > 0 ? { ...c, start: c.start - shift } : c;
      });
    return { ...p, clips };
  },
});

/**
 * Trim one end of a clip by `delta` frames (see `model/trim.ts` for the rules, including ripple on the main track).
 * `ripple` = the Main track magnet is on. The amount is clamped to what is allowed; nothing to do = no change.
 */
export const trimClip = (clipId: Id, edge: TrimEdge, delta: number, ripple: boolean): Command => ({
  type: "clip.trim",
  label: "Trim",
  apply: (p) => applyTrim(p, clipId, edge, delta, ripple),
});

/**
 * Move a clip along its track to where it was dropped (`desiredStart`): free (nearest gap that fits) or, on the main
 * track with the magnet on (`ripple`), a re-order; `toTrackId` = dropped onto another track. See `model/move.ts`.
 */
export const moveClip = (
  clipId: Id,
  desiredStart: Frame,
  ripple: boolean,
  toTrackId?: Id,
): Command => ({
  type: "clip.move",
  label: "Move",
  apply: (p) => applyMove(p, clipId, desiredStart, ripple, toTrackId),
});

/**
 * Copy clips, each copy right after its original. On the MAIN track with the magnet (`ripple`), later clips move
 * right to make room; otherwise the copy takes the first free space at or after the original's end.
 * `newIds[i]` is the id for the copy of `clipIds[i]`, so `apply` stays pure.
 */
export const duplicateClips = (
  clipIds: readonly Id[],
  newIds: readonly Id[],
  ripple: boolean,
): Command => ({
  type: "clip.duplicate",
  label: "Duplicate",
  apply: (p) => {
    const main = new Set(p.tracks.filter((t) => t.kind === "main").map((t) => t.id));
    let clips = p.clips;
    clipIds.forEach((id, i) => {
      const src = clips.find((c) => c.id === id);
      if (!src || clips.some((c) => c.id === newIds[i])) return;
      let start = src.start + src.duration;
      if (ripple && main.has(src.trackId)) {
        clips = clips.map((c) =>
          c.trackId === src.trackId && c.start >= start
            ? { ...c, start: c.start + src.duration }
            : c,
        );
      } else {
        start = freeStart(clips, src.trackId, start, src.duration);
      }
      clips = [...clips, { ...cloneClip(src), id: newIds[i], start, linkId: undefined }];
    });
    return clips === p.clips ? p : { ...p, clips };
  },
});

/**
 * Paste copied clips at frame `at`, keeping their spacing. On the MAIN track with the magnet (`ripple`) they go in
 * as one block (after a clip the playhead is inside, never cutting it) and later clips move right. Elsewhere each
 * takes the first free space. Clips whose track or media no longer exists are skipped.
 */
export const pasteClips = (
  copied: Project["clips"],
  newIds: readonly Id[],
  at: Frame,
  ripple: boolean,
): Command => ({
  type: "clip.paste",
  label: "Paste",
  apply: (p) => {
    const first = Math.min(...copied.map((c) => c.start));
    const insert = new Map<Id, Frame>(); // main track → where the next pasted clip goes
    let clips = p.clips;
    [...copied]
      .map((c, i) => ({ c, id: newIds[i] }))
      .sort((a, b) => a.c.start - b.c.start)
      .forEach(({ c, id }) => {
        const track = p.tracks.find((t) => t.id === c.trackId);
        if (!track || !p.assets.some((a) => a.id === c.assetId)) return;
        if (clips.some((x) => x.id === id)) return;
        let start = at + c.start - first;
        if (ripple && track.kind === "main") {
          let point = insert.get(track.id);
          if (point === undefined) {
            const onTrack = clips.filter((x) => x.trackId === track.id);
            const under = onTrack.find((x) => x.start < at && x.start + x.duration > at);
            const end = Math.max(0, ...onTrack.map((x) => x.start + x.duration));
            point = under ? under.start + under.duration : Math.min(at, end);
          }
          const from = point;
          clips = clips.map((x) =>
            x.trackId === track.id && x.start >= from ? { ...x, start: x.start + c.duration } : x,
          );
          start = from;
          insert.set(track.id, from + c.duration);
        } else {
          start = freeStart(clips, track.id, start, c.duration);
        }
        clips = [...clips, { ...cloneClip(c), id, start, linkId: undefined }];
      });
    return clips === p.clips ? p : { ...p, clips };
  },
});

/** Can this clip's sound be moved to its own clip? An imported video, not yet detached, with room below it. */
export const canDetach = (p: Project, clipId: Id): boolean => {
  const clip = p.clips.find((c) => c.id === clipId);
  const asset = clip && p.assets.find((a) => a.id === clip.assetId);
  const audio = p.tracks.find((t) => t.kind === "audio");
  if (!clip || !asset || !audio || clip.detached) return false;
  if (asset.kind !== "video" || asset.source.type !== "stored" || clip.trackId === audio.id)
    return false;
  return freeStart(p.clips, audio.id, clip.start, clip.duration) === clip.start;
};

/** Move each clip's sound to the audio track, lined up with its picture. `newIds[i]` goes with `clipIds[i]`. */
export const detachAudio = (clipIds: readonly Id[], newIds: readonly Id[]): Command => ({
  type: "clip.detachAudio",
  label: "Detach audio",
  apply: (p) =>
    clipIds.reduce((acc, id, i) => {
      if (!canDetach(acc, id) || acc.clips.some((c) => c.id === newIds[i])) return acc;
      const source = acc.clips.find((c) => c.id === id) as Clip;
      const trackId = acc.tracks.find((t) => t.kind === "audio")!.id;
      const sound: Clip = {
        ...cloneClip(source),
        id: newIds[i],
        trackId,
        filter: null,
        effects: [],
        linkId: newIds[i],
      };
      const clips = acc.clips.map((c) =>
        c.id === id ? { ...c, detached: true, linkId: newIds[i] } : c,
      );
      return { ...acc, clips: [...clips, sound] };
    }, p),
});

/** Show or hide a track's picture in the preview. */
export const setTrackHidden = (trackId: Id, hidden: boolean): Command => ({
  type: "track.setHidden",
  label: hidden ? "Hide track" : "Show track",
  apply: (p) =>
    p.tracks.some((t) => t.id === trackId && t.hidden !== hidden)
      ? { ...p, tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, hidden } : t)) }
      : p,
});

/** Lock or unlock tracks. A locked track's clips cannot be changed (see `lock.ts`). */
export const setTracksLocked = (trackIds: readonly Id[], locked: boolean): Command => ({
  type: "track.setLocked",
  label: locked ? "Lock track" : "Unlock track",
  apply: (p) => {
    const change = (t: Project["tracks"][number]) => trackIds.includes(t.id) && t.locked !== locked;
    return p.tracks.some(change)
      ? { ...p, tracks: p.tracks.map((t) => (change(t) ? { ...t, locked } : t)) }
      : p;
  },
});

/** Add a marker at `frame`, or remove the one already there. */
export const toggleMarker = (frame: Frame, id: Id): Command => ({
  type: "marker.toggle",
  label: "Marker",
  apply: (p) => {
    const rest = p.markers.filter((m) => m.frame !== frame);
    return {
      ...p,
      markers: rest.length < p.markers.length ? rest : [...rest, { id, frame, label: "" }],
    };
  },
});

/** A frame can be frozen inside an imported video on the main track (not one whose sound is detached). */
export const canFreeze = (p: Project, clipId: Id, at: Frame): boolean => {
  const c = p.clips.find((x) => x.id === clipId);
  return (
    !!c &&
    !c.detached &&
    at > c.start &&
    at < c.start + c.duration &&
    p.tracks.some((t) => t.id === c.trackId && t.kind === "main") &&
    p.assets.some((a) => a.id === c.assetId && a.kind === "video" && a.source.type === "stored")
  );
};

/** Cut the clip at `at` and put a still picture there for `length` frames; what follows moves right. */
export const insertFreeze = (
  clipId: Id,
  at: Frame,
  assetId: Id,
  [stillId, restId]: readonly [Id, Id],
  length: Frame,
): Command => ({
  type: "clip.freeze",
  label: "Freeze frame",
  apply: (p) => {
    if (!canFreeze(p, clipId, at) || !p.assets.some((a) => a.id === assetId)) return p;
    const cut = splitClip(clipId, at, restId).apply(p);
    const source = cut.clips.find((c) => c.id === restId);
    if (!source) return p;
    const still: Clip = {
      ...cloneClip(source),
      id: stillId,
      assetId,
      start: at,
      duration: length,
      sourceIn: 0,
      speed: 1,
      linkId: undefined,
    };
    const clips = cut.clips.map((c) =>
      c.trackId === still.trackId && c.start >= at ? { ...c, start: c.start + length } : c,
    );
    return { ...cut, clips: [...clips, still] };
  },
});

/**
 * Put other media into a clip, keeping its place and look. A shorter file shortens the clip (closing the gap on the
 * main track with `ripple`). Linked clips are refused: their partner would no longer match.
 */
export const replaceClipAsset = (clipId: Id, assetId: Id, ripple: boolean): Command => ({
  type: "clip.replace",
  label: "Replace clip",
  apply: (p) => {
    const clip = p.clips.find((c) => c.id === clipId);
    const asset = p.assets.find((a) => a.id === assetId);
    const track = clip && p.tracks.find((t) => t.id === clip.trackId);
    if (!clip || !asset || !track || clip.linkId) return p;
    if ((track.kind === "audio") !== (asset.kind === "audio")) return p;
    const duration =
      asset.kind === "image"
        ? clip.duration
        : Math.min(clip.duration, Math.floor(asset.durationFrames / clip.speed));
    if (duration <= 0) return p;
    const lost = clip.duration - duration;
    const clips = p.clips.map((c) => {
      if (c.id === clipId) return { ...c, assetId, duration, sourceIn: 0, detached: undefined };
      const follows = ripple && track.kind === "main" && c.trackId === track.id;
      return lost && follows && c.start > clip.start ? { ...c, start: c.start - lost } : c;
    });
    return { ...p, clips };
  },
});

/** Add an empty overlay track (on top) or audio track (at the bottom). */
export const addTrack = (kind: "overlay" | "audio", id: Id): Command => ({
  type: "track.add",
  label: "Add track",
  apply: (p) => {
    const count = p.tracks.filter((t) => t.kind === kind).length;
    const name = `${kind === "audio" ? "Audio" : "Overlay"} ${count + 1}`;
    const track = { id, kind, name, muted: false, locked: false, hidden: false };
    return { ...p, tracks: kind === "audio" ? [...p.tracks, track] : [track, ...p.tracks] };
  },
});

/** Delete an overlay or audio track with its clips. The main track and locked tracks stay. */
export const removeTrack = (trackId: Id): Command => ({
  type: "track.remove",
  label: "Delete track",
  apply: (p) => {
    const track = p.tracks.find((t) => t.id === trackId);
    if (!track || track.kind === "main" || track.locked) return p;
    const gone = new Set(p.clips.filter((c) => c.trackId === trackId).map((c) => c.linkId));
    gone.delete(undefined);
    const clips = p.clips
      .filter((c) => c.trackId !== trackId)
      // unlink the partners, so Linkage does not delete them too
      .map((c) => (gone.has(c.linkId) ? { ...c, linkId: undefined } : c));
    return { ...p, tracks: p.tracks.filter((t) => t.id !== trackId), clips };
  },
});

/** Swap a track with its neighbour of the same kind (-1 is up). */
export const moveTrack = (trackId: Id, by: -1 | 1): Command => ({
  type: "track.move",
  label: "Move track",
  apply: (p) => {
    const i = p.tracks.findIndex((t) => t.id === trackId);
    const a = p.tracks[i];
    const b = p.tracks[i + by];
    if (!a || !b || a.kind !== b.kind) return p;
    const tracks = [...p.tracks];
    tracks[i] = b;
    tracks[i + by] = a;
    return { ...p, tracks };
  },
});

export const toggleSolo = (trackId: Id): Command => ({
  type: "track.solo",
  label: "Solo",
  apply: (p) => ({
    ...p,
    tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, solo: !t.solo } : t)),
  }),
});

/** Show an earlier or later part of the file in the same place on the timeline (`by` is in source frames). */
export const slipClip = (clipId: Id, by: Frame): Command => ({
  type: "clip.slip",
  label: "Slip",
  apply: (p) => {
    const clip = p.clips.find((c) => c.id === clipId);
    const asset = clip && p.assets.find((a) => a.id === clip.assetId);
    if (!clip || !asset || asset.kind === "image") return p;
    const last = Math.max(0, asset.durationFrames - Math.ceil(clip.duration * clip.speed));
    const sourceIn = Math.min(last, Math.max(0, clip.sourceIn + by));
    if (sourceIn === clip.sourceIn) return p;
    return { ...p, clips: p.clips.map((c) => (c.id === clipId ? { ...c, sourceIn } : c)) };
  },
});

/**
 * Move a clip between its two touching neighbours: the one before grows or shrinks and the one after does the
 * opposite, so nothing else on the timeline moves. Refused when there is no neighbour or no spare footage.
 */
export const slideClip = (clipId: Id, by: Frame): Command => ({
  type: "clip.slide",
  label: "Slide",
  apply: (p) => {
    const clip = p.clips.find((c) => c.id === clipId);
    if (!clip) return p;
    const track = p.clips.filter((c) => c.trackId === clip.trackId);
    const before = track.find((c) => c.start + c.duration === clip.start);
    const after = track.find((c) => c.start === clip.start + clip.duration);
    if (!before || !after) return p;
    const asset = (id: Id) => p.assets.find((a) => a.id === id);
    const first = { ...before, duration: before.duration + by };
    const moved = { ...clip, start: clip.start + by };
    const last = {
      ...after,
      start: after.start + by,
      duration: after.duration - by,
      sourceIn: after.sourceIn + Math.round(by * after.speed),
    };
    const fits = (c: typeof clip) => {
      const a = asset(c.assetId);
      if (c.duration <= 0 || c.sourceIn < 0) return false;
      return (
        !a ||
        a.kind === "image" ||
        c.sourceIn + Math.round(c.duration * c.speed) <= a.durationFrames
      );
    };
    if (!fits(first) || !fits(last)) return p;
    const next = new Map([first, moved, last].map((c) => [c.id, c]));
    return { ...p, clips: p.clips.map((c) => next.get(c.id) ?? c) };
  },
});

/** Move (x, y: percent of the frame) or turn (degrees) a clip's picture. */
export const setClipPlace = (clipId: Id, key: "x" | "y" | "rotation", value: number): Command =>
  clipCmd(
    `clip.${key}`,
    key === "rotation" ? "Rotate" : "Move picture",
    clipId,
    (c) => {
      const limit = key === "rotation" ? 180 : 100;
      const v = clamp(Math.round(value), -limit, limit);
      return v === c.transform[key] ? c : { ...c, transform: { ...c.transform, [key]: v } };
    },
    true,
  );

const sortedKeys = (keys: Keyframe[]) => [...keys].sort((a, b) => a.at - b.at);

/** Add a keyframe at `frame` holding what is shown there, or remove the one already on it. */
export const toggleKeyframe = (clipId: Id, frame: Frame): Command =>
  clipCmd("clip.keyframe", "Keyframe", clipId, (c) => {
    const on = keyAt(c, frame);
    if (!on) {
      const added = { at: keyPosition(c, frame), ...valuesAt(c, frame) };
      return { ...c, keyframes: sortedKeys([...(c.keyframes ?? []), added]) };
    }
    const rest = c.keyframes!.filter((k) => k !== on);
    if (rest.length) return { ...c, keyframes: rest };
    // the last one: keep what it showed as the clip's own values
    const { opacity, zoom, x, y, rotation } = on;
    return { ...c, keyframes: undefined, opacity, transform: { zoom, x, y, rotation } };
  });

/** Change a value on an animated clip: updates the keyframe on `frame`, or makes one there. */
export const setKeyValue = (
  clipId: Id,
  frame: Frame,
  key: keyof KeyValues,
  value: number,
): Command =>
  clipCmd(
    `clip.key.${key}`,
    "Animate",
    clipId,
    (c) => {
      const limit = key === "rotation" ? 180 : 100;
      const low = key === "zoom" || key === "opacity" ? 0 : -limit;
      const v = clamp(Math.round(value), low, limit);
      const on = keyAt(c, frame);
      const next = { ...(on ?? { at: keyPosition(c, frame), ...valuesAt(c, frame) }), [key]: v };
      return {
        ...c,
        keyframes: sortedKeys([...(c.keyframes ?? []).filter((k) => k !== on), next]),
      };
    },
    true,
  );

/** Choose the curve leaving the keyframe at or before `frame` (the first one, if the frame is earlier). */
export const setKeyEase = (clipId: Id, frame: Frame, ease: Ease): Command =>
  clipCmd("clip.ease", "Easing", clipId, (c) => {
    const keys = c.keyframes;
    if (!keys?.length) return c;
    const pos = keyPosition(c, frame) + c.speed / 2;
    const from = [...keys].reverse().find((k) => k.at <= pos) ?? keys[0];
    if ((from.ease ?? "linear") === ease) return c;
    return { ...c, keyframes: keys.map((k) => (k === from ? { ...k, ease } : k)) };
  });

/** Mirror the picture left-right ("x") or top-bottom ("y"). */
export const toggleFlip = (clipId: Id, axis: "x" | "y"): Command =>
  clipCmd("clip.flip", "Flip", clipId, (c) =>
    axis === "x" ? { ...c, flipX: !c.flipX } : { ...c, flipY: !c.flipY },
  );

/** Trim one side of the picture (percent, at most 45 so something always remains). */
export const setClipCrop = (clipId: Id, side: keyof Crop, value: number): Command =>
  clipCmd(
    `clip.crop.${side}`,
    "Crop",
    clipId,
    (c) => {
      const crop = c.crop ?? NO_CROP;
      const v = clamp(Math.round(value), 0, 45);
      return v === crop[side] ? c : { ...c, crop: { ...crop, [side]: v } };
    },
    true,
  );

/** Brightness, contrast or saturation, -100 to 100. */
export const setClipAdjust = (clipId: Id, key: keyof Adjust, value: number): Command =>
  clipCmd(
    `clip.adjust.${key}`,
    "Adjust colour",
    clipId,
    (c) => {
      const now = c.adjust ?? NO_ADJUST;
      const v = clamp(Math.round(value), -100, 100);
      return v === now[key] ? c : { ...c, adjust: { ...now, [key]: v } };
    },
    true,
  );

export const resetClipAdjust = (clipId: Id): Command =>
  clipCmd("clip.adjust.reset", "Reset colour", clipId, (c) =>
    c.adjust ? { ...c, adjust: undefined } : c,
  );

/**
 * Play clips faster or slower (0.25 to 4). They show the same footage, so their length changes. On the main track with
 * the magnet (`ripple`) later clips move to suit; otherwise a clip that would run into the next one is refused.
 */
export const setClipSpeed = (clipIds: readonly Id[], speed: number, ripple: boolean): Command => ({
  type: "clip.speed",
  label: "Speed",
  apply: (p) => {
    const rate = clamp(speed, 0.25, 4);
    let clips = p.clips;
    for (const id of clipIds) {
      const clip = clips.find((c) => c.id === id);
      if (!clip || clip.speed === rate) continue;
      const duration = Math.max(1, Math.round((clip.duration * clip.speed) / rate));
      const grow = duration - clip.duration;
      const end = clip.start + clip.duration;
      const follows = ripple && p.tracks.some((t) => t.id === clip.trackId && t.kind === "main");
      const hits = clips.some(
        (c) =>
          c.id !== id &&
          c.trackId === clip.trackId &&
          c.start >= end &&
          c.start < clip.start + duration,
      );
      if (!follows && hits) return p;
      clips = clips.map((c) => {
        if (c.id === id) return { ...c, speed: rate, duration };
        return follows && c.trackId === clip.trackId && c.start >= end
          ? { ...c, start: c.start + grow }
          : c;
      });
    }
    return clips === p.clips ? p : { ...p, clips };
  },
});

/** Set or clear a clip's entrance or exit animation. */
export const setClipAnimation = (
  clipId: Id,
  side: "animIn" | "animOut",
  animation: Animation | undefined,
): Command => clipCmd("clip.animation", "Animation", clipId, (c) => ({ ...c, [side]: animation }));

/** Change the canvas shape or background. Positions are percentages, so clips keep their place. */
export const setCanvas = (patch: Partial<Project["settings"]>): Command => ({
  type: "project.canvas",
  label: "Canvas",
  apply: (p) =>
    Object.entries(patch).every(([k, v]) => p.settings[k as keyof Project["settings"]] === v)
      ? p
      : { ...p, settings: { ...p.settings, ...patch } },
});

/** Set or clear a clip's mask or green screen. */
export const setClipEffect = (clipId: Id, patch: Partial<Pick<Clip, "mask" | "chroma">>): Command =>
  clipCmd(
    `clip.${Object.keys(patch)[0]}`,
    "Mask and key",
    clipId,
    (c) => ({ ...c, ...patch }),
    true,
  );

/** Move, scale and turn together (one gesture, one undo step). Animated clips get a keyframe at `frame`. */
export const setClipPose = (clipId: Id, frame: Frame, pose: Pose): Command =>
  clipCmd(
    "clip.pose",
    "Move picture",
    clipId,
    (c) => {
      const next = {
        zoom: clamp(Math.round(pose.zoom), 1, 100),
        x: clamp(Math.round(pose.x), -100, 100),
        y: clamp(Math.round(pose.y), -100, 100),
        rotation: clamp(Math.round(pose.rotation), -180, 180),
      };
      const now = valuesAt(c, frame);
      if ((Object.keys(next) as (keyof Pose)[]).every((k) => now[k] === next[k])) return c;
      if (!c.keyframes?.length) return { ...c, transform: { ...c.transform, ...next } };
      const on = keyAt(c, frame);
      const key = { ...(on ?? { at: keyPosition(c, frame), ...now }), ...next };
      return { ...c, keyframes: sortedKeys([...c.keyframes.filter((k) => k !== on), key]) };
    },
    true,
  );

/** Add an effect to a clip (once per type), switching the Effects section on. */
export const addClipEffect = (clipId: Id, effectId: Id, type: string, name: string): Command =>
  clipCmd("clip.addEffect", "Add effect", clipId, (c) =>
    c.effects.some((e) => e.type === type)
      ? c
      : {
          ...c,
          effects: [...c.effects, { id: effectId, type, name, strength: 50 }],
          sections: { ...c.sections, effects: true },
        },
  );

export const setEffectStrength = (clipId: Id, effectId: Id, value: number): Command =>
  clipCmd(
    `clip.effect.${effectId}`,
    "Effect strength",
    clipId,
    (c) => {
      const strength = clamp(Math.round(value), 0, 100);
      return {
        ...c,
        effects: c.effects.map((e) => (e.id === effectId ? { ...e, strength } : e)),
      };
    },
    true,
  );

/** Main-track clips that touch: each pair can have a transition. */
export const touchingPairs = (p: Project): [Clip, Clip][] => {
  const main = p.tracks.find((t) => t.kind === "main")?.id;
  const clips = p.clips.filter((c) => c.trackId === main).sort((a, b) => a.start - b.start);
  return clips
    .slice(1)
    .map((b, i): [Clip, Clip] => [clips[i], b])
    .filter(([a, b]) => a.start + a.duration === b.start);
};

/** Set the transition after `clipId`, or after every clip with `all`. `frames` is the whole length. */
export const setTransition = (
  clipId: Id,
  name: Transition["name"] | undefined,
  frames: Frame,
  all = false,
): Command => ({
  type: "clip.transition",
  label: "Transition",
  apply: (p) => {
    const half = name && { name, frames: Math.max(1, Math.round(frames / 2)) };
    const pairs = touchingPairs(p).filter(([a]) => all || a.id === clipId);
    if (pairs.length === 0) return p;
    const out = new Set(pairs.map(([a]) => a.id));
    const into = new Set(pairs.map(([, b]) => b.id));
    return {
      ...p,
      clips: p.clips.map((c) => {
        if (!out.has(c.id) && !into.has(c.id)) return c;
        return {
          ...c,
          ...(out.has(c.id) ? { transOut: half } : {}),
          // a dissolve happens entirely on the incoming clip, over its whole length
          ...(into.has(c.id) ? { transIn: name === "dissolve" ? { name, frames } : half } : {}),
        };
      }),
    };
  },
});

/** Choose a filter preset (or none) for a clip, or for every clip with `all`. */
export const setFilterName = (clipId: Id, name: string | undefined, all = false): Command => ({
  type: "clip.filterName",
  label: "Filter",
  apply: (p) => ({
    ...p,
    clips: p.clips.map((c) => {
      if (!all && c.id !== clipId) return c;
      const filter = name ? { name, strength: c.filter?.strength ?? 80 } : null;
      return { ...c, filter, sections: { ...c.sections, filters: true } };
    }),
  }),
});

/** Put a new adjustment layer, on its own track above everything, from `at` for `length` frames. */
export const addAdjustmentLayer = (
  at: Frame,
  length: Frame,
  [clipId, trackId]: readonly [Id, Id],
): Command => ({
  type: "clip.adjustmentLayer",
  label: "Adjustment layer",
  apply: (p) => {
    if (p.clips.some((c) => c.id === clipId)) return p;
    const asset = {
      id: ADJUSTMENT_ID,
      kind: "image" as const,
      name: "Adjustment layer",
      durationFrames: length,
      source: { type: "generated" as const, scene: "", thumb: "" },
    };
    const track = {
      id: trackId,
      kind: "overlay" as const,
      name: "Adjustment",
      muted: false,
      locked: false,
      hidden: false,
    };
    const clip: Clip = {
      id: clipId,
      trackId,
      assetId: ADJUSTMENT_ID,
      start: at,
      duration: length,
      sourceIn: 0,
      speed: 1,
      transform: { ...DEFAULT_TRANSFORM },
      opacity: 100,
      blend: "normal",
      filter: null,
      effects: [],
      sections: { ...DEFAULT_SECTIONS, effects: true, filters: true },
    };
    return {
      ...p,
      assets: p.assets.some((a) => a.id === ADJUSTMENT_ID) ? p.assets : [...p.assets, asset],
      tracks: [track, ...p.tracks],
      clips: [...p.clips, clip],
    };
  },
});

/** Switch an effect off or on, or move it one place up (-1) or down (1) in the drawing order. */
export const arrangeEffect = (clipId: Id, effectId: Id, action: "toggle" | -1 | 1): Command =>
  clipCmd("clip.arrangeEffect", "Arrange effect", clipId, (c) => {
    const i = c.effects.findIndex((e) => e.id === effectId);
    if (i < 0) return c;
    const effects = [...c.effects];
    if (action === "toggle") effects[i] = { ...effects[i], off: !effects[i].off };
    else {
      const j = i + action;
      if (j < 0 || j >= effects.length) return c;
      [effects[i], effects[j]] = [effects[j], effects[i]];
    }
    return { ...c, effects };
  });
