import { describe, expect, it } from "vitest";
import { clampHeight } from "./PreviewResizer";

describe("clampHeight", () => {
  it("keeps the preview between its smallest size and the room available", () => {
    expect(clampHeight(50, 400)).toBe(110);
    expect(clampHeight(900, 400)).toBe(400);
    expect(clampHeight(200, 40)).toBe(110);
  });
});
