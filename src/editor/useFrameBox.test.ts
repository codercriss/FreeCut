import { describe, expect, it } from "vitest";
import { frameWidth } from "./useFrameBox";

describe("frameWidth", () => {
  it("fits a full-width picture, and fills the height for a narrower one", () => {
    expect(frameWidth(375, 282, 16 / 9, 1)).toBe(375);
    expect(frameWidth(375, 282, 16 / 9, 0.5625)).toBeCloseTo(501.33);
  });
});
