import type { PointerEvent } from "react";
import { useCallback, useEffect, useRef } from "react";
import { useControls } from "../../engine/playback";
import { moveTarget } from "../../model/move";
import type { Clip, Id, Project } from "../../model/types";
import { moveClip } from "../../store/commands";
import { editorStore, setSelection } from "../../store/editorStore";
import { prefsStore } from "../../store/prefsStore";
import { useProjectStore } from "../../store/ProjectContext";
import { MOVE_IDLE, movePreviewStore } from "./movePreview";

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
  startFrame: number;
  ripple: boolean;
  project: Project;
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
export function useMoveController(pxPerFrame: number | undefined) {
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
  }, []);

  useEffect(() => end, [end]); // if the timeline goes away mid-drag

  const show = (d: Drag) => {
    const t = moveTarget(d.project, d.id, d.desired, d.ripple);
    if (!t) return;
    const trackId = d.project.clips.find((c) => c.id === d.id)?.trackId ?? null;
    movePreviewStore.setState({ id: d.id, start: t.shown, indicator: t.indicator, trackId });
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
        startFrame: clip.start,
        ripple: prefsStore.getState().magnet,
        project,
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
        if (!d.touch && Math.abs(dx) < MOUSE_SLOP) return;
        d.moved = true;
        if (!d.touch) {
          if (!editorStore.getState().selectedClipIds.includes(d.id)) setSelection([d.id]);
          controls.pause();
        }
      }
      d.desired = Math.max(0, d.startFrame + Math.round(dx / pxPerFrame));
      show(d);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const d = g.current;
      if (!d || d.pointerId !== e.pointerId) return;
      const commit = d.armed && d.moved;
      const { id, desired, ripple } = d;
      end();
      if (commit) {
        swallow.current = true;
        window.setTimeout(() => (swallow.current = false), 0); // only the click that follows this very release
        store.execute(moveClip(id, desired, ripple));
      }
    },
    onPointerCancel: () => end(),
  });

  /** Wrap a clip's click so the click that ends a real drag is ignored. */
  const guardClick = (click: () => void) => () => {
    if (!swallow.current) click();
  };

  return { bind, guardClick };
}
