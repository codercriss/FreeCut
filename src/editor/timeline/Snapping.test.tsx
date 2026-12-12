// @vitest-environment jsdom
import { fireEvent, render } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { addClipFromAsset } from "../../store/commands";
import { setSelection } from "../../store/editorStore";
import { prefsStore } from "../../store/prefsStore";
import { clip, makeHarness } from "../../test/harness";
import { MobileTimeline } from "./MobileTimeline";
import { MOVE_IDLE, movePreviewStore } from "./movePreview";
import { snapStore } from "./snapping";
import { Timeline } from "./Timeline";
import { IDLE, trimPreviewStore } from "./trimPreview";

// The sample project: clip-main 0–1678 (main track), clip-audio 314–916 (audio track, 2×); the playhead is at 165.
const setPrefs = (over: Partial<{ magnet: boolean; snap: boolean }> = {}) =>
  prefsStore.setState({ magnet: false, snap: true, link: false, axis: false, ...over });

beforeEach(() => {
  setSelection(["clip-main"]);
  setPrefs();
  trimPreviewStore.setState(IDLE);
  movePreviewStore.setState(MOVE_IDLE);
  snapStore.setState({ frame: null });
});

const el = (c: HTMLElement, id: string) => c.querySelector(`[data-clip-id="${id}"]`) as HTMLElement;
const line = (c: HTMLElement) => c.querySelector('[data-testid="snap-line"]');
const mouse = { pointerId: 1, pointerType: "mouse", button: 0 };
const ppfOf = (c: HTMLElement) => parseFloat(el(c, "clip-main").style.width) / 1678;

describe.each([
  ["desktop", <Timeline key="d" />],
  ["phone", <MobileTimeline key="m" onAdd={() => {}} />],
])("%s timeline — auto snapping", (_name, ui) => {
  /** Press the end grip of clip-main and drag its end to timeline frame `to` (it starts at 1678). */
  function trimEndTo(c: HTMLElement, to: number, release = true) {
    const g = c.querySelector('[data-trim="end"]') as HTMLElement;
    const x = 500 + (to - 1678) * ppfOf(c); // measured BEFORE the preview shrinks the clip
    fireEvent.pointerDown(g, { ...mouse, clientX: 500 });
    fireEvent.pointerMove(g, { ...mouse, clientX: x });
    if (release) fireEvent.pointerUp(g, { ...mouse, clientX: x });
    return { g, x };
  }

  it("a trimmed end catches on another clip's edge that is near, and a yellow line shows it", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const { g, x } = trimEndTo(container, 926, false); // 10 frames past the audio clip's end (916)
    expect(line(container)).not.toBeNull();
    fireEvent.pointerUp(g, { ...mouse, clientX: x });
    expect(clip(store).duration).toBe(916); // exactly on it, not 926
    expect(line(container)).toBeNull(); // the line goes with the drag
  });

  it("catches on the playhead too (frame 165)", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    trimEndTo(container, 172);
    expect(clip(store).duration).toBe(165);
  });

  it("does nothing when no point is near, and draws no line", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const { g, x } = trimEndTo(container, 1200, false);
    expect(line(container)).toBeNull();
    fireEvent.pointerUp(g, { ...mouse, clientX: x });
    expect(clip(store).duration).toBe(1200);
  });

  it("does nothing at all when Auto snapping is off", () => {
    setPrefs({ snap: false });
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const { g, x } = trimEndTo(container, 926, false);
    expect(line(container)).toBeNull();
    fireEvent.pointerUp(g, { ...mouse, clientX: x });
    expect(clip(store).duration).toBe(926);
  });

  it("a trim that ripples the main track (magnet on) only snaps to the playhead, not to other clips' edges", () => {
    setPrefs({ magnet: true });
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    trimEndTo(container, 926); // near the audio clip's end (916), which is on another track and not a target now
    expect(clip(store).duration).toBe(926);
  });

  it("a moved clip's START catches on the playhead", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const audio = el(container, "clip-audio");
    const ppf = ppfOf(container);
    fireEvent.pointerDown(audio, { ...mouse, clientX: 600 });
    fireEvent.pointerMove(audio, { ...mouse, clientX: 600 + (170 - 314) * ppf }); // start at 170: 5 past the playhead
    expect(line(container)).not.toBeNull();
    fireEvent.pointerUp(audio, { ...mouse, clientX: 600 + (170 - 314) * ppf });
    expect(store.getProject().clips.find((c) => c.id === "clip-audio")!.start).toBe(165);
  });

  it("a moved clip's END catches too (here on the end of clip-main)", () => {
    const { store, wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const audio = el(container, "clip-audio");
    const ppf = ppfOf(container);
    const rawStart = 1678 - 602 + 7; // its end would be 7 frames past 1678
    fireEvent.pointerDown(audio, { ...mouse, clientX: 600 });
    fireEvent.pointerMove(audio, { ...mouse, clientX: 600 + (rawStart - 314) * ppf });
    fireEvent.pointerUp(audio, { ...mouse, clientX: 600 + (rawStart - 314) * ppf });
    expect(store.getProject().clips.find((c) => c.id === "clip-audio")!.start).toBe(1678 - 602);
  });

  it("a clip being RE-ORDERED on the magnet main track does not snap (its slots are fixed): no line", () => {
    setPrefs({ magnet: true });
    const { store, wrap } = makeHarness();
    store.execute(addClipFromAsset("asset-moraine", "clip-2")); // 1678–3356
    const { container } = render(wrap(ui));
    const second = el(container, "clip-2");
    const ppf = parseFloat(second.style.width) / 1678;
    fireEvent.pointerDown(second, { ...mouse, clientX: 1000 });
    fireEvent.pointerMove(second, { ...mouse, clientX: 1000 - 1678 * ppf });
    expect(line(container)).toBeNull();
    fireEvent.pointerCancel(second, mouse);
  });

  it("a cancelled drag leaves no line behind", () => {
    const { wrap } = makeHarness();
    const { container } = render(wrap(ui));
    const { g } = trimEndTo(container, 926, false);
    expect(line(container)).not.toBeNull();
    fireEvent.pointerCancel(g, mouse);
    expect(line(container)).toBeNull();
  });
});
