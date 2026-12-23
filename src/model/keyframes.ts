import { clipLook } from "./look";
import type { Clip, KeyValues } from "./types";

/** The source position shown at a timeline frame, held within the clip. */
export const keyPosition = (c: Clip, frame: number): number =>
  c.sourceIn + Math.min(c.duration - 1, Math.max(0, frame - c.start)) * c.speed;

/** The keyframe on this timeline frame (within half a frame), if any. */
export const keyAt = (c: Clip, frame: number) =>
  c.keyframes?.find((k) => Math.abs(k.at - keyPosition(c, frame)) <= c.speed / 2);

/** Zoom, position, rotation and opacity at a frame: straight lines between keyframes, held before and after. */
export function valuesAt(c: Clip, frame: number): KeyValues {
  const keys = c.keyframes;
  if (!keys?.length) return { ...c.transform, opacity: c.opacity };
  const pos = keyPosition(c, frame);
  const i = keys.findIndex((k) => k.at >= pos);
  const b = keys[i < 0 ? keys.length - 1 : i];
  const a = keys[i < 0 ? keys.length - 1 : Math.max(0, i - 1)];
  const t = b.at === a.at ? 0 : Math.min(1, Math.max(0, (pos - a.at) / (b.at - a.at)));
  const mix = (k: keyof KeyValues) => a[k] + (b[k] - a[k]) * t;
  return {
    zoom: mix("zoom"),
    x: mix("x"),
    y: mix("y"),
    rotation: mix("rotation"),
    opacity: mix("opacity"),
  };
}

/** The picture at a frame, for preview and export. */
export function lookAt(c: Clip | undefined, frame: number) {
  if (!c?.keyframes?.length) return clipLook(c);
  const { opacity, ...transform } = valuesAt(c, frame);
  return clipLook({ ...c, transform, opacity });
}
