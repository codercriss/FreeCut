import { describe, expect, it } from "vitest";
import { createSampleProject } from "./sample";
import { validateProject } from "./schema";
import { applyTrim, trimBounds, trimmedClip } from "./trim";
import type { Asset, Clip, Project } from "./types";

const base = createSampleProject(1);
const proto = base.clips.find((c) => c.id === "clip-main")!;
const mk = (
  id: string,
  start: number,
  duration: number,
  sourceIn = 0,
  trackId = "track-main",
): Clip => ({
  ...proto,
  id,
  trackId,
  start,
  duration,
  sourceIn,
  speed: 1,
});
/** The sample project with exactly these clips (all of asset-moraine, 1678 frames, unless a clip says otherwise). */
const proj = (clips: Clip[], assets: Asset[] = []): Project => ({
  ...base,
  assets: [...base.assets, ...assets],
  clips,
});
const get = (p: Project, id: string) => p.clips.find((c) => c.id === id)!;
const ok = (p: Project) => expect(validateProject(p)).toEqual([]);

// A: 0–400 (source 300–700) · gap 100 · B: 500–800 (source 0–300) · C: 800–1000 (source 100–300), touching B
const A = () => mk("A", 0, 400, 300);
const B = () => mk("B", 500, 300, 0);
const C = () => mk("C", 800, 200, 100);
const P = () => proj([A(), B(), C()]);

describe("trimBounds — the end", () => {
  it("can shorten down to one frame", () => {
    expect(trimBounds(P(), "A", "end", false)!.min).toBe(-399);
  });
  it("without ripple, can only grow into the gap before the next clip", () => {
    expect(trimBounds(P(), "A", "end", false)!.max).toBe(100); // A ends at 400, B starts at 500
    expect(trimBounds(P(), "B", "end", false)!.max).toBe(0); // B touches C
  });
  it("can never grow past the end of the file", () => {
    // C: source 100–300 of 1678; nothing after it on its track, so only the file limits it
    expect(trimBounds(P(), "C", "end", false)!.max).toBe(1678 - 100 - 200);
  });
  it("with ripple on the main track, neighbours do not limit it (they are pushed), the file still does", () => {
    expect(trimBounds(P(), "A", "end", true)!.max).toBe(1678 - 300 - 400); // 978
  });
  it("accounts for speed: a 2× clip uses two source frames per timeline frame", () => {
    const p = createSampleProject(1); // clip-audio: 314, 602 frames, 2×, source 0 of 1800
    expect(trimBounds(p, "clip-audio", "end", false)!.max).toBe(Math.floor(1800 / 2) - 602); // 298
  });
});

describe("trimBounds — the start", () => {
  it("can cut from the front down to one frame", () => {
    expect(trimBounds(P(), "A", "start", false)!.max).toBe(399);
  });
  it("cannot be pulled earlier than the file's own beginning", () => {
    expect(trimBounds(P(), "B", "start", false)!.min).toBe(0); // B shows the file from frame 0
  });
  it("without ripple, cannot be pulled into the clip before it, nor before frame 0", () => {
    const p = proj([A(), mk("D", 1100, 100, 500), mk("E", 1300, 100, 500)]);
    // D: the free room before it is 700 (A ends at 400) but the file only has 500 frames before it → 500
    expect(trimBounds(p, "D", "start", false)!.min).toBe(-500);
    expect(trimBounds(p, "A", "start", false)!.min).toBe(0); // starts at frame 0
    expect(trimBounds(p, "E", "start", false)!.min).toBe(-100); // D ends at 1200: only 100 free
  });
  it("with ripple, only the file limits pulling it earlier", () => {
    const p = proj([A(), mk("D", 1100, 100, 500)]);
    expect(trimBounds(p, "D", "start", true)!.min).toBe(-500);
  });
  it("returns null for an unknown clip", () => {
    expect(trimBounds(P(), "nope", "end", false)).toBeNull();
  });
});

describe("applyTrim — the end", () => {
  it("shortens, leaving a gap, without touching other clips (no ripple)", () => {
    const p = applyTrim(P(), "A", "end", -100, false);
    expect(get(p, "A").duration).toBe(300);
    expect([get(p, "B").start, get(p, "C").start]).toEqual([500, 800]);
    ok(p);
  });
  it("shortening with ripple pulls everything after it on the main track left by the same amount", () => {
    const p = applyTrim(P(), "A", "end", -100, true);
    expect([get(p, "A").duration, get(p, "B").start, get(p, "C").start]).toEqual([300, 400, 700]);
    expect(get(p, "A").sourceIn).toBe(300); // the front did not change
    ok(p);
  });
  it("lengthening with ripple pushes the later clips right", () => {
    const p = applyTrim(P(), "A", "end", 250, true);
    expect([get(p, "A").duration, get(p, "B").start, get(p, "C").start]).toEqual([650, 750, 1050]);
    ok(p);
  });
  it("lengthening without ripple stops at the next clip", () => {
    const p = applyTrim(P(), "A", "end", 250, false);
    expect(get(p, "A").duration).toBe(500); // clamped to the 100-frame gap
    ok(p);
  });
  it("is clamped to what the file has, and never below one frame", () => {
    expect(get(applyTrim(P(), "C", "end", 99999, false), "C").duration).toBe(1678 - 100);
    expect(get(applyTrim(P(), "A", "end", -99999, false), "A").duration).toBe(1);
  });
});

