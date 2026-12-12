// @vitest-environment jsdom
import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addClipFromAsset, moveClip } from "../../store/commands";
import { editorStore, setSelection } from "../../store/editorStore";
import { prefsStore } from "../../store/prefsStore";
import { makeHarness } from "../../test/harness";
import { MobileTimeline } from "./MobileTimeline";
import { MOVE_IDLE, movePreviewStore } from "./movePreview";
import { Timeline } from "./Timeline";
import { LONG_PRESS_MS } from "./useMoveController";

beforeEach(() => {
  setSelection(["clip-main"]);
  prefsStore.setState({ magnet: false, snap: false, link: false, axis: false }); // snapping has its own tests
  movePreviewStore.setState(MOVE_IDLE);
});
afterEach(() => vi.useRealTimers());

const el = (c: HTMLElement, id: string) => c.querySelector(`[data-clip-id="${id}"]`) as HTMLElement;
const left = (e: HTMLElement) => parseFloat(e.style.left);
const startOf = (store: ReturnType<typeof makeHarness>["store"], id: string) =>
  store.getProject().clips.find((c) => c.id === id)!.start;
const mouse = { pointerId: 1, pointerType: "mouse", button: 0 };
const touch = { pointerId: 2, pointerType: "touch", button: 0 };
/** pixels per frame as drawn: the audio clip is 602 frames wide */
const ppfOf = (c: HTMLElement) => parseFloat(el(c, "clip-audio").style.width) / 602;

