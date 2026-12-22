import { useEffect } from "react";
import { useControls } from "../../engine/playback";
import { useStore } from "../../store/createStore";
import { prefsStore } from "../../store/prefsStore";
import type { TimeScale } from "./geometry";

/** Preview axis (mouse): hovering the timeline shows that frame; leaving puts the playhead back. A click keeps it. */
export function AxisPreview({ scale }: { scale: TimeScale }) {
  const controls = useControls();
  const on = useStore(prefsStore, (p) => p.axis);
  useEffect(() => {
    const canvas = document.querySelector<HTMLElement>(".ve-tl-canvas");
    if (!on || !canvas) return;
    let back: number | null = null;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.buttons !== 0) return;
      back ??= controls.liveFrame();
      const x = e.clientX - canvas.getBoundingClientRect().left - scale.frameToX(0);
      controls.seek(Math.max(0, Math.round(x / (scale.frameToX(1) - scale.frameToX(0)))));
    };
    const keep = () => (back = null);
    const leave = () => {
      if (back !== null) controls.seek(back);
      back = null;
    };
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerdown", keep);
    canvas.addEventListener("pointerleave", leave);
    return () => {
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerdown", keep);
      canvas.removeEventListener("pointerleave", leave);
    };
  }, [on, scale, controls]);
  return null;
}
