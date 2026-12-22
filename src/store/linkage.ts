import type { Clip, Project } from "../model/types";
import type { Command } from "./projectStore";

const sameTiming = (a: Clip, b: Clip) =>
  a.start === b.start && a.duration === b.duration && a.sourceIn === b.sourceIn;

/**
 * Carry an edit over to linked partners: whatever happened to one clip's timing (or its removal) happens to the
 * other. Returns null if a partner would then overlap a clip or leave the timeline.
 */
export function followLinks(before: Project, after: Project): Project | null {
  const now = new Map(after.clips.map((c) => [c.id, c]));
  let clips = after.clips;
  const touched = new Set<string>();
  for (const was of before.clips) {
    const is = now.get(was.id);
    if (!was.linkId || (is && sameTiming(was, is))) continue;
    // a split shortens the first half; its partner is split separately, not trimmed
    if (after.clips.some((c) => c.linkId?.startsWith(`${was.linkId}/`))) continue;
    for (const mate of before.clips) {
      const current = now.get(mate.id);
      if (mate.id === was.id || mate.linkId !== was.linkId) continue;
      if (!current || !sameTiming(mate, current) || current.linkId !== mate.linkId) continue; // the edit already dealt with it
      if (!is) {
        clips = clips.filter((c) => c.id !== mate.id);
        continue;
      }
      const moved: Clip = {
        ...current,
        start: current.start + is.start - was.start,
        duration: current.duration + is.duration - was.duration,
        sourceIn: current.sourceIn + is.sourceIn - was.sourceIn,
      };
      if (moved.start < 0 || moved.duration <= 0 || moved.sourceIn < 0) return null;
      clips = clips.map((c) => (c.id === mate.id ? moved : c));
      touched.add(mate.id);
    }
  }
  const clash = clips.some(
    (a) =>
      touched.has(a.id) &&
      clips.some(
        (b) =>
          b.id !== a.id &&
          b.trackId === a.trackId &&
          b.start < a.start + a.duration &&
          a.start < b.start + b.duration,
      ),
  );
  if (clash) return null;
  return clips === after.clips ? after : { ...after, clips };
}

/** The same command, with linked partners following. An edit a partner cannot follow is refused as a whole. */
export const linked = (cmd: Command): Command => ({
  ...cmd,
  apply: (p) => {
    const after = cmd.apply(p);
    return after === p ? p : (followLinks(p, after) ?? p);
  },
});

/** The ids plus the ids of everything linked to them. */
export const withPartners = (p: Project, ids: readonly string[]): string[] => {
  const links = new Set(p.clips.filter((c) => ids.includes(c.id)).map((c) => c.linkId));
  links.delete(undefined);
  const mates = p.clips.filter((c) => c.linkId && links.has(c.linkId)).map((c) => c.id);
  return [...new Set([...ids, ...mates])];
};
