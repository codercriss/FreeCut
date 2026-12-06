import { createStore } from "../store/createStore";
import type { SilentReason } from "./audioEngine";

/**
 * Clips that play without sound, and why (L-063). A clip whose sound the browser cannot decode (or that is too big to
 * decode on this device) used to play silently with no word to the person; the toast now says so. Keyed by media id.
 * Not part of the project.
 */
export const soundNotice = createStore<{ items: Record<string, SilentReason> }>({ items: {} });

export const noteSilent = (id: string, reason: SilentReason): void =>
  soundNotice.setState((s) => (s.items[id] ? s : { items: { ...s.items, [id]: reason } }));

export const dismissSound = (): void =>
  soundNotice.setState((s) => (Object.keys(s.items).length ? { items: {} } : s));

/** The sentence shown for one silent clip. */
export function silentText(reason: SilentReason): string {
  return reason.why === "too-big"
    ? "its sound is too big to play on this device yet, so it plays without sound."
    : `this browser couldn’t read its sound (it may have none, or use a format it can’t decode), so it plays without sound${
        reason.detail ? ` (${reason.detail})` : ""
      }.`;
}
