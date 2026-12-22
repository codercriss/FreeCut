import { describe, expect, it } from "vitest";
import { exportSize, pickType } from "./exportVideo";

describe("export settings", () => {
  it("prefers MP4 and falls back to WebM", () => {
    expect(pickType(() => true)).toContain("mp4");
    expect(pickType((t) => t === "video/webm")).toBe("video/webm");
  });
  it("scales the short edge, keeping even sizes and never enlarging", () => {
    expect(exportSize(1080, 1920, 720)).toEqual({ width: 720, height: 1280 });
    expect(exportSize(640, 360, 1080)).toEqual({ width: 640, height: 360 });
  });
});
