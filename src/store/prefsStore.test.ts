// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

/** The store reads localStorage once, when its module loads — so each test loads a fresh copy. */
async function loadWith(saved: unknown) {
  vi.resetModules();
  window.localStorage.clear();
  if (saved !== undefined) window.localStorage.setItem("freecut.prefs", JSON.stringify(saved));
  return import("./prefsStore");
}

beforeEach(() => window.localStorage.clear());

describe("timeline preferences", () => {
  it("start with the Main track magnet ON (deleting closes the gap, as in CapCut)", async () => {
    const m = await loadWith(undefined);
    expect(m.prefsStore.getState()).toEqual({ magnet: true, snap: true, link: false, axis: false });
  });

  it("an older saved 'magnet off' (from before the magnet did anything) is dropped once; other toggles are kept", async () => {
    const m = await loadWith({ magnet: false, snap: false, link: true, axis: true }); // no version = old
    expect(m.prefsStore.getState()).toEqual({ magnet: true, snap: false, link: true, axis: true });
  });

  it("a choice made now sticks: magnet off is remembered across reloads", async () => {
    const m = await loadWith(undefined);
    m.togglePref("magnet"); // off
    expect(JSON.parse(window.localStorage.getItem("freecut.prefs")!)).toMatchObject({
      magnet: false,
      v: 2,
    });
    vi.resetModules();
    const again = await import("./prefsStore"); // "reload"
    expect(again.prefsStore.getState().magnet).toBe(false);
  });

  it("ignores corrupt storage and falls back to the defaults", async () => {
    vi.resetModules();
    window.localStorage.setItem("freecut.prefs", "{not json");
    const m = await import("./prefsStore");
    expect(m.prefsStore.getState()).toEqual(m.DEFAULT_PREFS);
  });
});
