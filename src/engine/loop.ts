import { createStore } from "../store/createStore";

export interface LoopRange {
  loop: boolean;
  /** In and out points in frames; null means the start / end of the timeline. */
  in: number | null;
  out: number | null;
}

export const loopStore = createStore<LoopRange>({ loop: false, in: null, out: null });
export const setLoop = (patch: Partial<LoopRange>) =>
  loopStore.setState((s) => ({ ...s, ...patch }));

/** Where playback should jump back to now that it reaches `frame`, or null to carry on. */
export function loopTarget(frame: number, total: number, r: LoopRange): number | null {
  if (!r.loop) return null;
  const end = Math.min(r.out ?? total, total);
  const start = r.in !== null && r.in < end ? r.in : 0;
  return end > start && frame >= end ? start : null;
}
