import { loopStore, loopTarget } from "./loop";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { activeVisualClip, assetById } from "../model/selectors";
import type { Frame } from "../model/types";
import { useProjectStore } from "../store/ProjectContext";
import { planAudio } from "./audioPlan";
import { holdBusy } from "./busy";
import { createAudioEngine } from "./audioEngineEnv";
import { diagBegin, diagEvent, setDiagProbe } from "./diag";
import { noteSilent } from "./soundNotice";
import type { AudioEngine } from "./audioEngine";
import { Transport } from "./transport";
import { videoSync } from "./videoSync";

/**
 * Playback state. Frame (changes up to fps×/s) and controls (stable) live in separate contexts so
 * components that only need play/pause/seek don't re-render every frame. While playing, the playhead follows the
 * audio clock when sound can run, and the plain time clock when it can't (`transport.ts`). The playhead is still a
 * React state advanced every animation frame; making it imperative is Roadmap K3. The editor opens paused at 00:00:00:00.
 */

export interface Controls {
  playing: boolean;
  fps: number;
  totalFrames: Frame;
  toggle: () => void;
  pause: () => void;
  seek: (frame: Frame) => void;
  /** While playing: start sound and clock again here, waiting for the picture. */
  restart: () => void;
  /** Left/right meter levels, 0–100; [0, 0] when there is no sound. Cheap enough to read every frame. */
  levels: () => [number, number];
  /** The playhead right now, read straight from the clock (the `frame` state is only refreshed ~30× a second). */
  liveFrame: () => number;
}

const FrameCtx = createContext<Frame>(0);
const ControlCtx = createContext<Controls | null>(null);

export const useFrame = (): Frame => useContext(FrameCtx);

/** Is playback running? Unlike `useControls`, safe to call with no provider (it then says no). */
export const usePlaying = (): boolean => useContext(ControlCtx)?.playing ?? false;

/** The live playhead reader, or undefined with no provider. Lets the picture follow the clock directly. */
export const useLiveFrame = (): (() => number) | undefined => useContext(ControlCtx)?.liveFrame;

/** How often the on-screen frame number is refreshed while playing (milliseconds): about 30 times a second. */
const COMMIT_MS = 33;

export function useControls(): Controls {
  const ctl = useContext(ControlCtx);
  if (!ctl) throw new Error("useControls must be used inside <PlaybackProvider>");
  return ctl;
}

export const usePlayback = (): Controls & { frame: Frame } => ({
  frame: useFrame(),
  ...useControls(),
});

interface Props {
  fps: number;
  totalFrames: Frame;
  startFrame?: Frame;
  autoPlay?: boolean;
  /** Tests can pass their own sound engine, or null for none; by default the real one is used where it exists. */
  audio?: AudioEngine | null;
  children: ReactNode;
}

