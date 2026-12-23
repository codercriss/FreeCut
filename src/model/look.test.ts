import { describe, expect, it } from "vitest";
import { clipLook } from "./look";
import type { Clip } from "./types";

const clip = (on: boolean) =>
  ({
    transform: { zoom: 100, x: 25, y: -10, rotation: 90 },
    opacity: 40,
    sections: { transform: on, blend: on },
  }) as unknown as Clip;

describe("clipLook", () => {
  it("applies zoom and opacity, and bypasses switched-off sections", () => {
    expect(clipLook(clip(true))).toEqual({ scale: 2, x: 25, y: -10, rotation: 90, opacity: 0.4 });
    expect(clipLook(clip(false))).toEqual({ scale: 1, x: 0, y: 0, rotation: 0, opacity: 1 });
  });
});
