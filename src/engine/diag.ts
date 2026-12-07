import { createStore } from "../store/createStore";
import { isBusy } from "./busy";

/**
 * Live playback diagnostics (L-065): what the player is doing, readable in one screenshot from a phone. Off by default;
 * tap the editor's Menu button to switch it on or off (remembered). While off, every call here is one boolean check.
 *
 * It exists because some problems only happen on a real phone with a real clip ("nothing plays until I reopen the
 * app", "the picture is choppy until I pause and play") and cannot be reproduced anywhere else, so the first thing
 * needed is to SEE the state when it happens.
 */
const KEY = "freecut.diag";

const readStored = (): boolean => {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

export const diagStore = createStore<{ on: boolean }>({ on: readStored() });
export const isDiagOn = (): boolean => diagStore.getState().on;

export function toggleDiag(): void {
  const on = !diagStore.getState().on;
  diagStore.setState({ on });
  try {
    window.localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* private mode etc.: it simply is not remembered */
  }
  if (on) diagEvent("diagnostics on");
}

// ───────────── events and counters ─────────────

interface Ev {
  at: number;
  text: string;
}
const MAX_EVENTS = 60;
let events: Ev[] = [];
let t0 = 0;
const counters = { seeks: 0, rateChanges: 0, restarts: 0, maxBehindMs: 0, maxAheadMs: 0 };
let driftMs: number | null = null;
let firstPictureMs: number | null = null;

/** A fresh Play: forget the last run's numbers. */
export function diagBegin(now: number): void {
  if (!isDiagOn()) return;
  t0 = now;
  events = [];
  counters.seeks = counters.rateChanges = counters.restarts = 0;
  counters.maxBehindMs = counters.maxAheadMs = 0;
  driftMs = null;
  firstPictureMs = null;
  diagEvent("Play");
}

export function diagEvent(text: string): void {
  if (!isDiagOn()) return;
  events.push({ at: performance.now(), text });
  if (events.length > MAX_EVENTS) events.shift();
}

export function diagCount(kind: "seeks" | "rateChanges" | "restarts"): void {
  if (isDiagOn()) counters[kind] += 1;
}

/** The picture's distance from the clock, in seconds (negative: the picture is behind). */
export function diagDrift(seconds: number): void {
  if (!isDiagOn()) return;
  driftMs = Math.round(seconds * 1000);
  counters.maxBehindMs = Math.max(counters.maxBehindMs, -driftMs);
  counters.maxAheadMs = Math.max(counters.maxAheadMs, driftMs);
}

export function diagFirstPicture(now: number): void {
  if (!isDiagOn() || firstPictureMs !== null) return;
  firstPictureMs = Math.round(now - t0);
  diagEvent(`picture moving (${firstPictureMs} ms after Play)`);
}

// ───────────── probes: things that are asked for when the panel refreshes ─────────────

type Probe = () => string;
const probes = new Map<string, Probe>();

/** Register (or, with null, remove) a line of the panel. A probe that throws just shows what it threw. */
export function setDiagProbe(name: string, probe: Probe | null): void {
  if (probe) probes.set(name, probe);
  else probes.delete(name);
}

const safe = (name: string, probe: Probe): string => {
  try {
    return probe();
  } catch (e) {
    return `(${name} probe failed: ${e instanceof Error ? e.message : String(e)})`;
  }
};

const iosVersion = (): string => {
  const m = typeof navigator === "undefined" ? null : /OS (\d+[_.]\d+)/.exec(navigator.userAgent);
  return m ? `iOS ${m[1].replace("_", ".")}` : "not iOS";
};

/** Everything the panel shows, one string per line. */
export function readDiag(now: number = performance.now()): string[] {
  const lines = [`FreeCut v${__APP_VERSION__} · ${iosVersion()} · tap Menu to hide`];
  for (const name of ["play", "video", "audio"]) {
    const p = probes.get(name);
    if (p) lines.push(safe(name, p));
  }
  const d = driftMs === null ? "–" : `${driftMs} ms`;
  lines.push(
    `drift now ${d} · worst behind ${counters.maxBehindMs} ms / ahead ${counters.maxAheadMs} ms · jumps ${counters.seeks} · speed changes ${counters.rateChanges} · restarts ${counters.restarts}`,
  );
  lines.push(
    `first picture ${firstPictureMs === null ? "–" : `${firstPictureMs} ms`} · busy ${isBusy() ? "yes" : "no"}${probes.has("film") ? ` · ${safe("film", probes.get("film") as Probe)}` : ""}`,
  );
  const recent = events.slice(-10);
  if (recent.length) {
    lines.push("recent:");
    for (const e of recent) lines.push(`  +${((e.at - t0) / 1000).toFixed(2)}s ${e.text}`);
  }
  void now;
  return lines;
}

/** For tests. */
export function resetDiag(): void {
  events = [];
  probes.clear();
  counters.seeks = counters.rateChanges = counters.restarts = 0;
  counters.maxBehindMs = counters.maxAheadMs = 0;
  driftMs = null;
  firstPictureMs = null;
  t0 = 0;
  diagStore.setState({ on: false });
}
