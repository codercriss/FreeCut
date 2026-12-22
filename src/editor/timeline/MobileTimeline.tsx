import { heightStore, withHeight } from "./trackHeight";
import { ListChecks } from "lucide-react";
import { flash } from "../../ui/flash";
import { Mic, Plus } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type RefObject,
  type TouchEvent,
  type UIEvent,
} from "react";
import { pulseBusy } from "../../engine/busy";
import { useControls, useFrame, usePlaying } from "../../engine/playback";
import { clamp } from "../../model/time";
import { useStore } from "../../store/createStore";
import {
  editorStore,
  setSelection,
  toggleClipSelection,
  setMultiSelect,
} from "../../store/editorStore";
import { useProject } from "../../store/ProjectContext";
import { IconCircleMinus, IconCirclePlus } from "../../ui/icons";
import { PlayheadHead, Ruler } from "./Clips";
import {
  createTimeScale,
  layoutTracks,
  MOBILE_BASE_PPS,
  MOBILE_METRICS,
  MOBILE_SCALE_MAX,
  MOBILE_SCALE_MIN,
} from "./geometry";
import { EditButtons } from "./EditButtons";
import { ToggleButtons } from "./ToggleButtons";
import { TrackClips, TrackHeads } from "./TrackParts";

/* ───────────── timeline: mobile ─────────────
   Playhead stays fixed in the centre; the timeline scrolls underneath it
   (scroll position ⇄ current frame). Pinch to zoom. */

/** Keeps the scroll offset in step with the current frame. */
function ScrollSync({
  scrollRef,
  lastProg,
  pps,
  fps,
}: {
  scrollRef: RefObject<HTMLDivElement | null>;
  lastProg: MutableRefObject<number>;
  pps: number;
  fps: number;
}) {
  const frame = useFrame();
  const playing = usePlaying();
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const target = (frame / fps) * pps;
    // While playing, do not read scrollLeft: reading it forces a layout on every frame, which a phone cannot afford.
    // Trust what we last wrote instead (touching the timeline pauses playback, so nobody else is scrolling).
    const current = playing ? lastProg.current : el.scrollLeft;
    if (Math.abs(current - target) > 0.6) {
      lastProg.current = target; // remember so onScroll can tell our own moves apart from the user's
      el.scrollLeft = target;
    }
  }, [frame, pps, fps, playing, scrollRef, lastProg]);
  return null;
}

