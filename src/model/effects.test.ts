import { describe, expect, it } from "vitest";
import { effectAmounts, hasEffects } from "./effects";
import type { Clip } from "./types";

const clip = (on: boolean) =>
  ({
    sections: { effects: on },
    effects: [{ type: "blur", strength: 80 }, { type: "rgb" }, { type: "unknown" }],
  }) as unknown as Clip;

describe("effects", () => {
  it("offers every effect the shader draws", () => {
    expect(Object.keys(effectAmounts(undefined))).toHaveLength(11);
  });
  it("reads strengths, and ignores a switched-off section", () => {
    expect(effectAmounts(clip(true))).toMatchObject({ blur: 0.8, rgb: 0.5, grain: 0 });
    expect(hasEffects(clip(false))).toBe(false);
  });
});
