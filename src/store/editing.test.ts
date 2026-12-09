import { describe, expect, it } from "vitest";
import { splitTargets } from "../model/selectors";
import { createSampleProject } from "../model/sample";
import { validateProject } from "../model/schema";
import type { Clip, Project } from "../model/types";
import { addClipFromAsset, batch, removeClips, splitClip, trimClip } from "./commands";
import { createProjectStore } from "./projectStore";

const P = () => createSampleProject(1);
// the sample project: clip-main = main track frames 0–1678; clip-audio = audio track 314–916 at 2× speed
const clip = (p: Project, id: string) => p.clips.find((c) => c.id === id)!;
const valid = (p: Project) => expect(validateProject(p)).toEqual([]); // [] = no problems

describe("splitClip", () => {
  it("cuts a clip into two that together show exactly what it showed", () => {
    const p = splitClip("clip-main", 600, "clip-b").apply(P());
    const a = clip(p, "clip-main");
    const b = clip(p, "clip-b");
    expect([a.start, a.duration, a.sourceIn]).toEqual([0, 600, 0]);
    expect([b.start, b.duration, b.sourceIn]).toEqual([600, 1678 - 600, 600]);
    expect(b.trackId).toBe(a.trackId);
    expect(b.assetId).toBe(a.assetId);
    // the second piece sits right after the first in the list (keeps the order stable)
    expect(p.clips.findIndex((c) => c.id === "clip-b")).toBe(
      p.clips.findIndex((c) => c.id === "clip-main") + 1,
    );
    valid(p);
  });

  it("accounts for speed: the second piece starts where the first one's source ended", () => {
    // audio clip: 314–916 on the timeline at 2×; cut 186 frames in → the first piece used 372 source frames
    const p = splitClip("clip-audio", 500, "clip-a2").apply(P());
    const b = clip(p, "clip-a2");
    expect([b.start, b.duration, b.sourceIn, b.speed]).toEqual([500, 416, 372, 2]);
    expect(clip(p, "clip-audio").duration).toBe(186);
    valid(p);
  });

  it("gives the new piece its own copy of every setting", () => {
    const original = P();
    const p = splitClip("clip-main", 600, "clip-b").apply(original);
    const a = clip(p, "clip-main");
    const b = clip(p, "clip-b");
    expect(b.transform).toEqual(a.transform);
    expect(b.effects).toEqual(a.effects);
    expect(b.sections).toEqual(a.sections);
    expect(b.transform).not.toBe(a.transform);
    expect(b.effects).not.toBe(a.effects);
    expect(b.filter).not.toBe(a.filter);
    expect(clip(original, "clip-main").duration).toBe(1678); // the old project is untouched
  });

  it("does nothing (returns the same project) unless the cut is strictly inside a known clip", () => {
    const p = P();
    expect(splitClip("clip-main", 0, "x").apply(p)).toBe(p); // at the first frame
    expect(splitClip("clip-main", 1678, "x").apply(p)).toBe(p); // at the end
    expect(splitClip("clip-main", 5000, "x").apply(p)).toBe(p); // outside
    expect(splitClip("clip-main", -4, "x").apply(p)).toBe(p);
    expect(splitClip("clip-main", 600.5, "x").apply(p)).toBe(p); // not a whole frame
    expect(splitClip("nope", 600, "x").apply(p)).toBe(p);
    expect(splitClip("clip-main", 600, "clip-audio").apply(p)).toBe(p); // new id already taken
  });

  it("can be cut again, and the pieces keep adding up", () => {
    let p = splitClip("clip-main", 600, "b").apply(P());
    p = splitClip("b", 1000, "c").apply(p);
    expect(["clip-main", "b", "c"].map((id) => [clip(p, id).start, clip(p, id).duration])).toEqual([
      [0, 600],
      [600, 400],
      [1000, 678],
    ]);
    expect(clip(p, "c").sourceIn).toBe(1000);
    valid(p);
  });

  it("is one undoable step", () => {
    const store = createProjectStore(P());
    const before = store.getProject();
    expect(store.execute(splitClip("clip-main", 600, "clip-b"))).toBe(true);
    expect(store.getProject().clips).toHaveLength(3);
    expect(store.undo()).toBe(true);
    expect(store.getProject().clips).toEqual(before.clips);
    expect(store.redo()).toBe(true);
    expect(clip(store.getProject(), "clip-b").start).toBe(600);
  });
});