describe("applyTrim — the start", () => {
  it("cuts from the front: the clip starts later, shows later footage, is shorter; the end stays put", () => {
    const p = applyTrim(P(), "A", "start", 50, false);
    const a = get(p, "A");
    expect([a.start, a.duration, a.sourceIn]).toEqual([50, 350, 350]);
    expect(a.start + a.duration).toBe(400); // the end did not move
    ok(p);
  });
  it("pulling the front earlier shows earlier footage and starts earlier", () => {
    const p = proj([mk("D", 1100, 100, 500)]);
    const out = applyTrim(p, "D", "start", -40, false);
    const d = get(out, "D");
    expect([d.start, d.duration, d.sourceIn]).toEqual([1060, 140, 460]);
    ok(out);
  });
  it("with ripple the clip stays where it is and what follows moves (the gap closes)", () => {
    const p = applyTrim(P(), "B", "start", 60, true);
    const b = get(p, "B");
    expect([b.start, b.duration, b.sourceIn]).toEqual([500, 240, 60]); // start unchanged
    expect(get(p, "C").start).toBe(740); // pulled left by 60
    ok(p);
  });
  it("with ripple, pulling the front earlier keeps the start and pushes the rest right", () => {
    const p = proj([mk("D", 100, 100, 500), mk("E", 200, 100, 0)]);
    const out = applyTrim(p, "D", "start", -30, true);
    expect([get(out, "D").start, get(out, "D").duration, get(out, "D").sourceIn]).toEqual([
      100, 130, 470,
    ]);
    expect(get(out, "E").start).toBe(230);
    ok(out);
  });
  it("accounts for speed: cutting the front of a 2× clip advances the source by twice as many frames", () => {
    const p = createSampleProject(1); // clip-audio 314, 602 frames, 2×
    const out = applyTrim(p, "clip-audio", "start", 100, false);
    const c = get(out, "clip-audio");
    expect([c.start, c.duration, c.sourceIn]).toEqual([414, 502, 200]);
    ok(out);
  });
});

describe("applyTrim — other cases", () => {
  it("never ripples on a track that is not the main track, even with the magnet on", () => {
    const p = createSampleProject(1);
    const out = applyTrim(p, "clip-audio", "end", -100, true);
    expect(get(out, "clip-audio").duration).toBe(502);
    expect(get(out, "clip-main")).toBe(get(p, "clip-main")); // untouched
    ok(out);
  });
  it("ripple moves only clips AFTER the trimmed one, and only on its own track", () => {
    const p = proj([A(), B(), mk("O", 700, 100, 0, "track-overlay-1")]);
    const out = applyTrim(p, "A", "end", -100, true);
    expect(get(out, "B").start).toBe(400);
    expect(get(out, "O").start).toBe(700); // overlay track left alone
    ok(out);
  });
  it("a still image has no file limit and keeps source frame 0 when its front is cut", () => {
    const image: Asset = { ...base.assets[0], id: "img", kind: "image", durationFrames: 150 };
    const still: Clip = { ...mk("S", 200, 150, 0), assetId: "img" };
    const p = proj([still], [image]);
    expect(trimBounds(p, "S", "end", false)!.max).toBe(Infinity);
    expect(get(applyTrim(p, "S", "end", 500, false), "S").duration).toBe(650);
    const cut = get(applyTrim(p, "S", "start", 40, false), "S");
    expect([cut.start, cut.duration, cut.sourceIn]).toEqual([240, 110, 0]);
    // and pulling its front earlier is limited only by the free room before it (200 frames)
    expect(trimBounds(p, "S", "start", false)!.min).toBe(-200);
  });
  it("does nothing (same project) for a zero or clamped-to-zero change, an unknown clip, or a non-number", () => {
    const p = P();
    expect(applyTrim(p, "A", "end", 0, false)).toBe(p);
    expect(applyTrim(p, "B", "end", 40, false)).toBe(p); // B touches C: no room, clamped to 0
    expect(applyTrim(p, "B", "start", -40, false)).toBe(p); // B already shows the file's first frame
    expect(applyTrim(p, "nope", "end", -5, false)).toBe(p);
    expect(applyTrim(p, "A", "end", Number.NaN, false)).toBe(p);
  });
  it("rounds a fractional change to whole frames", () => {
    expect(get(applyTrim(P(), "A", "end", -10.4, false), "A").duration).toBe(390);
  });
  it("trimmedClip (used for the live drag preview) agrees with applyTrim", () => {
    const clip = A();
    for (const [edge, d, rip] of [
      ["end", -70, false],
      ["end", 40, true],
      ["start", 30, false],
      ["start", 30, true],
    ] as const) {
      const out = get(applyTrim(proj([clip]), "A", edge, d, rip), "A");
      const t = trimmedClip(clip, edge, d, rip);
      expect([out.start, out.duration, out.sourceIn]).toEqual([t.start, t.duration, t.sourceIn]);
    }
  });
});
