import { describe, expect, it } from "vitest";
import { DRIFT, SeekLead, decideDrift, newDriftState } from "./drift";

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

describe("jump backoff (L-065)", () => {
  it("doubles the wait for every jump that follows soon after the last, up to a limit", () => {
    const s = newDriftState();
    expect(decideDrift(s, 0.6, 1, 10_000)).toEqual({ kind: "seek" });
    expect(decideDrift(s, 0.6, 1, 10_700)).toEqual({ kind: "none" }); // < 800 ms
    expect(decideDrift(s, 0.6, 1, 10_800)).toEqual({ kind: "seek" }); // 800 ms: allowed (streak now 1)
    expect(decideDrift(s, 0.6, 1, 12_300)).toEqual({ kind: "none" }); // < 1600 ms
    expect(decideDrift(s, 0.6, 1, 12_400)).toEqual({ kind: "seek" }); // 1600 ms: allowed (streak 2)
    expect(decideDrift(s, 0.6, 1, 15_500)).toEqual({ kind: "none" }); // < 3200 ms
    expect(decideDrift(s, 0.6, 1, 15_600)).toEqual({ kind: "seek" }); // 3200 ms (streak 3 → limit 4000 ms)
    expect(decideDrift(s, 0.6, 1, 19_500)).toEqual({ kind: "none" }); // < 4000 ms, not 6400
    expect(decideDrift(s, 0.6, 1, 19_600)).toEqual({ kind: "seek" });
  });

  it("forgets the streak after a calm stretch", () => {
    const s = newDriftState();
    decideDrift(s, 0.6, 1, 1000);
    decideDrift(s, 0.6, 1, 1800); // streak 1
    decideDrift(s, 0.6, 1, 3400); // streak 2
    expect(s.seekStreak).toBe(2);
    expect(decideDrift(s, 0.6, 1, 20_000)).toEqual({ kind: "seek" }); // long after: a fresh start
    expect(s.seekStreak).toBe(0);
    expect(decideDrift(s, 0.6, 1, 20_800)).toEqual({ kind: "seek" }); // back to the short gap
  });
});

describe("SeekLead", () => {
  it("starts from a guess, then follows how long jumps really take", () => {
    const l = new SeekLead();
    expect(l.sec()).toBe(DRIFT.leadDefaultSec);
    l.issue(1000);
    l.presented(1600); // took 0.6 s
    expect(l.sec()).toBeCloseTo(0.3 * DRIFT.leadDefaultSec + 0.7 * 0.6, 6);
  });

  it("only times a jump that was asked for, once", () => {
    const l = new SeekLead();
    l.presented(5000); // no jump pending: ignored
    expect(l.sec()).toBe(DRIFT.leadDefaultSec);
    l.issue(1000);
    l.presented(1400);
    const after = l.sec();
    l.presented(9000); // the same jump is not timed again
    expect(l.sec()).toBe(after);
  });

  it("never aims further ahead than the limit", () => {
    const l = new SeekLead();
    for (let i = 0; i < 6; i += 1) {
      l.issue(0);
      l.presented(60_000);
    }
    expect(l.sec()).toBeLessThanOrEqual(DRIFT.leadMaxSec);
    expect(l.sec()).toBeGreaterThan(DRIFT.leadMaxSec - 0.05); // and it does get there, never beyond
  });
});

/**
 * A heavy clip: a jump takes `landS` to land, then the picture needs `warmS` more before it presents a frame. The
 * clock keeps running meanwhile. Frame-driven like Stage.tsx: the controller decides only when a frame is presented.
 * `aimAhead` = jumps are aimed where the clock will be on landing (the lead) instead of where it is now.
 */
function heavyStart(landS: number, warmS: number, aimAhead: boolean, seconds = 20) {
  const s = newDriftState();
  const lead = new SeekLead();
  const dt = 1 / 30;
  let clock = 0;
  let pos = -1; // the picture starts a second late
  let asked = 1;
  let mode: "play" | "seeking" | "warm" = "play";
  let landAt = 0;
  let playAt = 0;
  let seeks = 0;
  let late = 0;
  let frames = 0;
  for (let i = 0; i < seconds * 30; i += 1) {
    clock += dt;
    const ms = clock * 1000;
    if (mode === "seeking" && clock >= landAt) {
      mode = "warm";
      playAt = clock + warmS;
    }
    if (mode === "warm" && clock >= playAt) mode = "play";
    if (mode === "play") {
      pos += dt * asked;
      lead.presented(ms);
      const a = decideDrift(s, pos - clock, 1, ms);
      if (a.kind === "seek") {
        seeks += 1;
        mode = "seeking";
        landAt = clock + landS;
        lead.issue(ms);
        pos = clock + (aimAhead ? lead.sec() : 0);
      } else if (a.kind === "rate") asked = a.rate;
      else if (!s.correcting) asked = 1;
    }
    if (clock > 3) {
      frames += 1;
      if (mode !== "play" || pos - clock < -0.45) late += 1;
    }
  }
  return { seeks, lateShare: late / frames };
}

describe("a heavy clip that is slow to show a picture after a jump (L-065)", () => {
  it("jumping at where the clock is NOW never settles: it lands late, jumps again, forever", () => {
    // 0.5 s to land + 0.3 s to start = 0.8 s late on landing, beyond the 0.45 s jump threshold
    const r = heavyStart(0.5, 0.3, false);
    expect(r.lateShare).toBeGreaterThan(0.9);
    expect(r.seeks).toBeGreaterThan(5);
  });

  for (const [land, warm] of [
    [0.3, 0.2],
    [0.5, 0.3],
    [0.8, 0.5],
  ]) {
    it(`settles after a jump or two when aimed ahead by the measured delay (lands in ${land} s, starts ${warm} s later)`, () => {
      const r = heavyStart(land, warm, true);
      expect(r.seeks).toBeLessThanOrEqual(3);
      expect(r.lateShare).toBeLessThan(0.1);
    });
  }

  it("still gets there on a very slow one, with only a few jumps", () => {
    const r = heavyStart(1.2, 1.0, true);
    expect(r.seeks).toBeLessThanOrEqual(4);
    expect(r.lateShare).toBeLessThan(0.35);
  });
});
