import { describe, expect, it } from "vitest";
import { maskBox, maskPath } from "./mask";

describe("masks", () => {
  it("fits a circle in the picture", () => {
    expect(maskBox({ shape: "circle", size: 50 }, 200, 100)).toEqual({ x: 25, y: 25, round: 25 });
  });
  it("allows for the bars around a narrower picture", () => {
    expect(maskPath(undefined, 1, 2)).toBe("none");
    expect(maskPath({ shape: "circle", size: 100 }, 1, 2)).toBe(
      "inset(0% 25% 0% 25% round 25% / 50%)",
    );
  });
});
