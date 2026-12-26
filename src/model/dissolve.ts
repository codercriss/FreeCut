import type { Project } from "./types";

/**
 * The cross-dissolve at `frame`: `from` is drawn under `to` while `to` fades in. With `lead`, it is also reported that
 * many frames early (`active` false), so the preview can get its video ready.
 */
export function dissolveAt(p: Project, frame: number, lead = 0) {
  const main = p.tracks.find((t) => t.kind === "main")?.id;
  for (const to of p.clips) {
    if (to.trackId !== main || to.transIn?.name !== "dissolve") continue;
    if (frame < to.start - lead || frame >= to.start + to.transIn.frames) continue;
    const from = p.clips.find((c) => c.trackId === main && c.start + c.duration === to.start);
    if (from) return { from, to, active: frame >= to.start };
  }
  return null;
}
