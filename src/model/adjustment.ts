import type { Clip, Frame, Project } from "./types";

/** An adjustment layer is a clip of this placeholder asset: it has no picture, only effects, filter and colour. */
export const ADJUSTMENT_ID = "adjustment-layer";

/**
 * `clip` as drawn at `frame`: the adjustment layers on tracks above it add their effects, filter (which replaces the
 * clip's) and colour. They are applied to each picture underneath, the same way in preview and export.
 */
export function withAdjustments(p: Project, clip: Clip, frame: Frame): Clip {
  const rank = (trackId: string) => p.tracks.findIndex((t) => t.id === trackId);
  const above = p.clips.filter(
    (a) =>
      a.assetId === ADJUSTMENT_ID &&
      frame >= a.start &&
      frame < a.start + a.duration &&
      rank(a.trackId) < rank(clip.trackId) &&
      !p.tracks[rank(a.trackId)]?.hidden,
  );
  // nearest first, so the top layer has the last word
  above.sort((a, b) => rank(b.trackId) - rank(a.trackId));
  return above.reduce((c, a) => {
    const added = a.sections.effects ? a.effects : [];
    const own = c.sections.effects ? c.effects : [];
    const colour = a.adjust;
    return {
      ...c,
      effects: [...own.filter((e) => !added.some((x) => x.type === e.type)), ...added],
      filter: a.sections.filters && a.filter ? a.filter : c.sections.filters ? c.filter : null,
      adjust: colour
        ? {
            brightness: (c.adjust?.brightness ?? 0) + colour.brightness,
            contrast: (c.adjust?.contrast ?? 0) + colour.contrast,
            saturation: (c.adjust?.saturation ?? 0) + colour.saturation,
          }
        : c.adjust,
      sections: { ...c.sections, effects: true, filters: true },
    };
  }, clip);
}
