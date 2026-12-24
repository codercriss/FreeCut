import { describe, expect, it } from "vitest";
import { setCanvas } from "../store/commands";
import { shapeOf } from "./canvas";
import type { Project } from "./types";

describe("canvas", () => {
  it("takes a picture's shape with a 1920 long edge", () => {
    expect(shapeOf(720, 720)).toMatchObject({ width: 1920, height: 1920 });
    expect(shapeOf(480, 854)).toMatchObject({ width: 1080, height: 1920 });
  });
  it("changes only when something differs", () => {
    const p = { settings: { width: 1920, height: 1080 } } as unknown as Project;
    expect(setCanvas({ width: 1920 }).apply(p)).toBe(p);
    expect(setCanvas({ background: "#ff0000" }).apply(p).settings.background).toBe("#ff0000");
  });
});
