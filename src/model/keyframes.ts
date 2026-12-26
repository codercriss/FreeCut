import { clipLook } from "./look";
import type { Animation, Clip, Ease, KeyValues, Transition } from "./types";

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

type Look = ReturnType<typeof clipLook>;

/** Apply one preset at visibility `v` (0 = fully gone, 1 = settled). `side` is -1 entering, 1 leaving. */
function animate(
  look: Look,
  anim: Animation | Transition | undefined,
  progress: number,
  side: -1 | 1,
): Look {
  if (!anim || progress >= 1) return look;
  const v = EASES.out(Math.max(0, progress));
  const faded = { ...look, opacity: look.opacity * v };
  if (anim.name === "fade") return faded;
  // a dissolve only fades the new picture in; the old one stays solid underneath
  if (anim.name === "dissolve") return side < 0 ? faded : look;
  // the new picture is uncovered from the left; the old one is covered the same way
  if (anim.name === "wipe") {
    const gone = (1 - v) * 100;
    const edge = side < 0 ? { right: gone } : { left: gone };
    return { ...look, crop: { ...look.crop, ...edge } };
  }
  if (anim.name === "slide") return { ...look, x: look.x + side * (1 - v) * 100 };
  if (anim.name === "zoom") return { ...faded, scale: look.scale * (0.5 + v / 2) };
  return { ...faded, scale: look.scale * v, rotation: look.rotation + side * (1 - v) * 180 };
}

function keyedLook(c: Clip | undefined, frame: number) {
  if (!c?.keyframes?.length) return clipLook(c);
  const { opacity, ...transform } = valuesAt(c, frame);
  return clipLook({ ...c, transform, opacity });
}

export function lookAt(c: Clip | undefined, frame: number): Look {
  let look = keyedLook(c, frame);
  if (!c) return look;
  const length = (x: { frames: number }) => Math.max(1, Math.min(x.frames, c.duration));
  if (c.animIn) look = animate(look, c.animIn, (frame - c.start) / length(c.animIn), -1);
  if (c.animOut)
    look = animate(look, c.animOut, (c.start + c.duration - 1 - frame) / length(c.animOut), 1);
  // a slide pushes: the old clip leaves to the left and the new one follows from the right
  const push = (t: Transition, p: number, side: -1 | 1) =>
    animate(look, t, p, t.name === "slide" ? (side === -1 ? 1 : -1) : side);
  if (c.transIn) look = push(c.transIn, (frame - c.start) / length(c.transIn), -1);
  if (c.transOut)
    look = push(c.transOut, (c.start + c.duration - 1 - frame) / length(c.transOut), 1);
  return look;
}
