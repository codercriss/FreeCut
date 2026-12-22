import type { Clip } from "./types";

/**
 * How a clip's picture is drawn, shared by preview and export so they match. Zoom 50 (the default) is actual fit, 100
 * is twice that. A switched-off section is bypassed.
 */
export const clipLook = (clip: Clip | undefined) => ({
  scale: clip?.sections.transform ? Math.max(0.02, clip.transform.zoom / 50) : 1,
  opacity: clip?.sections.blend ? clip.opacity / 100 : 1,
});