describe.each([
  ["desktop", <Timeline key="d" />],
  ["phone", <MobileTimeline key="m" onAdd={() => {}} />],
])("%s timeline — moving clips", (_name, ui) => {
  it("a mouse drag moves the clip along its track: live while dragging, ONE move on release, one undo", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const audio = el(container, "clip-audio");
    const ppf = ppfOf(container);
    const x0 = left(audio);
    fireEvent.pointerDown(audio, { ...mouse, clientX: 300 });
    fireEvent.pointerMove(audio, { ...mouse, clientX: 300 + 100 * ppf });
    expect(left(el(container, "clip-audio"))).toBeCloseTo(x0 + 100 * ppf, 3); // follows the mouse live
    expect(startOf(store, "clip-audio")).toBe(314); // the project has not changed yet
    fireEvent.pointerUp(audio, { ...mouse, clientX: 300 + 100 * ppf });
    expect(startOf(store, "clip-audio")).toBe(414);
    expect(movePreviewStore.getState().id).toBeNull(); // preview cleared
    store.undo();
    expect(startOf(store, "clip-audio")).toBe(314);
  });

  it("pressing an unselected clip with the mouse and dragging selects it", () => {
    const { wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const audio = el(container, "clip-audio");
    fireEvent.pointerDown(audio, { ...mouse, clientX: 300 });
    fireEvent.pointerMove(audio, { ...mouse, clientX: 340 });
    fireEvent.pointerUp(audio, { ...mouse, clientX: 340 });
    expect(editorStore.getState().selectedClipIds).toEqual(["clip-audio"]);
  });

  it("a plain click (no drag) still just toggles the selection and moves nothing", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const before = store.getProject();
    const audio = el(container, "clip-audio");
    fireEvent.pointerDown(audio, { ...mouse, clientX: 300 });
    fireEvent.pointerUp(audio, { ...mouse, clientX: 301 }); // inside the slop
    fireEvent.click(audio);
    expect(editorStore.getState().selectedClipIds).toContain("clip-audio");
    expect(store.getProject()).toBe(before);
  });

  it("the click that ends a real drag does not also toggle the selection", () => {
    const { wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const audio = el(container, "clip-audio");
    fireEvent.pointerDown(audio, { ...mouse, clientX: 300 });
    fireEvent.pointerMove(audio, { ...mouse, clientX: 380 });
    fireEvent.pointerUp(audio, { ...mouse, clientX: 380 });
    fireEvent.click(audio); // what a browser sends right after the release
    expect(editorStore.getState().selectedClipIds).toEqual(["clip-audio"]); // not toggled off
  });

  it("a cancelled drag changes nothing", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const before = store.getProject();
    const audio = el(container, "clip-audio");
    fireEvent.pointerDown(audio, { ...mouse, clientX: 300 });
    fireEvent.pointerMove(audio, { ...mouse, clientX: 420 });
    fireEvent.pointerCancel(audio, mouse);
    expect(store.getProject()).toBe(before);
    expect(movePreviewStore.getState().id).toBeNull();
  });

  it("on the main track with the magnet on, dragging over a neighbour re-orders; a marker shows where it will drop", () => {
    prefsStore.setState((p) => ({ ...p, magnet: true }));
    const { store, wrap } = makeHarness();
    store.execute(addClipFromAsset("asset-moraine", "clip-2")); // after clip-main, from 1678
    const { container } = render(wrap(ui));
    const second = el(container, "clip-2");
    const ppf = parseFloat(second.style.width) / 1678;
    fireEvent.pointerDown(second, { ...mouse, clientX: 1000 });
    fireEvent.pointerMove(second, { ...mouse, clientX: 1000 - 1700 * ppf }); // far enough that its middle is before clip-main's middle
    expect(container.querySelector(".ve-move-marker")).not.toBeNull();
    fireEvent.pointerUp(second, { ...mouse, clientX: 1000 - 1700 * ppf });
    expect(container.querySelector(".ve-move-marker")).toBeNull();
    expect(startOf(store, "clip-2")).toBe(0);
    expect(startOf(store, "clip-main")).toBe(1678);
    store.undo();
    expect(startOf(store, "clip-2")).toBe(1678);
  });

  it("TOUCH: a quick swipe is left to scroll the timeline and moves nothing", () => {
    vi.useFakeTimers();
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const before = store.getProject();
    const audio = el(container, "clip-audio");
    fireEvent.pointerDown(audio, { ...touch, clientX: 300, clientY: 100 });
    fireEvent.pointerMove(audio, { ...touch, clientX: 340, clientY: 100 }); // moved before the hold: a scroll
    act(() => void vi.advanceTimersByTime(LONG_PRESS_MS + 50));
    fireEvent.pointerMove(audio, { ...touch, clientX: 400, clientY: 100 });
    fireEvent.pointerUp(audio, { ...touch, clientX: 400, clientY: 100 });
    expect(store.getProject()).toBe(before);
    expect(editorStore.getState().selectedClipIds).toEqual(["clip-main"]); // not picked up
  });

  it("TOUCH: press and hold picks the clip up (and selects it); then dragging moves it", () => {
    vi.useFakeTimers();
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const audio = el(container, "clip-audio");
    const ppf = ppfOf(container);
    fireEvent.pointerDown(audio, { ...touch, clientX: 300, clientY: 100 });
    act(() => void vi.advanceTimersByTime(LONG_PRESS_MS + 20));
    expect(editorStore.getState().selectedClipIds).toEqual(["clip-audio"]); // picked up = selected
    fireEvent.pointerMove(audio, { ...touch, clientX: 300 + 60 * ppf, clientY: 100 });
    fireEvent.pointerUp(audio, { ...touch, clientX: 300 + 60 * ppf, clientY: 100 });
    expect(startOf(store, "clip-audio")).toBe(374);
    store.undo();
    expect(startOf(store, "clip-audio")).toBe(314);
  });

  it("TOUCH: lifting before the hold is up is just a tap", () => {
    vi.useFakeTimers();
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const before = store.getProject();
    const audio = el(container, "clip-audio");
    fireEvent.pointerDown(audio, { ...touch, clientX: 300, clientY: 100 });
    act(() => void vi.advanceTimersByTime(LONG_PRESS_MS - 100));
    fireEvent.pointerUp(audio, { ...touch, clientX: 300, clientY: 100 });
    act(() => void vi.advanceTimersByTime(500)); // the timer must have been cancelled: nothing gets picked up late
    expect(store.getProject()).toBe(before);
    expect(movePreviewStore.getState().id).toBeNull();
  });
});

