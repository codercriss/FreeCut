import { describe, expect, it } from "vitest";
import { applyMove, moveTarget } from "./move";
import { createSampleProject } from "./sample";
import { validateProject } from "./schema";
import type { Clip, Project } from "./types";

const base = createSampleProject(1);
const proto = base.clips.find((c) => c.id === "clip-main")!;
const mk = (id: string, start: number, duration: number, trackId = "track-main"): Clip => ({
  ...proto,
  id,
  trackId,
  start,
  duration,
  sourceIn: 0,
});
const proj = (clips: Clip[]): Project => ({ ...base, clips });
const at = (p: Project) =>
  Object.fromEntries(p.clips.map((c) => [c.id, [c.start, c.start + c.duration]]));
const ok = (p: Project) => expect(validateProject(p)).toEqual([]);

describe("free move (magnet off, or not the main track)", () => {
  // A 0–100 · gap · B 300–400
  const P = () => proj([mk("A", 0, 100), mk("B", 300, 100)]);

  it("goes where it is put when there is room", () => {
    const p = applyMove(P(), "A", 150, false);
    expect(at(p)).toEqual({ A: [150, 250], B: [300, 400] });
    ok(p);
  });
  it("never overlaps: it stops against a neighbour", () => {
    expect(at(applyMove(P(), "A", 250, false)).A).toEqual([200, 300]); // 250 would run into B: nearest legal is 200
  });
  it("hops over a neighbour to the nearer gap that fits", () => {
    // dropped over B's middle: the gap before B (max start 200) is 150 away, the gap after it (start 400) is 50 away
    expect(at(applyMove(P(), "A", 350, false)).A).toEqual([400, 500]);
  });
  it("never starts before frame 0", () => {
    const p = proj([mk("A", 150, 100)]);
    expect(at(applyMove(p, "A", -80, false)).A).toEqual([0, 100]);
  });
  it("a gap too small is skipped; with none big enough it lands after the last clip", () => {
    const p = proj([mk("A", 0, 100), mk("B", 120, 100), mk("C", 240, 100), mk("D", 500, 200)]);
    // D is 200 long; the gaps before it are only 20 wide, so wherever it is dropped among them it goes to the end gap or stays
    expect(at(applyMove(p, "D", 130, false)).D).toEqual([340, 540]); // the one gap that fits (340–∞), nearest to 130
  });
  it("dropped back where it was changes nothing (same project object)", () => {
    const p = P();
    expect(applyMove(p, "A", 0, false)).toBe(p);
    expect(moveTarget(p, "A", 0, false)!.noop).toBe(true);
  });
  it("a non-main track is always free, even with the magnet on", () => {
    const p = createSampleProject(1); // clip-audio 314–916 on the audio track
    const out = applyMove(p, "clip-audio", 100, true);
    expect(out.clips.find((c) => c.id === "clip-audio")!.start).toBe(100);
    expect(out.clips.find((c) => c.id === "clip-main")).toBe(
      p.clips.find((c) => c.id === "clip-main"),
    );
    ok(out);
  });
  it("with the magnet off the main track is free too: clips do not move for each other", () => {
    const p = proj([mk("A", 0, 100), mk("B", 100, 150), mk("C", 250, 50)]);
    // dropped over C: A's own old slot (0–100) and the space after C (300–) both fit it; after C is nearer
    const out = applyMove(p, "A", 280, false);
    expect(at(out)).toEqual({ A: [300, 400], B: [100, 250], C: [250, 300] });
    // dropped nearer its own slot, it simply stays there
    expect(applyMove(p, "A", 140, false)).toBe(p);
    ok(out);
  });
});

