import type { Project } from "./types";

/**
 * The main-track clip the preview is about to jump to, or has just jumped to: a touching clip that is not simply the
 * same footage carrying on. It gets a video of its own `lead` frames early and keeps it for `tail` frames.
 */
export function handoffAt(p: Project, frame: number, lead: number, tail: number) {
  const main = p.tracks.find((t) => t.kind === "main")?.id;
  for (const to of p.clips) {
    if (to.trackId !== main || frame < to.start - lead || frame >= to.start + tail) continue;
    const from = p.clips.find((c) => c.trackId === main && c.start + c.duration === to.start);
    if (!from || p.assets.find((a) => a.id === to.assetId)?.kind !== "video") continue;
    const carriesOn =
      from.assetId === to.assetId &&
      from.speed === to.speed &&
      Math.abs(from.sourceIn + from.duration * from.speed - to.sourceIn) < 1;
    if (!carriesOn && to.transIn?.name !== "dissolve") return to;
  }
  return null;
}
