import { createStore } from "../store/createStore";

/**
 * A short message that appears for a moment and goes away by itself — feedback for taps that change something you
 * cannot otherwise see (e.g. a timeline toggle). Not for errors: those stay until dismissed.
 */
export const flashStore = createStore<{ text: string }>({ text: "" });

let timer: ReturnType<typeof setTimeout> | undefined;

export function flash(text: string, ms = 2400): void {
  flashStore.setState({ text });
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(() => flashStore.setState({ text: "" }), ms);
}

/** For tests. */
export function clearFlash(): void {
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
  flashStore.setState({ text: "" });
}
