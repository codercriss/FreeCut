import type { Project } from "./types";

/** Every clip still running at or after `from`, leaving out locked tracks (so the result can be edited). */
export const clipsFrom = (p: Project, from: number): string[] => {
  const locked = new Set(p.tracks.filter((t) => t.locked).map((t) => t.id));
  return p.clips
    .filter((c) => !locked.has(c.trackId) && c.start + c.duration > from)
    .map((c) => c.id);
};
