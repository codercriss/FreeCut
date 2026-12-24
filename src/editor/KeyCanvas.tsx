import { useEffect, useRef } from "react";
import { createGrader } from "../export/grade";
import { NO_ADJUST } from "../model/look";
import type { Clip } from "../model/types";

let grader: ReturnType<typeof createGrader> | undefined; // one GPU context for the whole preview

/** Green screen in the preview: redraws the sibling video or image with the key colour removed. */
export function KeyCanvas({ chroma }: { chroma: NonNullable<Clip["chroma"]> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const out = ref.current;
      const source = out?.parentElement?.querySelector<HTMLVideoElement | HTMLImageElement>(
        "video, img",
      );
      if (!out || !source) return;
      const video = source instanceof HTMLVideoElement;
      if (video && source.readyState < 2) return;
      const w = video ? source.videoWidth : source.naturalWidth;
      const h = video ? source.videoHeight : source.naturalHeight;
      if (!w || !h) return;
      try {
        const keyed = (grader ??= createGrader())(source, w, h, NO_ADJUST, chroma);
        if (out.width !== w || out.height !== h) Object.assign(out, { width: w, height: h });
        const g = out.getContext("2d")!;
        g.clearRect(0, 0, w, h);
        g.drawImage(keyed, 0, 0);
      } catch {
        cancelAnimationFrame(frame); // no WebGL: the plain picture stays
      }
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [chroma]);
  return <canvas ref={ref} className="ve-keyed" />;
}
