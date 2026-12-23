import { clipLook } from "./look";
import type { Clip, Ease, KeyValues } from "./types";

/** Progress (0 to 1) reshaped; "spring" passes the target a little and settles back. */
export const EASES: Record<Ease, (t: number) => number> = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  smooth: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  spring: (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
};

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
  const linear = b.at === a.at ? 0 : Math.min(1, Math.max(0, (pos - a.at) / (b.at - a.at)));
  const t = EASES[a.ease ?? "linear"](linear);
  const mix = (k: keyof KeyValues) => a[k] + (b[k] - a[k]) * t;
  return {
    zoom: Math.max(0, mix("zoom")),
    x: mix("x"),
    y: mix("y"),
    rotation: mix("rotation"),
    opacity: Math.min(100, Math.max(0, mix("opacity"))),
  };
}

/** The picture at a frame, for preview and export. */
export function lookAt(c: Clip | undefined, frame: number) {
  if (!c?.keyframes?.length) return clipLook(c);
  const { opacity, ...transform } = valuesAt(c, frame);
  return clipLook({ ...c, transform, opacity });
}
