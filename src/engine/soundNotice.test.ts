import { beforeEach, describe, expect, it } from "vitest";
import { dismissSound, noteSilent, silentText, soundNotice } from "./soundNotice";

beforeEach(() => dismissSound());

describe("soundNotice", () => {
  it("remembers each silent clip once and clears on dismiss", () => {
    noteSilent("m1", { why: "too-big" });
    noteSilent("m1", { why: "undecodable", detail: "x" }); // already known: first reason stays
    noteSilent("m2", { why: "undecodable", detail: "EncodingError: Decoding failed" });
    expect(Object.keys(soundNotice.getState().items)).toEqual(["m1", "m2"]);
    expect(soundNotice.getState().items.m1.why).toBe("too-big");
    dismissSound();
    expect(soundNotice.getState().items).toEqual({});
  });

  it("explains both reasons in plain words, with the browser's own words for diagnosis", () => {
    expect(silentText({ why: "too-big" })).toContain("too big");
    const t = silentText({ why: "undecodable", detail: "EncodingError: Decoding failed" });
    expect(t).toContain("couldn’t read its sound");
    expect(t).toContain("(EncodingError: Decoding failed)");
    expect(silentText({ why: "undecodable" })).not.toContain("()");
  });
});
