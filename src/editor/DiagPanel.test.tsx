// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { diagStore, resetDiag, setDiagProbe } from "../engine/diag";
import { DiagPanel } from "./DiagPanel";

afterEach(() => resetDiag());

describe("DiagPanel", () => {
  it("draws nothing while diagnostics are off", () => {
    render(<DiagPanel />);
    expect(screen.queryByTestId("diag-panel")).toBeNull();
  });

  it("shows the live lines once switched on, and hides again when switched off", () => {
    setDiagProbe("play", () => "paused · clock idle");
    render(<DiagPanel />);
    act(() => diagStore.setState({ on: true }));
    expect(screen.getByTestId("diag-panel").textContent).toContain("paused · clock idle");
    act(() => diagStore.setState({ on: false }));
    expect(screen.queryByTestId("diag-panel")).toBeNull();
  });
});
