// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeHarness } from "../test/harness";
import { LevelBars, LevelMeter } from "./LevelMeter";

const heights = (el: HTMLElement) =>
  Array.from(el.querySelectorAll("b")).map((b) => b.style.height);

describe("LevelBars", () => {
  it("draws two bars; the dark overlay's height is what is NOT filled", () => {
    render(<LevelBars left={30} right={80} />);
    expect(heights(screen.getByTestId("level-meter"))).toEqual(["70%", "20%"]);
  });
  it("keeps silly values inside the meter", () => {
    render(<LevelBars left={-20} right={400} />);
    expect(heights(screen.getByTestId("level-meter"))).toEqual(["100%", "0%"]);
    render(<LevelBars left={Number.NaN} right={Number.POSITIVE_INFINITY} />);
    expect(heights(screen.getAllByTestId("level-meter")[1])).toEqual(["100%", "100%"]); // not-a-number counts as silence
  });
  it("takes an extra class so a layout can size it", () => {
    render(<LevelBars left={0} right={0} className="ve-mob-meter" />);
    expect(screen.getByTestId("level-meter").className).toBe("ve-meter ve-mob-meter");
  });
});

describe("LevelMeter (connected)", () => {
  it("is flat while nothing is playing", () => {
    const { wrap } = makeHarness();
    render(wrap(<LevelMeter />));
    expect(heights(screen.getByTestId("level-meter"))).toEqual(["100%", "100%"]);
  });
});
