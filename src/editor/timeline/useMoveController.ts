import type { PointerEvent } from "react";
import { useCallback, useEffect, useRef } from "react";
import { useControls } from "../../engine/playback";
import { moveTarget } from "../../model/move";
import type { Clip, Id, Project } from "../../model/types";
import { moveClip } from "../../store/commands";
import { editorStore, setSelection } from "../../store/editorStore";
import { prefsStore } from "../../store/prefsStore";
import { useProjectStore } from "../../store/ProjectContext";
import { DESKTOP_METRICS, type TrackRow } from "./geometry";
import { MOVE_IDLE, movePreviewStore } from "./movePreview";
import { makeSnapper, showSnap, type Snapper } from "./snapping";

/** A finger must rest this long on a clip before a drag moves it (until then a swipe scrolls the timeline). */
export const LONG_PRESS_MS = 380;
/** A mouse must travel this far before a press becomes a drag (until then it is a click). */
const MOUSE_SLOP = 4;
/** A finger that travels this far before the hold is up is scrolling, not moving a clip. */
const TOUCH_SLOP = 8;

interface Drag {
  id: Id;
  pointerId: number;
  el: HTMLElement;
  touch: boolean;
  x0: number;
  y0: number;
  armed: boolean; // mouse: from the start; touch: after the long press
  moved: boolean;
  desired: number;
  /** The track the pointer is over (vertically), once the clip has been dragged up or down. */
  overTrack: Id | null;
  startFrame: number;
  ripple: boolean;
  project: Project;
  /** Auto snapping for this drag (does nothing when the toggle is off). */
  snap: Snapper;
  timer: number | undefined;
  unblock: (() => void) | undefined;
}

/**
 * Drag a clip along its track. One controller for the whole timeline; `bind(clip)` gives each clip its handlers.
 *
 *  - MOUSE: press and drag (after a few pixels it is a drag, not a click); pressing an unselected clip selects it.
 *  - TOUCH: press and HOLD (about 0.4 s, the clip is selected and a little buzz is given where supported), then drag.
 *    A quicker swipe is left alone, so the phone timeline still scrolls. Once the hold is up, scrolling is blocked
 *    for the rest of the touch so the clip moves instead.
 *  - While dragging only a preview changes; lifting commits ONE `moveClip` (one undo step); playback is paused.
 *  - A real drag swallows the click that follows it, so it does not also toggle the selection.
 */
