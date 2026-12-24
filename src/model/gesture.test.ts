import { describe, expect, it } from "vitest";
import { gesture } from "./gesture";

const pose = { zoom: 50, x: 0, y: 0, rotation: 0 };

describe("gesture", () => {
  it("drags with one finger", () => {
    expect(gesture([{ x: 0, y: 0 }], [{ x: 20, y: 10 }], 200, 100, pose)).toMatchObject({
      x: 10,
      y: 10,
    });
  });
  it("pinches and twists with two", () => {
    const start = [
      { x: -10, y: 0 },
      { x: 10, y: 0 },
    ];
    const now = [
      { x: 0, y: -20 },
      { x: 0, y: 20 },
    ];
    expect(gesture(start, now, 200, 100, pose)).toMatchObject({ zoom: 100, rotation: 90, x: 0 });
  });
});
