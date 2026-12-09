import type { Frame, Id } from "../../model/types";
import { createStore } from "../../store/createStore";

/**
 * The clip being moved right now, so it can be drawn following the finger without touching the project (the project
 * changes once, on release: one undo step). `id: null` = nothing is being moved.
 */
export interface MovePreview {
  id: Id | null;
  /** Where to draw the clip's start while dragging. */
  start: Frame;
  /** Reorder only: the frame of the gap it would be dropped into (for a marker line), else null. */
  indicator: Frame | null;
  /** The track the marker line belongs on. */
  trackId: Id | null;
}

export const MOVE_IDLE: MovePreview = { id: null, start: 0, indicator: null, trackId: null };
export const movePreviewStore = createStore<MovePreview>(MOVE_IDLE);
