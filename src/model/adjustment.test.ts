import { describe, expect, it } from "vitest";
import { addAdjustmentLayer, addClipEffect } from "../store/commands";
import { withAdjustments } from "./adjustment";
import { effectAmounts } from "./effects";
import { visualLayers } from "./selectors";
import type { Project } from "./types";

const project = {
  assets: [{ id: "v", kind: "video" }],
  tracks: [{ id: "m", kind: "main" }],
  clips: [
    { id: "a", trackId: "m", assetId: "v", start: 0, duration: 90, effects: [], sections: {} },
  ],
} as unknown as Project;

describe("adjustment layers", () => {
  const layered = addClipEffect("layer", "fx", "blur", "Blur").apply(
    addAdjustmentLayer(30, 30, ["layer", "t"]).apply(project),
  );
  const blurAt = (f: number) => effectAmounts(withAdjustments(layered, layered.clips[0], f)).blur;
  it("affects what is beneath, only while it lasts", () => {
    expect([blurAt(29), blurAt(30), blurAt(59), blurAt(60)]).toEqual([0, 0.5, 0.5, 0]);
  });
  it("draws no picture itself", () => {
    expect(visualLayers(layered, 40).map((c) => c.id)).toEqual(["a"]);
  });
});
