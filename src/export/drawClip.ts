import { effectAmounts, effectSteps } from "../model/effects";
import { filterOf } from "../model/filters";
import { NO_ADJUST } from "../model/look";
import type { Motion } from "../model/motion";
import type { Adjust, Clip } from "../model/types";
import type { createGrader } from "./grade";

/** Key, colour, filter and motion blur first, then each effect over the result, in the order listed. */
export function drawClip(
  grade: ReturnType<typeof createGrader>,
  source: CanvasImageSource,
  w: number,
  h: number,
  clip: Clip,
  adjust: Adjust,
  time: number,
  motion?: Motion,
): HTMLCanvasElement {
  const none = effectAmounts(undefined);
  const first = grade(source, w, h, adjust, clip.chroma, none, time, filterOf(clip), motion);
  return effectSteps(clip).reduce(
    (picture, amounts) => grade(picture, w, h, NO_ADJUST, undefined, amounts, time),
    first,
  );
}
