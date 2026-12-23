import { describe, expect, it } from "vitest";
import { clipLook, cropPath, NO_CROP, NO_ADJUST, cssFilter } from "./look";
import type { Clip } from "./types";

const clip = (on: boolean) =>
  ({
    transform: { zoom: 100, x: 25, y: -10, rotation: 90 },
    opacity: 40,
    blend: "screen",
    adjust: NO_ADJUST,
    sections: { transform: on, blend: on },
  }) as unknown as Clip;

describe("clipLook", () => {
  it("applies zoom and opacity, and bypasses switched-off sections", () => {
    expect(clipLook(clip(true))).toEqual({
      scale: 2,
      x: 25,
      y: -10,
      rotation: 90,
      flipX: false,
      flipY: false,
      crop: NO_CROP,
      blend: "screen",
      adjust: NO_ADJUST,
      opacity: 0.4,
    });
    expect(clipLook(clip(false))).toEqual({
      scale: 1,
      x: 0,
      y: 0,
      rotation: 0,
      flipX: false,
      flipY: false,
      crop: NO_CROP,
      blend: "normal",
      adjust: NO_ADJUST,
      opacity: 1,
    });
  });
});

describe("cropPath", () => {
  it("measures the crop on the picture, not on the black bars", () => {
    expect(cropPath(NO_CROP, 1, 2)).toBe("none");
    // a square picture in a 2:1 frame fills the middle half
    expect(cropPath({ ...NO_CROP, left: 10 }, 1, 2)).toBe("inset(0% 25% 0% 30%)");
  });
});

describe("cssFilter", () => {
  it("is left off until something changes", () => {
    expect(cssFilter(NO_ADJUST)).toBe("none");
    expect(cssFilter({ ...NO_ADJUST, saturation: -100 })).toBe(
      "brightness(1) contrast(1) saturate(0)",
    );
  });
});
