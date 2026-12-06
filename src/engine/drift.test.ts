import { describe, expect, it } from "vitest";
import { DRIFT, decideDrift, newDriftState } from "./drift";

describe("decideDrift", () => {
  it("leaves a video alone inside the dead zone, ahead or behind", () => {
    const s = newDriftState();
    for (const drift of [0, 0.01, 0.079, -0.01, -0.04, -0.044]) {
      expect(decideDrift(s, drift, 1, 1000)).toEqual({ kind: "none" });
    }
    expect(s.correcting).toBe(false);
  });

  it("steps in earlier when the picture is behind the sound than when it is ahead (L-062)", () => {
    // 60 ms late = sound ahead of the lips: noticeable, so correct it ...
    expect(decideDrift(newDriftState(), -0.06, 1, 1000)).toEqual({
      kind: "rate",
      rate: 1 + DRIFT.trimBehind,
    });
    // ... 60 ms early is invisible: leave it
    expect(decideDrift(newDriftState(), 0.06, 1, 1000)).toEqual({ kind: "none" });
  });

  it("speeds up a video that is behind by 10 % and slows one that is ahead by 6 %", () => {
    const ahead = decideDrift(newDriftState(), 0.12, 1, 1000);
    expect(ahead).toEqual({ kind: "rate", rate: 1 - DRIFT.trimAhead });
    const behind = decideDrift(newDriftState(), -0.12, 1, 1000);
    expect(behind).toEqual({ kind: "rate", rate: 1 + DRIFT.trimBehind });
  });

  it("scales the correction by the clip's own speed", () => {
    expect(decideDrift(newDriftState(), 0.2, 2, 1000)).toEqual({
      kind: "rate",
      rate: 2 * (1 - DRIFT.trimAhead),
    });
    expect(decideDrift(newDriftState(), -0.2, 2, 1000)).toEqual({
      kind: "rate",
      rate: 2 * (1 + DRIFT.trimBehind),
    });
  });

  it("holds the correction until the video is back within 15 ms, then restores the normal speed", () => {
    const s = newDriftState();
    expect(decideDrift(s, 0.2, 1, 1000)).toEqual({ kind: "rate", rate: 0.94 });
    // still drifting: the same correction, with no new decision (and the dead zone no longer matters)
    expect(decideDrift(s, 0.1, 1, 1033)).toEqual({ kind: "rate", rate: 0.94 });
    expect(decideDrift(s, 0.05, 1, 1066)).toEqual({ kind: "rate", rate: 0.94 });
    expect(decideDrift(s, 0.016, 1, 1099)).toEqual({ kind: "rate", rate: 0.94 });
    expect(decideDrift(s, 0.014, 1, 1132)).toEqual({ kind: "rate", rate: 1 });
    expect(s.correcting).toBe(false);
    // and then it is quiet again
    expect(decideDrift(s, 0.01, 1, 1165)).toEqual({ kind: "none" });
  });

  it("does not start a new correction within 400 ms of the last change", () => {
    const s = newDriftState();
    decideDrift(s, 0.2, 1, 1000);
    decideDrift(s, 0.0, 1, 1100); // corrected, back to normal at t=1100
    expect(decideDrift(s, 0.2, 1, 1300)).toEqual({ kind: "none" }); // only 200 ms later
    expect(decideDrift(s, 0.2, 1, 1500)).toEqual({ kind: "rate", rate: 0.94 });
  });

  it("jumps a video that is far off, but at most once per 800 ms", () => {
    const s = newDriftState();
    expect(decideDrift(s, 0.6, 1, 5000)).toEqual({ kind: "seek" });
    expect(decideDrift(s, 0.6, 1, 5400)).toEqual({ kind: "none" });
    expect(decideDrift(s, -0.9, 1, 5800)).toEqual({ kind: "seek" });
  });

  it("a jump cancels any correction in progress", () => {
    const s = newDriftState();
    decideDrift(s, 0.2, 1, 1000);
    expect(s.correcting).toBe(true);
    expect(decideDrift(s, 0.7, 1, 2000)).toEqual({ kind: "seek" });
    expect(s.correcting).toBe(false);
  });

  it("changes the rate rarely: a wobbling video produces only a handful of decisions, not one per frame", () => {
    const s = newDriftState();
    let changes = 0;
    let last = 1;
    // 5 seconds at 30 fps of a drift that wanders ±100 ms
    for (let i = 0; i < 150; i += 1) {
      const t = i * 33.3;
      const drift = 0.1 * Math.sin(t / 700);
      const a = decideDrift(s, drift, 1, t);
      if (a.kind === "rate" && a.rate !== last) {
        changes += 1;
        last = a.rate;
      }
    }
    expect(changes).toBeLessThan(12);
  });
});

/**
 * The L-062 experiment as a deterministic simulation (the browser version is what produced the numbers; this keeps
 * the result from regressing). A "video" advances by `slow` × the speed it was asked for — a phone whose decoder
 * cannot quite keep up — and the controller is called once per video frame, exactly as Stage.tsx does.
 */
function simulate(fps: number, slow: number, seconds = 12) {
  const s = newDriftState();
  const dt = 1 / fps;
  let video = 0;
  let clock = 0;
  let asked = 1;
  let rateChanges = 0;
  let seeks = 0;
  let frames = 0;
  let behind = 0;
  for (let i = 0; i < seconds * fps; i += 1) {
    clock += dt;
    video += dt * asked * slow;
    const drift = video - clock;
    const a = decideDrift(s, drift, 1, clock * 1000);
    if (a.kind === "seek") {
      seeks += 1;
      video = clock;
    } else if (a.kind === "rate") {
      if (Math.abs(asked - a.rate) > 0.001) {
        asked = a.rate;
        rateChanges += 1;
      }
    } else if (!s.correcting && Math.abs(asked - 1) > 0.001) {
      asked = 1;
      rateChanges += 1;
    }
    if (clock > 3) {
      frames += 1;
      if (drift < -0.045) behind += 1;
    }
  }
  return { rateChanges, seeks, behindShare: behind / frames, perSecond: rateChanges / seconds };
}

describe("decideDrift against a decoder that runs slow (L-062)", () => {
  for (const fps of [24, 30, 60]) {
    it(`is silent on a healthy decoder at ${fps} fps`, () => {
      const r = simulate(fps, 1);
      expect(r.rateChanges).toBe(0);
      expect(r.seeks).toBe(0);
    });

    for (const slow of [0.97, 0.94]) {
      it(`keeps the picture within 45 ms of the sound almost always at ${fps} fps, decoder at ${slow}×`, () => {
        const r = simulate(fps, slow);
        expect(r.behindShare).toBeLessThan(0.1);
        expect(r.seeks).toBe(0);
        expect(r.perSecond).toBeLessThan(3); // gentle: nothing like L-054's 35 changes per second
      });
    }
  }

  it("cannot rescue a decoder slower than about 0.91× by speed alone — that needs a proxy (the stated limit)", () => {
    const r = simulate(30, 0.88, 12);
    expect(r.behindShare).toBeGreaterThan(0.5);
  });
});