describe("reorder (main track, magnet on)", () => {
  // A 0–100 · B 100–250 · C 250–300, touching
  const P = () => proj([mk("A", 0, 100), mk("B", 100, 150), mk("C", 250, 50)]);

  it("moving a clip past a neighbour's middle swaps their order, staying contiguous", () => {
    const p = applyMove(P(), "A", 140, true); // A's middle (190) is past B's middle (175)
    expect(at(p)).toEqual({ B: [0, 150], A: [150, 250], C: [250, 300] });
    ok(p);
  });
  it("can go to the very front", () => {
    const p = applyMove(P(), "C", -20, true);
    expect(at(p)).toEqual({ C: [0, 50], A: [50, 150], B: [150, 300] });
    ok(p);
  });
  it("can go to the very end", () => {
    const p = applyMove(P(), "A", 400, true);
    expect(at(p)).toEqual({ B: [0, 150], C: [150, 200], A: [200, 300] });
    ok(p);
  });
  it("a clip that is not past a neighbour's middle stays: the project object is unchanged", () => {
    const p = P();
    expect(applyMove(p, "B", 110, true)).toBe(p);
    expect(moveTarget(p, "B", 110, true)!.noop).toBe(true);
  });
  it("keeps gaps that were already there between the other clips", () => {
    // A 0–100 · gap 50 · B 150–250 · gap 50 · C 300–350; A goes after B
    const p = proj([mk("A", 0, 100), mk("B", 150, 100), mk("C", 300, 50)]);
    const out = applyMove(p, "A", 160, true);
    // B takes A's old place (closing up by 100: now 50–150), A goes right after it, C keeps its 50-frame distance
    expect(at(out)).toEqual({ B: [50, 150], A: [150, 250], C: [250, 300] });
    ok(out);
  });
  it("drops into a gap that is big enough without pushing anything", () => {
    // A 0–100 · B 200–300 · C 500–600: C between A and B fits in the 100-frame gap
    const p = proj([mk("A", 0, 100), mk("B", 200, 100), mk("C", 500, 100)]);
    const out = applyMove(p, "C", 120, true);
    expect(at(out)).toEqual({ A: [0, 100], C: [100, 200], B: [200, 300] });
    ok(out);
  });
  it("pushes the clips after it just as far as needed, together", () => {
    // A 0–100 · B 120–220 · C 240–340 · D 600–700; D between A and B needs 100, the gap is 20 → push 80
    const p = proj([mk("A", 0, 100), mk("B", 120, 100), mk("C", 240, 100), mk("D", 600, 100)]);
    const out = applyMove(p, "D", 90, true);
    expect(at(out)).toEqual({ A: [0, 100], D: [100, 200], B: [200, 300], C: [320, 420] });
    ok(out);
  });
  it("leaves other tracks alone", () => {
    const overlay = mk("O", 120, 60, "track-overlay-1");
    const p = proj([mk("A", 0, 100), mk("B", 100, 150), overlay]);
    const out = applyMove(p, "A", 140, true);
    expect(out.clips.find((c) => c.id === "O")).toBe(overlay);
    ok(out);
  });
});

describe("moveTarget (what the drag shows)", () => {
  const P = () => proj([mk("A", 0, 100), mk("B", 100, 150), mk("C", 250, 50)]);

  it("free: the clip is drawn where it will land", () => {
    const p = proj([mk("A", 0, 100), mk("B", 300, 100)]);
    const t = moveTarget(p, "A", 250, false)!;
    expect([t.mode, t.start, t.shown, t.indicator]).toEqual(["free", 200, 200, null]);
  });
  it("reorder: the clip follows the finger, and the marker shows the gap it will drop into", () => {
    const t = moveTarget(P(), "A", 140, true)!;
    expect(t.mode).toBe("reorder");
    expect(t.shown).toBe(140); // follows the finger
    expect(t.start).toBe(150); // where it ends up
    expect(t.indicator).toBe(250); // between B and C in today's layout
    expect(moveTarget(P(), "A", 400, true)!.indicator).toBe(300); // after the last clip
    expect(moveTarget(P(), "C", 0, true)!.indicator).toBe(0); // before the first
  });
  it("is null for an unknown clip or a non-number", () => {
    expect(moveTarget(P(), "nope", 5, true)).toBeNull();
    expect(moveTarget(P(), "A", Number.NaN, true)).toBeNull();
  });
  it("the drag and the command agree: the clip ends where the drag said it would", () => {
    for (const [id, desired, ripple] of [
      ["A", 140, true],
      ["C", -20, true],
      ["A", 400, true],
    ] as const) {
      const t = moveTarget(P(), id, desired, ripple)!;
      expect(applyMove(P(), id, desired, ripple).clips.find((c) => c.id === id)!.start).toBe(
        t.start,
      );
    }
  });
});
