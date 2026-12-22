import { describe, expect, it } from "vitest";
import { loopTarget } from "./loop";

describe("loopTarget", () => {
  it("jumps back at the out point, or at the end without one", () => {
    expect(loopTarget(50, 100, { loop: true, in: 10, out: 50 })).toBe(10);
    expect(loopTarget(100, 100, { loop: true, in: null, out: null })).toBe(0);
  });
  it("carries on before the end, or with loop off", () => {
    expect(loopTarget(49, 100, { loop: true, in: 10, out: 50 })).toBeNull();
    expect(loopTarget(100, 100, { loop: false, in: null, out: null })).toBeNull();
  });
});