export function useMoveController(pxPerFrame: number | undefined, rows: TrackRow[] = []) {
  const store = useProjectStore();
  const controls = useControls();
  const g = useRef<Drag | null>(null);
  const swallow = useRef(false);

  const end = useCallback(() => {
    const d = g.current;
    if (d) {
      window.clearTimeout(d.timer);
      d.unblock?.();
    }
    g.current = null;
    movePreviewStore.setState(MOVE_IDLE);
    showSnap(null, false);
  }, []);

  useEffect(() => end, [end]); // if the timeline goes away mid-drag

  /**
   * The rows a clip can be dragged between. The phone hides an overlay track until it holds something; such a track
   * counts as a row just above the top one, so dragging up into that space sends the clip there (the row appears for
   * real once it holds a clip).
   */
  const layoutFor = (project: Project): TrackRow[] => {
    if (rows.length === 0) return rows;
    const hidden = project.tracks.filter(
      (t) => t.kind === "overlay" && !rows.some((r) => r.track.id === t.id),
    );
    if (hidden.length === 0) return rows;
    const m = DESKTOP_METRICS.rows.overlay;
    let y = rows[0].top;
    const extra = [...hidden].reverse().map((track) => {
      y -= m.height;
      return {
        track,
        top: y,
        height: m.height,
        clipTop: y + m.clipInsetTop,
        clipHeight: m.clipHeight,
      };
    });
    return [...extra.reverse(), ...rows];
  };

  /** The row whose band the dragged clip's middle is in; above / below every row = the nearest one. */
  const rowAt = (all: TrackRow[], y: number): TrackRow | undefined => {
    if (all.length === 0) return undefined;
    return (
      all.find((r) => y >= r.top && y < r.top + r.height) ??
      (y < all[0].top ? all[0] : all[all.length - 1])
    );
  };

  const show = (d: Drag) => {
    let t = moveTarget(d.project, d.id, d.desired, d.ripple, d.overTrack ?? undefined);
    if (!t) return;
    // Auto snapping: only where the position is free (a re-order on the magnet main track has fixed slots). Either end
    // of the clip may catch on the playhead, frame 0 or another clip's edge — but only if it can really land there.
    let snappedTo: number | null = null;
    const clip = d.project.clips.find((c) => c.id === d.id);
    if (t.mode === "free" && clip) {
      const r = d.snap([d.desired, d.desired + clip.duration]);
      if (r.point !== null) {
        const wanted = Math.max(0, d.desired + r.delta);
        const t2 = moveTarget(d.project, d.id, wanted, d.ripple, d.overTrack ?? undefined);
        if (t2 && t2.mode === "free" && t2.start === wanted) {
          t = t2;
          d.desired = wanted;
          snappedTo = r.point;
        }
      }
    }
    showSnap(snappedTo, d.touch);
    const row = layoutFor(d.project).find((r) => r.track.id === t.trackId);
    movePreviewStore.setState({
      id: d.id,
      start: t.shown,
      indicator: t.indicator,
      trackId: t.trackId,
      top: row ? row.clipTop : null,
    });
  };

  const arm = (d: Drag) => {
    d.armed = true;
    if (!editorStore.getState().selectedClipIds.includes(d.id)) setSelection([d.id]);
    controls.pause();
    try {
      navigator.vibrate?.(8);
    } catch {
      /* no haptics here */
    }
    if (d.touch) {
      // after the hold, a touch-move must move the clip, not scroll the timeline
      const block = (ev: TouchEvent) => {
        if (ev.cancelable) ev.preventDefault();
      };
      document.addEventListener("touchmove", block, { passive: false });
      d.unblock = () => document.removeEventListener("touchmove", block);
      try {
        d.el.setPointerCapture(d.pointerId);
      } catch {
        /* not supported everywhere */
      }
    }
    show(d);
  };

  const bind = (clip: Clip) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (!pxPerFrame || g.current) return;
      const touch = e.pointerType !== "mouse";
      if (!touch && e.button !== 0) return;
      const project = store.getProject();
      const d: Drag = {
        id: clip.id,
        pointerId: e.pointerId,
        el: e.currentTarget,
        touch,
        x0: e.clientX,
        y0: e.clientY,
        armed: !touch,
        moved: false,
        desired: clip.start,
        overTrack: null,
        startFrame: clip.start,
        ripple: prefsStore.getState().magnet,
        project,
        snap: makeSnapper(project, new Set([clip.id]), controls.liveFrame(), pxPerFrame),
        timer: undefined,
        unblock: undefined,
      };
      g.current = d;
      if (touch) d.timer = window.setTimeout(() => g.current === d && arm(d), LONG_PRESS_MS);
      else {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* not supported everywhere */
        }
      }
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = g.current;
      if (!d || d.pointerId !== e.pointerId || !pxPerFrame) return;
      const dx = e.clientX - d.x0;
      const dy = e.clientY - d.y0;
      if (!d.armed) {
        // a finger that moves before the hold is up is scrolling the timeline: let it
        if (Math.abs(dx) > TOUCH_SLOP || Math.abs(dy) > TOUCH_SLOP) end();
        return;
      }
      if (!d.moved) {
        if (!d.touch && Math.hypot(dx, dy) < MOUSE_SLOP) return;
        d.moved = true;
        if (!d.touch) {
          if (!editorStore.getState().selectedClipIds.includes(d.id)) setSelection([d.id]);
          controls.pause();
        }
      }
      d.desired = Math.max(0, d.startFrame + Math.round(dx / pxPerFrame));
      // which track is the clip over? its own row's middle, moved by how far the pointer has gone up or down
      const all = layoutFor(d.project);
      const own = all.find(
        (r) => r.track.id === d.project.clips.find((c) => c.id === d.id)?.trackId,
      );
      d.overTrack = own
        ? (rowAt(all, own.clipTop + own.clipHeight / 2 + dy)?.track.id ?? null)
        : null;
      show(d);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const d = g.current;
      if (!d || d.pointerId !== e.pointerId) return;
      const commit = d.armed && d.moved;
      const { id, desired, ripple, overTrack } = d;
      end();
      if (commit) {
        swallow.current = true;
        window.setTimeout(() => (swallow.current = false), 0); // only the click that follows this very release
        store.execute(moveClip(id, desired, ripple, overTrack ?? undefined));
      }
    },
    onPointerCancel: () => end(),
  });

  /** Wrap a clip's click so the click that ends a real drag is ignored. */
  const guardClick =
    <E>(click: (e: E) => void) =>
    (e: E) => {
      if (!swallow.current) click(e);
    };

  return { bind, guardClick };
}