export function PlaybackProvider({
  fps,
  totalFrames,
  startFrame = 0,
  autoPlay = true,
  audio,
  children,
}: Props) {
  const [frame, setFrame] = useState<Frame>(() => Math.min(startFrame, totalFrames));
  const [playing, setPlaying] = useState(autoPlay && totalFrames > 0);
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const store = useProjectStore();
  const [engine] = useState<AudioEngine | null>(() =>
    audio === undefined ? createAudioEngine() : audio,
  );
  const timing = useRef({ fps, totalFrames });
  timing.current = { fps, totalFrames };

  // A clip whose sound cannot be decoded plays silently; tell the person instead of leaving them guessing (L-063).
  useEffect(() => {
    if (!engine) return undefined;
    engine.onSilent = (id, reason) => noteSilent(id, reason);
    return () => {
      engine.onSilent = null;
    };
  }, [engine]);

  const transport = useMemo(
    () =>
      new Transport({
        fps: () => timing.current.fps,
        total: () => timing.current.totalFrames,
        audio: engine,
        plan: (frame) => planAudio(store.getProject(), frame),
        expectsVideo: (frame) => {
          const project = store.getProject();
          const clip = activeVisualClip(project, frame);
          const asset = clip ? assetById(project, clip.assetId) : undefined;
          return !!asset && asset.kind === "video" && asset.source.type === "stored";
        },
        videoMoving: () => videoSync.moving(),
        resetVideo: () => videoSync.reset(),
      }),
    [engine, store],
  );

  useEffect(() => {
    if (!playing) return undefined;
    let raf = 0;
    let lastCommit = -Infinity;
    // While playing, heavy background work (building filmstrips) waits, so it cannot fight the picture for the phone.
    const release = holdBusy();
    diagBegin(performance.now());
    transport.begin(frameRef.current, performance.now(), true);
    let lastPhase = transport.phase;
    diagEvent(`clock: ${lastPhase}`);
    const tick = () => {
      const now = performance.now();
      let next = transport.tick(now);
      const back = loopTarget(next, timing.current.totalFrames, loopStore.getState());
      if (back !== null) {
        transport.begin(back, now, false); // the sound is planned again from there
        next = back;
        lastCommit = -Infinity;
      }
      if (transport.phase !== lastPhase) {
        lastPhase = transport.phase;
        diagEvent(`clock: ${lastPhase}`);
      }
      // The picture and sound follow the clock directly; the screen's frame number is refreshed ~30×/s, which halves
      // the re-rendering and the timeline scrolling the phone has to do. The end is always shown at once.
      if (next >= timing.current.totalFrames || now - lastCommit >= COMMIT_MS) {
        lastCommit = now;
        setFrame((f) => (f === next ? f : next));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      transport.stop();
      release();
      diagEvent("stopped");
    };
  }, [playing, transport]);

  // What the diagnostics panel shows about the transport and the sound (only read while the panel is on).
  useEffect(() => {
    setDiagProbe(
      "play",
      () =>
        `${playingRef.current ? "PLAYING" : "paused"} · clock ${transport.phase} · frame ${frameRef.current}/${timing.current.totalFrames} @ ${timing.current.fps} fps`,
    );
    setDiagProbe("audio", () => engine?.debug() ?? "sound: no audio engine");
    return () => {
      setDiagProbe("play", null);
      setDiagProbe("audio", null);
    };
  }, [engine, transport]);

  // Stop at the end; and if the project got shorter (undo, delete…) keep the playhead inside it.
  useEffect(() => {
    if (playing && frame >= totalFrames) setPlaying(false);
    if (frame > totalFrames) setFrame(totalFrames);
  }, [frame, playing, totalFrames]);

  const controls = useMemo<Controls>(
    () => ({
      playing,
      fps,
      totalFrames,
      toggle: () => {
        // Stopping: show the true last frame in the same update that flips `playing` (never a moment later).
        if (playing) setFrame(transport.peek(performance.now()));
        // iOS only lets sound start from inside the tap itself, so wake the audio context right here, synchronously.
        if (!playing && totalFrames > 0) engine?.unlock();
        if (!playing && totalFrames > 0 && frameRef.current >= totalFrames) setFrame(0);
        setPlaying((p) => (totalFrames > 0 ? !p : false));
      },
      pause: () => {
        if (playingRef.current) setFrame(transport.peek(performance.now()));
        setPlaying(false);
      },
      seek: (f) => {
        const next = Math.max(0, Math.min(totalFrames, Math.round(f)));
        setFrame(next);
        // Jumping while playing: the sound and clock restart from the new place (the picture follows by itself).
        // A "seek" within a couple of frames of the playhead is just rounding (e.g. a scroll position), not a jump.
        const jumped = Math.abs(next - frameRef.current) > 2;
        if (playingRef.current && jumped) transport.begin(next, performance.now(), false);
      },
      restart: () => {
        if (!playingRef.current) return;
        const now = performance.now();
        transport.begin(transport.peek(now), now, true);
      },
      levels: () => engine?.levels() ?? [0, 0],
      liveFrame: () => (playingRef.current ? transport.peek(performance.now()) : frameRef.current),
    }),
    [playing, fps, totalFrames, engine, transport],
  );

  return (
    <ControlCtx.Provider value={controls}>
      <FrameCtx.Provider value={frame}>{children}</FrameCtx.Provider>
    </ControlCtx.Provider>
  );
}
