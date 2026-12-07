// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { addClipFromAsset } from "../../store/commands";
import { editorStore, setSelection } from "../../store/editorStore";
import { prefsStore } from "../../store/prefsStore";
import { clip, makeHarness } from "../../test/harness";
import { MobileTimeline } from "./MobileTimeline";
import { Timeline } from "./Timeline";

beforeEach(() => {
  setSelection(["clip-main"]); // the harness playhead starts at frame 165, inside clip-main
  prefsStore.setState({ magnet: false, snap: true, link: false, axis: false });
});

const split = () => screen.getByRole("button", { name: "Split" }) as HTMLButtonElement;
const del = () => screen.getByRole("button", { name: "Delete" }) as HTMLButtonElement;

describe.each([
  ["desktop", <Timeline key="d" />],
  ["phone", <MobileTimeline key="m" onAdd={() => {}} />],
])("%s timeline — Split and Delete", (_name, ui) => {
  it("Split cuts the selected clip at the playhead, in one undo step", () => {
    const { store, wrap } = makeHarness();
    render(wrap(ui));
    expect(split().disabled).toBe(false);
    fireEvent.click(split());
    const clips = store.getProject().clips;
    expect(clips).toHaveLength(3);
    expect(clip(store).duration).toBe(165);
    const second = clips.find((c) => c.id !== "clip-main" && c.id !== "clip-audio")!;
    expect([second.start, second.sourceIn, second.duration]).toEqual([165, 165, 1678 - 165]);
    expect(editorStore.getState().selectedClipIds).toEqual(["clip-main"]); // selection stays on the first piece
    store.undo();
    expect(store.getProject().clips).toHaveLength(2);
    expect(clip(store).duration).toBe(1678);
  });

  it("Split is greyed out when the playhead is not inside the selected clip", () => {
    const { store, wrap } = makeHarness();
    setSelection(["clip-audio"]); // starts at frame 314; the playhead is at 165
    render(wrap(ui));
    expect(split().disabled).toBe(true);
    fireEvent.click(split());
    expect(store.getProject().clips).toHaveLength(2);
  });

  it("Delete is greyed out with nothing selected, and removes the selected clip otherwise", () => {
    const { store, wrap } = makeHarness();
    setSelection([]);
    const { rerender } = render(wrap(ui));
    expect(del().disabled).toBe(true);
    setSelection(["clip-audio"]);
    rerender(wrap(ui));
    expect(del().disabled).toBe(false);
    fireEvent.click(del());
    expect(store.getProject().clips.map((c) => c.id)).toEqual(["clip-main"]);
    expect(editorStore.getState().selectedClipIds).toEqual([]);
    store.undo();
    expect(store.getProject().clips).toHaveLength(2);
  });

  it("Delete closes the gap on the main track only when the magnet is on", () => {
    for (const magnet of [false, true]) {
      const { store, wrap } = makeHarness();
      store.execute(addClipFromAsset("asset-moraine", "clip-2")); // after clip-main, from 1678
      prefsStore.setState((p) => ({ ...p, magnet }));
      setSelection(["clip-main"]);
      const { unmount } = render(wrap(ui));
      fireEvent.click(del());
      expect(store.getProject().clips.find((c) => c.id === "clip-2")!.start).toBe(
        magnet ? 0 : 1678,
      );
      unmount();
    }
  });
});

describe("keys", () => {
  it("S splits and Delete removes, but not while typing in a field", () => {
    const { store, wrap } = makeHarness();
    render(
      wrap(
        <>
          <Timeline />
          <input data-testid="field" />
        </>,
      ),
    );
    const field = screen.getByTestId("field");
    fireEvent.keyDown(field, { key: "s" });
    fireEvent.keyDown(field, { key: "Delete" });
    expect(store.getProject().clips).toHaveLength(2); // typing: ignored

    fireEvent.keyDown(window, { key: "s" });
    expect(store.getProject().clips).toHaveLength(3);
    fireEvent.keyDown(window, { key: "Delete" });
    expect(store.getProject().clips.some((c) => c.id === "clip-main")).toBe(false);

    fireEvent.keyDown(window, { key: "s", ctrlKey: true }); // Ctrl+S is not ours
    expect(store.getProject().clips).toHaveLength(2);
  });
});
