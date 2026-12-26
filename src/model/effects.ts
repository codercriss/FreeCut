import { filterOf } from "./filters";
import type { Clip } from "./types";

/** Effects the shader can draw, in the order it applies them. */
export const EFFECTS = [
  { type: "pixelate", name: "Pixelate" },
  { type: "blur", name: "Blur" },
  { type: "rgb", name: "RGB split" },
  { type: "grain", name: "Film grain" },
  { type: "vignette", name: "Vignette" },
  { type: "glitch", name: "Glitch" },
  { type: "vhs", name: "VHS" },
  { type: "glow", name: "Glow" },
  { type: "shake", name: "Shake" },
  { type: "flash", name: "Flash" },
  { type: "mirror", name: "Mirror" },
  { type: "motionblur", name: "Motion blur" },
] as const;

export type EffectType = (typeof EFFECTS)[number]["type"];

/** How strongly (0-1) each effect acts on a clip; zero when absent or the Effects section is off. */
export function effectAmounts(clip: Clip | undefined): Record<EffectType, number> {
  const amounts = Object.fromEntries(EFFECTS.map((e) => [e.type, 0])) as Record<EffectType, number>;
  if (clip?.sections.effects)
    for (const fx of clip.effects)
      if (fx.type in amounts) amounts[fx.type as EffectType] = (fx.strength ?? 50) / 100;
  return amounts;
}

export const hasEffects = (clip: Clip | undefined): boolean =>
  Object.values(effectAmounts(clip)).some((v) => v > 0) || filterOf(clip) !== null;
