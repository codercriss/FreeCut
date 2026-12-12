import { snapDelta, snapPoints, type SnapResult } from "../../model/snap";
import type { Frame, Id, Project } from "../../model/types";
import { createStore } from "../../store/createStore";
import { prefsStore } from "../../store/prefsStore";

/** How near (in screen pixels) an edge must be to a snap point to jump onto it. */
export const SNAP_PX = 9;

/** The frame the dragged edge is snapped to right now (a thin line is drawn there), or null. */
export const snapStore = createStore<{ frame: Frame | null }>({ frame: null });

export type Snapper = (edges: readonly number[]) => SnapResult;

const NONE: SnapResult = { delta: 0, point: null };

/**
 * Build the snapping function for one drag. Off when the "Auto snapping" toggle is off. `playheadOnly` is for edits
 * that ripple the main track (everything after moves, so other clips' edges are not worth snapping to).
 */
export function makeSnapper(
  project: Project,
  exclude: ReadonlySet<Id>,
  playhead: Frame,
  pxPerFrame: number | undefined,
  playheadOnly = false,
): Snapper {
  if (!prefsStore.getState().snap || !pxPerFrame) return () => NONE;
  const points = playheadOnly ? [Math.round(playhead)] : snapPoints(project, exclude, playhead);
  const threshold = SNAP_PX / pxPerFrame;
  return (edges) => snapDelta(edges, points, threshold);
}

/** Show (or clear, with null) the snap line; a finger gets a tiny tick each time it catches a NEW point. */
export function showSnap(point: Frame | null, touch: boolean): void {
  const before = snapStore.getState().frame;
  if (point === before) return;
  snapStore.setState({ frame: point });
  if (point !== null && touch) {
    try {
      navigator.vibrate?.(4);
    } catch {
      /* no haptics here */
    }
  }
}
