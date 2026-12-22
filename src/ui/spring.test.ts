import { describe, expect, it } from "vitest";
import { springCurve } from "./spring";

describe("springCurve", () => {
  it("starts at 0, overshoots slightly and ends at exactly 1", () => {
    const c = springCurve();
    expect(c[0]).toBeCloseTo(0);
    expect(Math.max(...c)).toBeGreaterThan(1);
    expect(Math.max(...c)).toBeLessThan(1.1);
    expect(c.at(-1)).toBe(1);
  });
});
