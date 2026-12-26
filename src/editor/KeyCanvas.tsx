import type { Motion } from "../model/motion";
import { filterOf } from "../model/filters";
import { effectAmounts } from "../model/effects";
import { useEffect, useRef } from "react";
import { createGrader } from "../export/grade";
import { NO_ADJUST } from "../model/look";
import type { Clip } from "../model/types";

let grader: ReturnType<typeof createGrader> | undefined; // one GPU context for the whole preview

/** Green screen and effects in the preview: redraws the sibling video or image through the shader. */
export function KeyCanvas({ clip, motion }: { clip: Clip; motion?: Motion }) {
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
        const keyed = (grader ??= createGrader())(
          source,
          w,
          h,
          NO_ADJUST,
          clip.chroma,
          effectAmounts(clip),
          video ? source.currentTime : performance.now() / 1000, // stills animate too
          filterOf(clip),
          motion,
        );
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
  }, [clip, motion]);
  return <canvas ref={ref} className="ve-keyed" />;
}