export function MobileTimeline({ onAdd }: { onAdd: () => void }) {
  const { seek, pause, playing, fps, totalFrames } = useControls();
  const [S, setS] = useState(1);
  const selectedIds = useStore(editorStore, (s) => s.selectedClipIds);
  const multiSelect = useStore(editorStore, (s) => s.multiSelect);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastProg = useRef(-999);
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const pinchLatest = useRef<number | null>(null); // the zoom the fingers are asking for right now
  const pinchTimer = useRef(0);

  const allTracks = useProject((p) => p.tracks);
  const clips = useProject((p) => p.clips);
  const assets = useProject((p) => p.assets);

  // The phone layout hides overlay tracks until they hold something.
  const tracks = useMemo(
    () => allTracks.filter((t) => t.kind !== "overlay" || clips.some((c) => c.trackId === t.id)),
    [allTracks, clips],
  );
  const tall = useStore(heightStore, (s) => s.tall);
  const { rows } = useMemo(
    () => layoutTracks(tracks, withHeight(MOBILE_METRICS, tall)),
    [tracks, tall],
  );
  const mainRow = rows.find((r) => r.track.kind === "main");

  const duration = totalFrames / fps; // seconds
  const pps = MOBILE_BASE_PPS * S;
  const scale = useMemo(() => createTimeScale(fps, pps, 0), [fps, pps]);
  const contentW = duration * pps;

  useEffect(() => () => window.clearTimeout(pinchTimer.current), []);

  const zoomBy = (k: number) => {
    pulseBusy(900); // background work waits while the timeline is being re-laid out
    setS((z) => clamp(z * k, MOBILE_SCALE_MIN, MOBILE_SCALE_MAX));
  };
  /** Apply the latest pinch zoom now (the fingers lifted, or the throttle timer fired). */
  const commitPinch = () => {
    window.clearTimeout(pinchTimer.current);
    pinchTimer.current = 0;
    if (pinchLatest.current !== null) setS(pinchLatest.current);
  };
  const dist = (t: TouchEvent["touches"]) =>
    Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (Math.abs(el.scrollLeft - lastProg.current) < 1.5) return; // our own programmatic scroll
    pulseBusy(700); // the person is scrubbing: keep background work out of the way
    seek((el.scrollLeft / pps) * fps);
  };
  const halt = () => {
    if (playing) pause(); // touching the timeline pauses, like the real app
  };
  const onTouchStart = (e: TouchEvent) => {
    pulseBusy(700);
    if (e.touches.length === 2) pinch.current = { d: dist(e.touches), z: S };
  };
  const onTouchMove = (e: TouchEvent) => {
    if (pinch.current && e.touches.length === 2) {
      // Finger events arrive far faster than the timeline can be re-laid out: keep only the latest asked-for zoom
      // and apply it at most about every 90 ms, so events never pile up behind slow renders.
      const asked = pinch.current.z * (dist(e.touches) / pinch.current.d);
      pinchLatest.current = clamp(asked, MOBILE_SCALE_MIN, MOBILE_SCALE_MAX);
      pulseBusy(900);
      if (!pinchTimer.current) pinchTimer.current = window.setTimeout(commitPinch, 90);
    }
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (e.touches.length >= 2) return;
    if (pinch.current) commitPinch();
    pinch.current = null;
    pinchLatest.current = null;
  };
  const toggleSelect = (id: string, additive?: boolean) => {
    if (additive || editorStore.getState().multiSelect) toggleClipSelection(id);
    else setSelection(selectedIds.includes(id) ? [] : [id]);
  };

  return (
    <section className="ve-mob-tl" aria-label="Timeline">
      <div className="ve-mob-tlbar ve-hide-sb">
        <button
          className={`ve-tl-btn${multiSelect ? " active" : ""}`}
          aria-label="Select several clips"
          aria-pressed={multiSelect}
          onClick={() => {
            setMultiSelect(!multiSelect);
            flash(multiSelect ? "Select off" : "Select on: tap clips to add or remove them");
            if (multiSelect) setSelection([]);
          }}
        >
          <ListChecks size={16} strokeWidth={1.8} />
        </button>
        <EditButtons size={16} />
        <span className="vr" />
        <button className="ve-tl-btn" aria-label="Record audio">
          <Mic size={16} strokeWidth={1.8} />
        </button>
        <ToggleButtons mobile />
        <span className="sp" />
        <button className="ve-tl-btn" onClick={() => zoomBy(0.8)} aria-label="Zoom out">
          <IconCircleMinus size={17} strokeWidth={1.7} />
        </button>
        <button className="ve-tl-btn" onClick={() => zoomBy(1.25)} aria-label="Zoom in">
          <IconCirclePlus size={17} strokeWidth={1.7} />
        </button>
      </div>

      <div className="ve-mob-tlbody">
        <div className="ve-mob-heads">
          <TrackHeads rows={rows} rowClass="ve-mob-head" mobile />
        </div>

        <div className="ve-mob-view">
          <div
            className="ve-mob-scroll ve-hide-sb"
            ref={scrollRef}
            onScroll={onScroll}
            onPointerDown={halt}
            onWheel={halt}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            onTouchCancel={onTouchEnd}
          >
            <div className="ve-mob-canvas" style={{ width: contentW }}>
              <div className="ve-mob-origin">
                <Ruler
                  pps={pps}
                  origin={0}
                  maxT={duration + 160 / pps}
                  width={contentW + 160}
                  height={MOBILE_METRICS.rulerHeight}
                  minGap={46}
                />
                <TrackClips
                  rows={rows}
                  clips={clips}
                  assets={assets}
                  scale={scale}
                  selectedIds={selectedIds}
                  onToggle={toggleSelect}
                />
                {mainRow && (
                  <button
                    className="ve-mob-add"
                    style={{ left: contentW + 10, top: mainRow.clipTop + 12 }}
                    onClick={onAdd}
                    aria-label="Add clip"
                  >
                    <Plus size={17} strokeWidth={2.4} />
                  </button>
                )}
              </div>
            </div>
          </div>
          <div className="ve-mob-playhead">
            <PlayheadHead />
          </div>
          <ScrollSync scrollRef={scrollRef} lastProg={lastProg} pps={pps} fps={fps} />
        </div>
      </div>
    </section>
  );
}
