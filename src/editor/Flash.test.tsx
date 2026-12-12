// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prefsStore } from "../store/prefsStore";
import { makeHarness } from "../test/harness";
import { clearFlash, flash } from "../ui/flash";
import { Flash } from "./Flash";
import { Timeline } from "./timeline/Timeline";

beforeEach(() => {
  vi.useFakeTimers();
  prefsStore.setState({ magnet: true, snap: true, link: false, axis: false });
});
afterEach(() => {
  clearFlash();
  vi.useRealTimers();
});

describe("Flash", () => {
  it("shows a message for a moment, then goes away by itself", () => {
    render(<Flash />);
    expect(screen.queryByTestId("flash")).toBeNull();
    act(() => flash("hello", 1000));
    expect(screen.getByTestId("flash").textContent).toBe("hello");
    act(() => void vi.advanceTimersByTime(999));
    expect(screen.queryByTestId("flash")).not.toBeNull();
    act(() => void vi.advanceTimersByTime(2));
    expect(screen.queryByTestId("flash")).toBeNull();
  });

  it("a newer message replaces the old one and restarts the clock", () => {
    render(<Flash />);
    act(() => flash("first", 1000));
    act(() => void vi.advanceTimersByTime(800));
    act(() => flash("second", 1000));
    act(() => void vi.advanceTimersByTime(800)); // the first one's time is up, the second's is not
    expect(screen.getByTestId("flash").textContent).toBe("second");
    act(() => void vi.advanceTimersByTime(300));
    expect(screen.queryByTestId("flash")).toBeNull();
  });
});

describe("timeline toggles say what they did", () => {
  it("each toggle names itself and its new state, and the magnet explains what it means for Delete", () => {
    const { wrap } = makeHarness();
    render(
      wrap(
        <>
          <Timeline />
          <Flash />
        </>,
      ),
    );
    fireEvent.click(screen.getByTitle("Main track magnet")); // was on → off
    expect(screen.getByTestId("flash").textContent).toBe(
      "Main track magnet off: deleting a clip leaves a gap",
    );
    fireEvent.click(screen.getByTitle("Main track magnet")); // → on
    expect(screen.getByTestId("flash").textContent).toBe(
      "Main track magnet on: deleting a clip closes the gap",
    );
    fireEvent.click(screen.getByTitle("Auto snapping")); // was on → off
    expect(screen.getByTestId("flash").textContent).toBe("Auto snapping off");
    fireEvent.click(screen.getByTitle("Auto snapping")); // → on
    expect(screen.getByTestId("flash").textContent).toBe(
      "Auto snapping on: dragged edges catch on the playhead and other clips",
    );
    fireEvent.click(screen.getByTitle("Linkage"));
    expect(screen.getByTestId("flash").textContent).toBe("Linkage on");
    fireEvent.click(screen.getByTitle("Preview axis"));
    expect(screen.getByTestId("flash").textContent).toBe("Preview axis on");
  });
});
