// @vitest-environment jsdom
import { fireEvent, render } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { editorStore, setSelection } from "../../store/editorStore";
import { prefsStore } from "../../store/prefsStore";
import { clip, makeHarness } from "../../test/harness";
import { MobileTimeline } from "./MobileTimeline";
import { Timeline } from "./Timeline";
import { IDLE, trimPreviewStore } from "./trimPreview";

beforeEach(() => {
  setSelection(["clip-main"]);
  prefsStore.setState({ magnet: false, snap: false, link: false, axis: false }); // snapping has its own tests
  trimPreviewStore.setState(IDLE);
});

const el = (c: HTMLElement, id: string) => c.querySelector(`[data-clip-id="${id}"]`) as HTMLElement;
const grip = (c: HTMLElement, edge: "start" | "end") =>
  c.querySelector(`[data-trim="${edge}"]`) as HTMLElement;
const px = (e: HTMLElement) => parseFloat(e.style.width);
const left = (e: HTMLElement) => parseFloat(e.style.left);
const ev = { pointerId: 1, pointerType: "mouse", button: 0 };

/** Drag a grip by `frames` frames (one frame = the clip's pixel width / its length, as drawn). */
function drag(c: HTMLElement, edge: "start" | "end", frames: number, release = true) {
  const g = grip(c, edge);
  const ppf = px(el(c, "clip-main")) / 1678; // main clip = 1678 frames at the current zoom
  fireEvent.pointerDown(g, { ...ev, clientX: 500 });
  fireEvent.pointerMove(g, { ...ev, clientX: 500 + frames * ppf });
  if (release) fireEvent.pointerUp(g, { ...ev, clientX: 500 + frames * ppf });
  return ppf;
}

describe.each([
  ["desktop", <Timeline key="d" />],
  ["phone", <MobileTimeline key="m" onAdd={() => {}} />],
])("%s timeline — trim grips", (_name, ui) => {
  it("shows grips on the selected clip only", () => {
    const { wrap } = makeHarness();
    const { container } = render(wrap(ui));
    expect(el(container, "clip-main").querySelectorAll("[data-trim]")).toHaveLength(2);
    expect(el(container, "clip-audio").querySelector("[data-trim]")).toBeNull();
    setSelection([]);
  });

  it("dragging the end grip: the clip follows the finger live, and ONE trim is committed on release", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const full = px(el(container, "clip-main"));
    const ppf = drag(container, "end", -100, false); // not released yet
    expect(px(el(container, "clip-main"))).toBeCloseTo(full - 100 * ppf, 3); // live preview
    expect(clip(store).duration).toBe(1678); // the project has not changed yet
    fireEvent.pointerUp(grip(container, "end"), { ...ev, clientX: 500 - 100 * ppf });
    expect(clip(store).duration).toBe(1578);
    expect(trimPreviewStore.getState().id).toBeNull(); // preview cleared
    store.undo(); // one drag = one undo step
    expect(clip(store).duration).toBe(1678);
  });

  it("dragging the start grip cuts from the front: later start, later footage, same end", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const x0 = left(el(container, "clip-main"));
    const ppf = drag(container, "start", 50, false);
    expect(left(el(container, "clip-main"))).toBeCloseTo(x0 + 50 * ppf, 3); // live: the left edge moves
    fireEvent.pointerUp(grip(container, "start"), { ...ev, clientX: 500 + 50 * ppf });
    const c = clip(store);
    expect([c.start, c.duration, c.sourceIn]).toEqual([50, 1628, 50]);
  });

  it("with the magnet on, the front stays where it is (the gap closes) while the clip shortens", () => {
    prefsStore.setState((p) => ({ ...p, magnet: true }));
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    drag(container, "start", 50);
    const c = clip(store);
    expect([c.start, c.duration, c.sourceIn]).toEqual([0, 1628, 50]);
  });

  it("cannot be dragged past what the file has: the clip already shows all of it, so the end does not grow", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const before = store.getProject();
    const full = px(el(container, "clip-main"));
    drag(container, "end", 500, false);
    expect(px(el(container, "clip-main"))).toBeCloseTo(full, 3); // the preview does not overshoot either
    fireEvent.pointerUp(grip(container, "end"), { ...ev, clientX: 500 + 500 * (full / 1678) });
    expect(store.getProject()).toBe(before); // nothing committed
  });

  it("a cancelled drag (pointercancel) changes nothing and clears the preview", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const before = store.getProject();
    const g = grip(container, "end");
    fireEvent.pointerDown(g, { ...ev, clientX: 500 });
    fireEvent.pointerMove(g, { ...ev, clientX: 400 });
    fireEvent.pointerCancel(g, ev);
    expect(store.getProject()).toBe(before);
    expect(trimPreviewStore.getState().id).toBeNull();
  });

  it("pressing a grip does not select or deselect the clip", () => {
    const { wrap } = makeHarness();
    const { container } = render(wrap(ui));
    drag(container, "end", -10);
    fireEvent.click(grip(container, "end"));
    expect(editorStore.getState().selectedClipIds).toEqual(["clip-main"]);
  });
});
