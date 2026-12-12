import type { PointerEvent } from "react";
import { useRef } from "react";
import { useControls } from "../../engine/playback";
import { trimBounds, type TrimBounds, type TrimEdge } from "../../model/trim";
import type { Clip } from "../../model/types";
import { trimClip } from "../../store/commands";
import { prefsStore } from "../../store/prefsStore";
import { useProjectStore } from "../../store/ProjectContext";
import { makeSnapper, showSnap, type Snapper } from "./snapping";
import { IDLE, trimPreviewStore } from "./trimPreview";

interface Drag {
  edge: TrimEdge;
  x0: number;
  bounds: TrimBounds;
  ripple: boolean;
  d: number;
  snap: Snapper;
  touch: boolean;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * The two grips on a SELECTED clip: drag the left one to cut from the front, the right one to change where it ends.
 * While dragging only the preview changes; lifting the finger commits ONE `trimClip` (one undo step). Playback is
 * paused when a drag starts. The allowed range comes from `trimBounds`, the same rules the command enforces.
 */
export function TrimHandles({ clip, pxPerFrame }: { clip: Clip; pxPerFrame: number }) {
  const store = useProjectStore();
  const controls = useControls();
  const drag = useRef<Drag | null>(null);

  /** Frames the edge has moved: where the pointer is, caught by a snap point if one is near, then limited to the rules. */
  const deltaOf = (e: PointerEvent, g: Drag) => {
    const raw = Math.round((e.clientX - g.x0) / pxPerFrame);
    const edge = (g.edge === "end" ? clip.start + clip.duration : clip.start) + raw;
    const snapped = g.snap([edge]);
    const d = clamp(raw + snapped.delta, g.bounds.min, g.bounds.max);
    showSnap(snapped.point !== null && d === raw + snapped.delta ? snapped.point : null, g.touch);
    return d;
  };

  const down = (edge: TrimEdge) => (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation(); // do not also select / deselect the clip
    e.preventDefault(); // and do not start a scroll or a text selection
    const project = store.getProject();
    const ripple = prefsStore.getState().magnet;
    const bounds = trimBounds(project, clip.id, edge, ripple);
    if (!bounds) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId); // keep receiving moves even if the finger leaves the grip
    } catch {
      /* not every environment supports capture */
    }
    controls.pause();
    const track = project.tracks.find((t) => t.id === clip.trackId);
    const asset = project.assets.find((a) => a.id === clip.assetId);
    drag.current = {
      edge,
      x0: e.clientX,
      bounds,
      ripple,
      d: 0,
      // a ripple trim moves everything after it, so only the playhead is worth snapping to
      snap: makeSnapper(
        project,
        new Set([clip.id]),
        controls.liveFrame(),
        pxPerFrame,
        ripple && track?.kind === "main",
      ),
      touch: e.pointerType !== "mouse",
    };
    trimPreviewStore.setState({
      id: clip.id,
      edge,
      d: 0,
      rip: ripple && track?.kind === "main",
      still: asset?.kind === "image",
    });
  };

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g) return;
    const d = deltaOf(e, g);
    if (d === g.d) return;
    g.d = d;
    trimPreviewStore.setState((s) => ({ ...s, d }));
  };

  const up = (e: PointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g) return;
    drag.current = null;
    const d = deltaOf(e, g);
    trimPreviewStore.setState(IDLE);
    showSnap(null, false);
    if (d !== 0) store.execute(trimClip(clip.id, g.edge, d, g.ripple));
  };

  const cancel = () => {
    if (!drag.current) return;
    drag.current = null;
    trimPreviewStore.setState(IDLE);
    showSnap(null, false);
  };

  const common = {
    onPointerMove: move,
    onPointerUp: up,
    onPointerCancel: cancel,
    onClick: (e: { stopPropagation: () => void }) => e.stopPropagation(),
  };
  return (
    <>
      <div
        className="ve-trim ve-trim-l"
        data-trim="start"
        aria-label="Trim start"
        onPointerDown={down("start")}
        {...common}
      />
      <div
        className="ve-trim ve-trim-r"
        data-trim="end"
        aria-label="Trim end"
        onPointerDown={down("end")}
        {...common}
      />
    </>
  );
}
