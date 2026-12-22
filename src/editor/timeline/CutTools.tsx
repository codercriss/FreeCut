import { ChevronsLeft, ChevronsRight, MoveLeft, MoveRight, Slice } from "lucide-react";
import { useEffect, useState } from "react";
import { useControls } from "../../engine/playback";
import { newId } from "../../media/classify";
import { batch, slideClip, slipClip, splitClip } from "../../store/commands";
import { useStore } from "../../store/createStore";
import { editorStore } from "../../store/editorStore";
import { withPartners } from "../../store/linkage";
import { prefsStore } from "../../store/prefsStore";
import { useProject, useProjectStore } from "../../store/ProjectContext";
import { flash } from "../../ui/flash";
import { isTyping } from "../shortcuts";

/** How far one tap of a slip button moves, in frames. */
const SLIP = 10;

/** Razor (tap a clip to cut it there, key B) and slip (change which part of the file a clip shows). */
export function CutTools({ size }: { size: number }) {
  const store = useProjectStore();
  const controls = useControls();
  const [razor, setRazor] = useState(false);
  const selected = useStore(editorStore, (s) => s.selectedClipIds);
  const id = selected.length === 1 ? selected[0] : "";
  const slippable = useProject((p) =>
    p.clips.some(
      (c) => c.id === id && p.assets.some((a) => a.id === c.assetId && a.kind !== "image"),
    ),
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === "b") setRazor((r) => !r);
      else if (e.key === "Escape") setRazor(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!razor) return;
    const clipUnder = (e: Event) => {
      const el = e.target as Element;
      return el.closest?.(".ve-trim") ? null : el.closest?.<HTMLElement>("[data-clip-id]");
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && clipUnder(e)) e.stopPropagation(); // no drag while cutting
    };
    const click = (e: MouseEvent) => {
      const el = clipUnder(e);
      const project = store.getProject();
      const clip = project.clips.find((c) => c.id === el?.dataset.clipId);
      if (!el || !clip) return;
      e.stopPropagation();
      e.preventDefault();
      const box = el.getBoundingClientRect();
      const at = clip.start + Math.round(((e.clientX - box.left) / box.width) * clip.duration);
      const ids = prefsStore.getState().link ? withPartners(project, [clip.id]) : [clip.id];
      controls.pause();
      const cuts = ids.map((x) => splitClip(x, at, newId("clip")));
      store.execute(cuts.length === 1 ? cuts[0] : batch("clip.split", "Split", cuts));
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("click", click, true);
    };
  }, [razor, store, controls]);

  const slip = (by: number) => {
    controls.pause();
    store.execute(slipClip(id, by));
  };

  const slide = (by: number) => {
    controls.pause();
    if (!store.execute(slideClip(id, by)))
      flash("Slide needs a touching clip on both sides, with spare footage");
  };

  return (
    <>
      <button
        className="ve-tl-btn"
        aria-label="Slide earlier"
        title="Move the clip earlier between its neighbours"
        disabled={!id}
        onClick={() => slide(-SLIP)}
      >
        <MoveLeft size={size} strokeWidth={1.8} />
      </button>
      <button
        className="ve-tl-btn"
        aria-label="Slide later"
        title="Move the clip later between its neighbours"
        disabled={!id}
        onClick={() => slide(SLIP)}
      >
        <MoveRight size={size} strokeWidth={1.8} />
      </button>
      <button
        className={`ve-tl-btn${razor ? " active" : ""}`}
        aria-label="Razor"
        aria-pressed={razor}
        title="Razor: tap a clip to cut it there (B)"
        onClick={() => {
          flash(razor ? "Razor off" : "Razor on: tap a clip to cut it");
          setRazor(!razor);
        }}
      >
        <Slice size={size} strokeWidth={1.8} />
      </button>
      <button
        className="ve-tl-btn"
        aria-label="Slip earlier"
        title="Show an earlier part of the file"
        disabled={!slippable}
        onClick={() => slip(-SLIP)}
      >
        <ChevronsLeft size={size} strokeWidth={1.8} />
      </button>
      <button
        className="ve-tl-btn"
        aria-label="Slip later"
        title="Show a later part of the file"
        disabled={!slippable}
        onClick={() => slip(SLIP)}
      >
        <ChevronsRight size={size} strokeWidth={1.8} />
      </button>
    </>
  );
}
