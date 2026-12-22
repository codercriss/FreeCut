import { describe, expect, it } from "vitest";
import type { Project } from "../model/types";
import { removeClips, setTracksLocked } from "./commands";
import { breaksLock } from "./lock";

const open = {
  tracks: [{ id: "m", kind: "main", locked: false }],
  clips: [{ id: "a", trackId: "m", start: 0, duration: 10 }],
} as unknown as Project;
const shut = setTracksLocked(["m"], true).apply(open);

describe("breaksLock", () => {
  it("catches a delete on a locked track only", () => {
    expect(breaksLock(shut, removeClips(["a"], false).apply(shut))).toBe(true);
    expect(breaksLock(open, removeClips(["a"], false).apply(open))).toBe(false);
  });
  it("allows locking and unlocking", () => {
    expect(breaksLock(open, shut)).toBe(false);
    expect(breaksLock(shut, setTracksLocked(["m"], false).apply(shut))).toBe(false);
  });
});
