import { createStore } from "./createStore";

/** Timeline toggles. Editor preferences (not project data), remembered per device. */
export interface Prefs {
  magnet: boolean;
  snap: boolean;
  link: boolean;
  axis: boolean;
}

const KEY = "freecut.prefs";
/**
 * Bump when a default changes meaning. Until now "magnet off" did nothing, so a saved `magnet: false` only means "never
 * chosen". From version 2 the magnet closes the gap when a clip is deleted, and it starts ON (as in CapCut) — so an
 * older saved value of THAT setting is dropped once; the other toggles keep what was saved.
 */
const PREFS_VERSION = 2;
export const DEFAULT_PREFS: Prefs = { magnet: true, snap: true, link: false, axis: false };

function load(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as
      (Partial<Prefs> & { v?: number }) | null;
    if (raw && typeof raw === "object") {
      const out = { ...DEFAULT_PREFS };
      for (const k of Object.keys(DEFAULT_PREFS) as Array<keyof Prefs>)
        if (typeof raw[k] === "boolean") out[k] = raw[k];
      if (raw.v !== PREFS_VERSION) out.magnet = DEFAULT_PREFS.magnet; // see PREFS_VERSION
      return out;
    }
  } catch {
    /* storage unavailable or corrupt — fall through to defaults */
  }
  return { ...DEFAULT_PREFS };
}

export const prefsStore = createStore<Prefs>(load());

prefsStore.subscribe(() => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...prefsStore.getState(), v: PREFS_VERSION }));
  } catch {
    /* private mode / quota — preferences just won't persist */
  }
});

export const togglePref = (k: keyof Prefs) => prefsStore.setState((p) => ({ ...p, [k]: !p[k] }));
