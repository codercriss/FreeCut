import { effectAmounts } from "./effects";
import { lookAt } from "./keyframes";
import type { Clip } from "./types";

export interface Motion {
  /** Smear across the picture, as a fraction of its width and height. */
  x: number;
  y: number;
  /** Relative size change and turn (radians) during the exposure. */
  zoom: number;
  turn: number;
}

export const STILL: Motion = { x: 0, y: 0, zoom: 0, turn: 0 };

/**
 * How far a picture travels while one frame is "exposed" (keyframes, animations and transitions included). At full
 * strength the shutter stays open for two frames. `picture` and `frameRatio` are width / height.
 */
export function motionOf(
  c: Clip | undefined,
  frame: number,
  picture: number,
  frameRatio: number,
): Motion {
  const amount = effectAmounts(c).motionblur;
  if (!c || !amount) return STILL;
  const a = lookAt(c, frame - amount);
  const b = lookAt(c, frame + amount);
  const scale = Math.max(0.02, (a.scale + b.scale) / 2);
  const turn = ((a.rotation + b.rotation) / 2) * (Math.PI / 180);
  // the travel in units of the frame's height, turned back into the picture's own directions
  const dx = ((b.x - a.x) / 100) * frameRatio;
  const dy = (b.y - a.y) / 100;
  const w = Math.min(picture, frameRatio) * scale;
  const h = Math.min(1, frameRatio / picture) * scale;
  return {
    x: (dx * Math.cos(turn) + dy * Math.sin(turn)) / w,
    y: (dy * Math.cos(turn) - dx * Math.sin(turn)) / h,
    zoom: (b.scale - a.scale) / scale,
    turn: ((b.rotation - a.rotation) * Math.PI) / 180,
  };
}
