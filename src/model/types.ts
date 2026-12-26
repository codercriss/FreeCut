/**
 * Project model v1 — the single source of truth for everything the editor shows.
 *
 * Rules:
 *  - Plain JSON only (no classes, Maps, Dates, undefined) so it can be stored, diffed and migrated.
 *  - All time values are INTEGER FRAMES at `settings.fps`. Never floating seconds.
 *  - Objects are treated as immutable; commands return new objects (structural sharing).
 *  - Any change to this shape needs a `schemaVersion` bump + migration (see migrations.ts).
 */

/** Integer frame count at the project's fps. */
export type Frame = number;
export type Id = string;

export const SCHEMA_VERSION = 2 as const;

export interface ProjectSettings {
  fps: number;
  width: number;
  height: number;
  /** Display label for the canvas ratio, e.g. "16:9". */
  ratio: string;
  /** Colour behind the pictures (CSS hex); black when absent. */
  background?: string;
}

export type AssetKind = "video" | "audio" | "image";

/** Where an asset's pixels/samples come from. */
export type AssetSource =
  /** Built-in generated SVG artwork used by the demo project. */
  | { type: "generated"; scene: string; thumb: string }
  /** Reserved: an imported file in the Origin Private File System (later optimisation; see R-002). */
  | { type: "opfs"; path: string }
  /** An imported file kept in the app's media store (IndexedDB blobs). `mediaId` is the key; the poster is `${mediaId}:poster`. */
  | { type: "stored"; mediaId: string };

export interface Asset {
  id: Id;
  kind: AssetKind;
  name: string;
  durationFrames: Frame;
  width?: number;
  height?: number;
  source: AssetSource;
  /** MIME type of the stored file (imported assets). */
  mime?: string;
  /** Size of the stored file in bytes (imported assets). */
  bytes?: number;
  /** Waveform summary, 0–100 per bucket (imported audio). */
  peaks?: number[];
}

/**
 * `main`    – the primary video track (magnet/ripple behaviour arrives in Phase 2)
 * `overlay` – picture-in-picture / stickers etc.
 * `audio`   – audio-only clips
 * Track ORDER in `Project.tracks` is visual order, top to bottom.
 */
export type TrackKind = "main" | "overlay" | "audio";

export interface Track {
  id: Id;
  kind: TrackKind;
  name: string;
  muted: boolean;
  locked: boolean;
  hidden: boolean;
  /** While any track is soloed, only soloed tracks are heard. */
  solo?: boolean;
}

export type BlendMode = "normal" | "multiply" | "screen" | "overlay" | "darken" | "lighten";

export interface ClipFilter {
  name: string;
  /** 0–100 */
  strength: number;
}

export interface ClipEffect {
  id: Id;
  type: string;
  name: string;
  /** 0-100; 50 when absent. */
  strength?: number;
  /** Switched off without being removed. */
  off?: boolean;
}

/** Which Properties sections are switched on for this clip (the little checkboxes). */
export interface ClipSections {
  filters: boolean;
  effects: boolean;
  transform: boolean;
  blend: boolean;
}

export type ClipSection = keyof ClipSections;

export interface KeyValues {
  zoom: number;
  x: number;
  y: number;
  rotation: number;
  opacity: number;
}

export type Ease = "linear" | "in" | "out" | "smooth" | "spring";

export interface Keyframe extends KeyValues {
  /** Position in SOURCE frames, so split and head-trim keep the animation on the same picture. */
  at: number;
  /** How values travel from this keyframe to the next. */
  ease?: Ease;
}

export interface Crop {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Adjust {
  brightness: number;
  contrast: number;
  saturation: number;
}

export interface Animation {
  name: "fade" | "slide" | "zoom" | "spin";
  /** Length in timeline frames. */
  frames: number;
}

export interface Transition {
  name: "fade" | "slide" | "zoom" | "spin" | "wipe" | "dissolve";
  /** Length of this half in timeline frames. */
  frames: number;
}

export interface ClipTransform {
  /**
   * UI-semantic "Zoom" slider value 0–100 (50 = default). 50 is normal size (see model/look.ts).
   * Phase 3 replaces this with a real `scale` percentage via a v2 migration.
   */
  zoom: number;
  /** Offset from the centre, percent of the frame width / height (down is positive for y). */
  x: number;
  y: number;
  /** Degrees. */
  rotation: number;
}

export interface Clip {
  id: Id;
  trackId: Id;
  assetId: Id;
  /** This video clip's sound was moved to its own clip on an audio track, so it plays none itself. */
  detached?: boolean;
  /** The two halves of a transition: entering from the previous clip, leaving for the next. */
  transIn?: Transition;
  transOut?: Transition;
  /** Shape the picture is cut to; size is a percentage of the largest that fits. */
  mask?: { shape: "circle" | "rounded" | "cinema"; size: number };
  /** Colour made see-through (green screen); strength 1-100. */
  chroma?: { color: string; strength: number };
  /** Preset entrance and exit of the picture. */
  animIn?: Animation;
  animOut?: Animation;
  /** Colour changes, each -100 to 100 (0 = unchanged). */
  adjust?: Adjust;
  flipX?: boolean;
  flipY?: boolean;
  /** Percent of the picture trimmed from each side. */
  crop?: Crop;
  /** Animation points for the picture, sorted by `at`. See model/keyframes.ts. */
  keyframes?: Keyframe[];
  /** Clips with the same `linkId` are a pair: with Linkage on they move, trim, split and delete together. */
  linkId?: string;
  /** Timeline position of the clip's first frame. */
  start: Frame;
  /** Length on the timeline, in frames. */
  duration: Frame;
  /** First source frame used (offset into the asset, in source frames). */
  sourceIn: Frame;
  /** Playback speed multiplier; 1 = normal. Timeline length = source length / speed. */
  speed: number;
  transform: ClipTransform;
  /** 0–100 */
  opacity: number;
  blend: BlendMode;
  filter: ClipFilter | null;
  effects: ClipEffect[];
  sections: ClipSections;
}

export interface Marker {
  id: Id;
  frame: Frame;
  label: string;
}

export interface Project {
  schemaVersion: typeof SCHEMA_VERSION;
  id: Id;
  name: string;
  /** Epoch milliseconds. */
  createdAt: number;
  updatedAt: number;
  settings: ProjectSettings;
  assets: Asset[];
  tracks: Track[];
  clips: Clip[];
  markers: Marker[];
}
