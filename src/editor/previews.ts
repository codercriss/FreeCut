import { createGrader } from "../export/grade";
import { effectAmounts, type EffectType } from "../model/effects";
import { FILTERS } from "../model/filters";
import { NO_ADJUST } from "../model/look";
import { STILL } from "../model/motion";

const SIZE = 128;

/** A small drawn scene with sky, sun, hills, stripes and a figure, so every effect has something to show. */
export function sampleCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const g = c.getContext("2d");
  if (!g) return c;
  const sky = g.createLinearGradient(0, 0, 0, SIZE);
  sky.addColorStop(0, "#2b5ea8");
  sky.addColorStop(1, "#f2a65a");
  g.fillStyle = sky;
  g.fillRect(0, 0, SIZE, SIZE);
  const dot = (colour: string, x: number, y: number, r: number) => {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  dot("#fff2b0", 96, 34, 16);
  dot("#2f6b4f", 20, 150, 62);
  dot("#1f4d3a", 112, 156, 56);
  g.fillStyle = "#c0392b";
  g.fillRect(48, 70, 28, 40);
  g.fillStyle = "#f4f4f4";
  for (let y = 76; y < 108; y += 10) g.fillRect(48, y, 28, 4);
  dot("#8d5a3b", 62, 58, 13);
  return c;
}

/** One picture per effect and filter, drawn with the same shader the video uses. Empty without WebGL. */
export function lookPreviews(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const sample = sampleCanvas();
    const grade = createGrader();
    const still = effectAmounts(undefined);
    for (const type of Object.keys(still) as EffectType[]) {
      const move = type === "motionblur" ? { ...STILL, x: 0.16 } : STILL;
      // a moment at which the flash is lit and the glitch is torn
      const amounts = { ...still, [type]: type === "flash" ? 0.6 : 0.85 };
      const made = grade(sample, SIZE, SIZE, NO_ADJUST, undefined, amounts, 0.125, null, move);
      out[type] = made.toDataURL();
    }
    for (const [name, look] of Object.entries(FILTERS)) {
      const full = { ...look, strength: 1 };
      out[name] = grade(sample, SIZE, SIZE, NO_ADJUST, undefined, still, 0, full).toDataURL();
    }
    out.none = sample.toDataURL();
  } catch {
    // no canvas or WebGL: the tiles show names only
  }
  return out;
}
