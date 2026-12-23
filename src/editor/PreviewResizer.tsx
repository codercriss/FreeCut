import { useCallback, useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";

const KEY = "ve:preview-height";
const MIN = 110;

export const clampHeight = (h: number, max: number): number =>
  Math.round(Math.max(MIN, Math.min(h, Math.max(MIN, max))));

/**
 * The grip under the player (phone): drag to give the preview or the panels below more room. Double-tap resets. It
 * sits outside the lower area, so it stays usable while the media or edit panel is open.
 */
export function PreviewResizer() {
  const grip = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; height: number; max: number } | null>(null);
  const app = useCallback(() => grip.current?.closest<HTMLElement>(".ve-app"), []);

  const measure = () => {
    const video = app()?.querySelector<HTMLElement>(".ve-mob-video");
    const lower = app()?.querySelector<HTMLElement>(".ve-mob-lower");
    if (!video || !lower) return null;
    // the lower area always keeps room for the timeline and the bottom bar
    return { height: video.offsetHeight, max: video.offsetHeight + lower.offsetHeight - 200 };
  };

  const set = useCallback(
    (h: number | null) => {
      const el = app();
      if (!el) return;
      el.classList.toggle("ve-resized", h !== null);
      if (h !== null) el.style.setProperty("--ve-preview", `${h}px`);
      try {
        if (h === null) localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, String(h));
      } catch {
        // private mode: the size just isn't remembered
      }
    },
    [app],
  );

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(KEY));
      if (saved >= MIN) set(saved);
    } catch {
      // nothing saved
    }
  }, [set]);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    const size = measure();
    if (!size) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { y: e.clientY, ...size };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (d) set(clampHeight(d.height + e.clientY - d.y, d.max));
  };
  const end = () => (drag.current = null);
  const key = (e: KeyboardEvent) => {
    const step = e.key === "ArrowUp" ? -20 : e.key === "ArrowDown" ? 20 : 0;
    const size = step ? measure() : null;
    if (size) set(clampHeight(size.height + step, size.max));
  };

  return (
    <div
      ref={grip}
      className="ve-mob-grip"
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize preview"
      tabIndex={0}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={() => set(null)}
      onKeyDown={key}
    />
  );
}