describe("removeClips", () => {
  const withSecondMain = () => addClipFromAsset("asset-moraine", "clip-2").apply(P()); // starts at 1678

  it("deletes the clips and leaves a gap when not rippling", () => {
    const p = removeClips(["clip-main"], false).apply(withSecondMain());
    expect(p.clips.map((c) => c.id).sort()).toEqual(["clip-2", "clip-audio"]);
    expect(clip(p, "clip-2").start).toBe(1678);
    valid(p);
  });

  it("closes the gap on the main track when rippling, and moves nothing on other tracks", () => {
    const p = removeClips(["clip-main"], true).apply(withSecondMain());
    expect(clip(p, "clip-2").start).toBe(0);
    expect(clip(p, "clip-audio").start).toBe(314); // the audio track is left alone
    valid(p);
  });

  it("ripples only what comes after, keeps gaps that were already there, and handles several at once", () => {
    const base = P();
    const proto = clip(base, "clip-main");
    const mk = (id: string, start: number, duration: number): Clip => ({
      ...proto,
      id,
      start,
      duration,
      sourceIn: 0,
    });
    const p: Project = { ...base, clips: [mk("A", 0, 100), mk("B", 150, 100), mk("C", 300, 100)] };
    const one = removeClips(["A"], true).apply(p);
    expect([clip(one, "B").start, clip(one, "C").start]).toEqual([50, 200]); // the 50-frame gap before B stays
    const two = removeClips(["A", "B"], true).apply(p);
    expect(clip(two, "C").start).toBe(100);
    const mid = removeClips(["B"], true).apply(p);
    expect([clip(mid, "A").start, clip(mid, "C").start]).toEqual([0, 200]); // earlier clips never move
    valid(one);
    valid(two);
    valid(mid);
  });

  it("does nothing for unknown ids or an empty list", () => {
    const p = P();
    expect(removeClips(["nope"], true).apply(p)).toBe(p);
    expect(removeClips([], true).apply(p)).toBe(p);
  });

  it("is one undoable step", () => {
    const store = createProjectStore(P());
    const before = store.getProject().clips;
    store.execute(removeClips(["clip-main", "clip-audio"], true));
    expect(store.getProject().clips).toHaveLength(0);
    store.undo();
    expect(store.getProject().clips).toEqual(before);
  });
});

describe("batch", () => {
  it("splitting two clips at once undoes in ONE step", () => {
    const store = createProjectStore(P());
    const before = store.getProject().clips;
    const both = batch("clip.split", "Split", [
      splitClip("clip-main", 500, "m2"),
      splitClip("clip-audio", 500, "a2"),
    ]);
    expect(store.execute(both)).toBe(true);
    expect(store.getProject().clips).toHaveLength(4);
    store.undo();
    expect(store.getProject().clips).toEqual(before);
  });
});

describe("splitTargets", () => {
  const p = P();
  it("cuts the selected clips the playhead is inside", () => {
    expect(splitTargets(p, ["clip-main"], 500)).toEqual(["clip-main"]);
    expect(splitTargets(p, ["clip-audio"], 500)).toEqual(["clip-audio"]);
    expect(splitTargets(p, ["clip-main", "clip-audio"], 500).sort()).toEqual([
      "clip-audio",
      "clip-main",
    ]);
  });
  it("with nothing selected, cuts the main-track clip under the playhead (not the audio)", () => {
    expect(splitTargets(p, [], 500)).toEqual(["clip-main"]);
  });
  it("never falls back to other clips when something else is selected", () => {
    expect(splitTargets(p, ["clip-audio"], 100)).toEqual([]); // playhead is outside the audio clip
  });
  it("finds nothing at a clip's first or last frame, or past the end", () => {
    expect(splitTargets(p, [], 0)).toEqual([]);
    expect(splitTargets(p, ["clip-main"], 1678)).toEqual([]);
    expect(splitTargets(p, [], 99999)).toEqual([]);
    expect(splitTargets(p, ["clip-audio"], 314)).toEqual([]);
  });
});

describe("trimClip", () => {
  it("is one undoable step, and the end can be shortened", () => {
    const store = createProjectStore(P());
    const before = store.getProject().clips;
    expect(store.execute(trimClip("clip-main", "end", -300, false))).toBe(true);
    expect(clip(store.getProject(), "clip-main").duration).toBe(1678 - 300);
    store.undo();
    expect(store.getProject().clips).toEqual(before);
    store.redo();
    expect(clip(store.getProject(), "clip-main").duration).toBe(1378);
  });

  it("with ripple (magnet) on the main track it pulls the following main clip left; a trim past the limits is clamped", () => {
    const store = createProjectStore(addClipFromAsset("asset-moraine", "clip-2").apply(P())); // clip-2 at 1678
    store.execute(trimClip("clip-main", "end", -200, true));
    expect(clip(store.getProject(), "clip-2").start).toBe(1478);
    // clip-main already shows the whole file: it cannot grow at the end; and a huge shortening leaves one frame
    const before = store.getProject();
    expect(store.execute(trimClip("clip-main", "end", 5000, true))).toBe(true); // can grow back by the 200 cut off
    expect(clip(store.getProject(), "clip-main").duration).toBe(1678);
    expect(store.getProject()).not.toBe(before);
    store.execute(trimClip("clip-main", "end", -99999, true));
    expect(clip(store.getProject(), "clip-main").duration).toBe(1);
  });

  it("changes nothing for an impossible trim", () => {
    const p = P();
    expect(trimClip("clip-main", "end", 50, false).apply(p)).toBe(p); // already the whole file
    expect(trimClip("clip-main", "start", -50, false).apply(p)).toBe(p); // already starts at frame 0 of the file
    expect(trimClip("nope", "end", -5, false).apply(p)).toBe(p);
  });
});
