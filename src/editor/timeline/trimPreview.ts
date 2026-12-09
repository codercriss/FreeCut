import { createStore } from "../../store/createStore";
import type { TrimEdge } from "../../model/trim";
import type { Id } from "../../model/types";

/**
 * The trim being dragged right now, so the clip can redraw itself live without touching the project (the project
 * changes once, when the finger lifts: one undo step). `id: null` = nothing is being dragged.
 */
export interface TrimPreview {
  id: Id | null;
  edge: TrimEdge;
  /** Frames the dragged edge has moved (already limited to what is allowed). */
  d: number;
  /** The clip is on the main track and the magnet is on (the front stays put; what follows moves). */
  rip: boolean;
  /** The clip is a still image (no source offset). */
  still: boolean;
}

export const IDLE: TrimPreview = { id: null, edge: "end", d: 0, rip: false, still: false };
export const trimPreviewStore = createStore<TrimPreview>(IDLE);
