import { describe, expect, it } from "vitest";
import { exportSize, pickType } from "./exportVideo";

describe("export settings", () => {
  it("prefers MP4 and falls back to WebM", () => {
    expect(pickType(() => true)).toContain("mp4");
    expect(pickType((t) => t === "video/webm")).toBe("video/webm");
  });
  it("caps the long edge and keeps even sizes", () => {
    expect(exportSize(1080, 1920)).toEqual({ width: 720, height: 1280 });
  });
});
