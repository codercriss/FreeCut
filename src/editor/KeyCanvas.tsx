import { drawClip } from "../export/drawClip";
import type { Motion } from "../model/motion";
import { useEffect, useRef } from "react";
import { createGrader } from "../export/grade";
import { NO_ADJUST } from "../model/look";
import type { Clip } from "../model/types";

let grader: ReturnType<typeof createGrader> | undefined; // one GPU context for the whole preview

/** Green screen and effects in the preview: redraws the sibling video or image through the shader. */
// The longest side the preview shades. It steps down, and stays down, when frames keep arriving late.
let cap = 720;
let late = 0;
let small: HTMLCanvasElement | undefined;

export function KeyCanvas({ clip, motion }: { clip: Clip; motion?: Motion }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let frame = 0;
    let last = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const now = performance.now();
      const gap = last ? now - last : 0;
      last = now;
      late = gap > 45 && gap < 500 ? late + 1 : Math.max(0, late - 1);
      if (late > 20 && cap > 360) {
        cap = Math.round(cap * 0.75);
        late = 0;
      }
      const out = ref.current;
      // the video first: its poster image sits before it, and shading that would freeze the picture
      const clipVideo = out?.parentElement?.querySelector("video");
      const source =
        clipVideo && clipVideo.readyState >= 2
          ? clipVideo
          : (out?.parentElement?.querySelector("img") ?? clipVideo);
      if (!out || !source) return;
      const video = source instanceof HTMLVideoElement;
      if (video && source.readyState < 2) return;
      const fullW = video ? source.videoWidth : source.naturalWidth;
      const fullH = video ? source.videoHeight : source.naturalHeight;
      if (!fullW || !fullH) return;
      const k = Math.min(1, cap / Math.max(fullW, fullH));
      const w = Math.round(fullW * k);
      const h = Math.round(fullH * k);
      let picture: CanvasImageSource = source;
      if (k < 1) {
        small ??= document.createElement("canvas");
        if (small.width !== w || small.height !== h) Object.assign(small, { width: w, height: h });
        const s = small.getContext("2d")!;
        s.clearRect(0, 0, w, h);
        s.drawImage(source, 0, 0, w, h);
        picture = small;
      }
      try {
        const keyed = drawClip(
          (grader ??= createGrader()),
          picture,
          w,
          h,
          clip,
          NO_ADJUST,
          video ? source.currentTime : performance.now() / 1000, // stills animate too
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
