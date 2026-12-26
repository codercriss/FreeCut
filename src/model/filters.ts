import type { Clip } from "./types";

/** A look as four numbers the shader understands. `tint` multiplies red, green and blue. */
export interface Look {
  saturation: number;
  contrast: number;
  lift: number;
  tint: [number, number, number];
}

export const FILTERS: Record<string, Look> = {
  "Black & white": { saturation: 0, contrast: 1.12, lift: 0, tint: [1, 1, 1] },
  Sepia: { saturation: 0, contrast: 1, lift: 0.02, tint: [1.15, 1, 0.8] },
  Warm: { saturation: 1.1, contrast: 1.03, lift: 0, tint: [1.1, 1.01, 0.88] },
  Cool: { saturation: 1, contrast: 1.03, lift: 0, tint: [0.9, 1, 1.12] },
  Vivid: { saturation: 1.45, contrast: 1.12, lift: 0, tint: [1, 1, 1] },
  Faded: { saturation: 0.75, contrast: 0.8, lift: 0.07, tint: [1, 1, 1] },
  Cinematic: { saturation: 0.9, contrast: 1.2, lift: -0.01, tint: [1.07, 0.99, 0.94] },
};

/** The look to draw for a clip, or null (none, unknown, switched off or at zero strength). */
export function filterOf(clip: Clip | undefined): (Look & { strength: number }) | null {
  const f = clip?.sections.filters ? clip.filter : null;
  const look = f ? FILTERS[f.name] : undefined;
  return look && f!.strength > 0 ? { ...look, strength: f!.strength / 100 } : null;
}
