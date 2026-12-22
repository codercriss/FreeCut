import { useEffect } from "react";
import { useProjectStore } from "../../store/ProjectContext";
import { reducedMotion, springCurve } from "../../ui/spring";

const clips = () => [...document.querySelectorAll<HTMLElement>("[data-clip-id]")];
const boxOf = (el: HTMLElement) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth });

/**
 * After an edit, clips spring from where they were to where they are now, and new ones pop in. Positions are read when
 * the project changes (before React redraws) and again on the next frame.
 */
export function useClipMotion() {
  const store = useProjectStore();
  useEffect(() => {
    let project = store.getProject();
    let frame = 0;
    return store.subscribe(() => {
      const next = store.getProject();
      if (next.clips === project.clips && next.tracks === project.tracks) return;
      project = next;
      if (reducedMotion()) return;
      const before = new Map(clips().map((el) => [el.dataset.clipId, boxOf(el)]));
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const curve = springCurve();
        for (const el of clips()) {
          if (!el.animate || el.classList.contains("moving")) continue;
          const was = before.get(el.dataset.clipId);
          const now = boxOf(el);
          const dx = was ? was.x - now.x : 0;
          const dy = was ? was.y - now.y : 0;
          const scale = was && now.w ? was.w / now.w : 0.8;
          if (was && !dx && !dy && Math.abs(scale - 1) < 0.01) continue;
          el.animate(
            curve.map((p) => ({
              transformOrigin: was ? "left center" : "center",
              transform: `translate(${dx * (1 - p)}px, ${dy * (1 - p)}px) scaleX(${scale + (1 - scale) * p})`,
              opacity: was ? 1 : Math.min(1, p),
            })),
            { duration: 500 },
          );
        }
      });
    });
  }, [store]);
}
