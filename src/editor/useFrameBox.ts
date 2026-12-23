import { useCallback, useRef, useState, type CSSProperties } from "react";

/**
 * Width of the project frame inside the preview. `share` is how much of the frame's width holds anything to see (1 for
 * a picture as wide as the frame). A narrower picture lets the frame grow to the full height, its black sides running
 * past the edges, so nothing visible is ever cut off.
 */
export const frameWidth = (boxW: number, boxH: number, ratio: number, share: number): number =>
  Math.min(boxH * ratio, boxW / share);

/** The project-shaped rectangle centred in the preview, so what you see is what exports. */
export function useFrameBox(ratio: number, share: number) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el || typeof ResizeObserver === "undefined") return;
    observer.current = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    observer.current.observe(el);
  }, []);
  const width = frameWidth(size.w, size.h, ratio, share);
  const style: CSSProperties = width
    ? {
        width,
        height: width / ratio,
        left: (size.w - width) / 2,
        top: (size.h - width / ratio) / 2,
      }
    : { inset: 0 };
  return { ref, style };
}
