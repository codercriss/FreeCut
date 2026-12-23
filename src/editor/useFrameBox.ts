import { useCallback, useRef, useState, type CSSProperties } from "react";

/** The project-shaped rectangle centred in the preview, so what you see is what exports. */
export function useFrameBox(ratio: number) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el || typeof ResizeObserver === "undefined") return;
    observer.current = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    observer.current.observe(el);
  }, []);
  const width = Math.min(size.w, size.h * ratio);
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