const OV = "track-overlay-1";
const trackOf = (store: ReturnType<typeof makeHarness>["store"], id: string) =>
  store.getProject().clips.find((c) => c.id === id)!.trackId;
const top = (e: HTMLElement) => parseFloat(e.style.top);

describe.each([
  ["desktop", <Timeline key="d" />],
  ["phone", <MobileTimeline key="m" onAdd={() => {}} />],
])("%s timeline — dragging between tracks", (_name, ui) => {
  it("dragging a picture clip up onto the overlay track draws it in that row, and drops it there (one undo step)", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const main = el(container, "clip-main");
    const mainTop = top(main); // the overlay row is the one above: 55 px higher
    fireEvent.pointerDown(main, { ...mouse, clientX: 300, clientY: 300 });
    fireEvent.pointerMove(main, { ...mouse, clientX: 300, clientY: 300 - 60 });
    expect(top(el(container, "clip-main"))).toBe(mainTop - 55); // drawn in the overlay row while dragging
    expect(trackOf(store, "clip-main")).toBe("track-main"); // the project has not changed yet
    fireEvent.pointerUp(main, { ...mouse, clientX: 300, clientY: 240 });
    expect(trackOf(store, "clip-main")).toBe(OV);
    store.undo();
    expect(trackOf(store, "clip-main")).toBe("track-main");
  });

  it("a track that cannot hold the clip refuses it: sound cannot go on a picture track", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const audio = el(container, "clip-audio");
    const audioTop = top(audio);
    fireEvent.pointerDown(audio, { ...mouse, clientX: 300, clientY: 400 });
    fireEvent.pointerMove(audio, { ...mouse, clientX: 300, clientY: 400 - 70 }); // over the main row
    expect(top(el(container, "clip-audio"))).toBe(audioTop); // it stays in its own row
    fireEvent.pointerUp(audio, { ...mouse, clientX: 300, clientY: 330 });
    expect(trackOf(store, "clip-audio")).toBe("track-audio-1");
  });

  it("magnet on: a clip leaving the main track closes the gap it leaves", () => {
    prefsStore.setState((p) => ({ ...p, magnet: true }));
    const { store, wrap } = makeHarness();
    store.execute(addClipFromAsset("asset-moraine", "clip-2")); // after clip-main, from 1678
    const { container } = render(wrap(ui));
    const main = el(container, "clip-main");
    fireEvent.pointerDown(main, { ...mouse, clientX: 300, clientY: 300 });
    fireEvent.pointerMove(main, { ...mouse, clientX: 300, clientY: 240 });
    fireEvent.pointerUp(main, { ...mouse, clientX: 300, clientY: 240 });
    expect(trackOf(store, "clip-main")).toBe(OV);
    expect(startOf(store, "clip-2")).toBe(0); // pulled left by clip-main's length
    store.undo();
    expect(startOf(store, "clip-2")).toBe(1678);
  });

  it("magnet on: a clip arriving on the main track is dropped between its clips, with the marker on that track", () => {
    prefsStore.setState((p) => ({ ...p, magnet: true }));
    const { store, wrap } = makeHarness();
    store.execute(moveClip("clip-main", 0, false, OV)); // the picture goes up to the overlay …
    store.execute(addClipFromAsset("asset-moraine", "clip-2")); // … and another one is on the main track (0–1678)
    const { container } = render(wrap(ui));
    const up = el(container, "clip-main");
    fireEvent.pointerDown(up, { ...mouse, clientX: 300, clientY: 200 });
    fireEvent.pointerMove(up, { ...mouse, clientX: 300, clientY: 260 }); // down onto the main row
    expect(container.querySelector(".ve-move-marker")).not.toBeNull();
    fireEvent.pointerUp(up, { ...mouse, clientX: 300, clientY: 260 });
    expect(trackOf(store, "clip-main")).toBe("track-main");
    expect(startOf(store, "clip-main")).toBe(0);
    expect(startOf(store, "clip-2")).toBe(1678); // made room
  });
});
