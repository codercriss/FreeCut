// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  diagBegin,
  diagCount,
  diagDrift,
  diagEvent,
  diagFirstPicture,
  diagStore,
  isDiagOn,
  readDiag,
  resetDiag,
  setDiagProbe,
  toggleDiag,
} from "./diag";

beforeEach(() => {
  window.localStorage.clear();
  resetDiag();
});
afterEach(() => resetDiag());

describe("diagnostics switch", () => {
  it("is off until toggled, flips, and remembers its state", () => {
    expect(isDiagOn()).toBe(false);
    toggleDiag();
    expect(isDiagOn()).toBe(true);
    expect(window.localStorage.getItem("freecut.diag")).toBe("1");
    toggleDiag();
    expect(isDiagOn()).toBe(false);
    expect(window.localStorage.getItem("freecut.diag")).toBe("0");
  });

  it("records nothing while off", () => {
    diagEvent("x");
    diagCount("seeks");
    diagDrift(0.5);
    diagFirstPicture(100);
    diagStore.setState({ on: true });
    const text = readDiag().join("\n");
    expect(text).not.toContain(" x");
    expect(text).toContain("jumps 0");
    expect(text).toContain("first picture –");
  });
});

describe("what the panel shows", () => {
  it("lists the probes, counters, worst drift and the recent events relative to Play", () => {
    diagStore.setState({ on: true });
    setDiagProbe("play", () => "PLAYING · clock audio");
    setDiagProbe("video", () => "picture: ready 4");
    setDiagProbe("audio", () => "sound: context running");
    diagBegin(performance.now() - 2000);
    diagFirstPicture(performance.now() - 1400); // 600 ms after Play
    diagCount("seeks");
    diagCount("seeks");
    diagCount("rateChanges");
    diagCount("restarts");
    diagDrift(-0.25);
    diagDrift(0.1);
    diagEvent("jump: test");
    const lines = readDiag();
    const text = lines.join("\n");
    expect(lines[0]).toContain("FreeCut v");
    expect(text).toContain("PLAYING · clock audio");
    expect(text).toContain("picture: ready 4");
    expect(text).toContain("sound: context running");
    expect(text).toContain("drift now 100 ms · worst behind 250 ms / ahead 100 ms");
    expect(text).toContain("jumps 2 · speed changes 1 · restarts 1");
    expect(text).toContain("first picture 600 ms");
    expect(text).toContain("picture moving (600 ms after Play)");
    expect(text).toContain("jump: test");
  });

  it("a fresh Play forgets the last run", () => {
    diagStore.setState({ on: true });
    diagBegin(0);
    diagCount("seeks");
    diagDrift(-1);
    diagBegin(5000);
    const text = readDiag().join("\n");
    expect(text).toContain("jumps 0");
    expect(text).toContain("worst behind 0 ms");
  });

  it("shows only the last ten events", () => {
    diagStore.setState({ on: true });
    diagBegin(performance.now());
    for (let i = 0; i < 30; i += 1) diagEvent(`event ${i}`);
    const text = readDiag().join("\n");
    expect(text).toContain("event 29");
    expect(text).toContain("event 20");
    expect(text).not.toContain("event 19");
  });

  it("a probe that throws shows what it threw instead of breaking the panel", () => {
    diagStore.setState({ on: true });
    setDiagProbe("video", () => {
      throw new Error("boom");
    });
    expect(readDiag().join("\n")).toContain("video probe failed: boom");
  });
});
