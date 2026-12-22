import type { Project } from "../model/types";

/** Would this edit add, remove or change a clip on a track that stays locked? Commands keep untouched clips as-is. */
export function breaksLock(before: Project, after: Project): boolean {
  return before.tracks.some((track) => {
    if (!track.locked || !after.tracks.some((t) => t.id === track.id && t.locked)) return false;
    const was = before.clips.filter((c) => c.trackId === track.id);
    const is = after.clips.filter((c) => c.trackId === track.id);
    return was.length !== is.length || is.some((c) => !was.includes(c));
  });
}
