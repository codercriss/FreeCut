import type { Clip, Crop } from "./types";

export const NO_CROP: Crop = { left: 0, top: 0, right: 0, bottom: 0 };

/**
 * The preview's clip-path for a crop. The picture is fitted inside the frame, so the percentages are taken from the
 * picture, not from the black bars around it.
 */
export function cropPath(crop: Crop, pictureRatio: number, frameRatio: number): string {
  if (Object.values(crop).every((v) => v === 0)) return "none";
  const w = Math.min(1, pictureRatio / frameRatio);
  const h = Math.min(1, frameRatio / pictureRatio);
  const side = (v: number, size: number) => `${+((1 - size) * 50 + v * size).toFixed(2)}%`;
  return `inset(${side(crop.top, h)} ${side(crop.right, w)} ${side(crop.bottom, h)} ${side(crop.left, w)})`;
}

/**
 * How a clip's picture is drawn, shared by preview and export so they match. Zoom 50 (the default) is actual fit, 100
 * is twice that. A switched-off section is bypassed.
 */
export const clipLook = (clip: Clip | undefined) => ({
  scale: clip?.sections.transform ? Math.max(0.02, clip.transform.zoom / 50) : 1,
  x: clip?.sections.transform ? clip.transform.x : 0,
  y: clip?.sections.transform ? clip.transform.y : 0,
  rotation: clip?.sections.transform ? clip.transform.rotation : 0,
  flipX: !!(clip?.sections.transform && clip.flipX),
  flipY: !!(clip?.sections.transform && clip.flipY),
  crop: (clip?.sections.transform && clip.crop) || NO_CROP,
  opacity: clip?.sections.blend ? clip.opacity / 100 : 1,
});
