import { handoffAt } from "../model/handoff";
import { dissolveAt } from "../model/dissolve";
import { drawClip } from "./drawClip";
import { motionOf } from "../model/motion";
import { ADJUSTMENT_ID, withAdjustments } from "../model/adjustment";
import { hasEffects } from "../model/effects";
import { maskBox } from "../model/mask";
import { cssFilter } from "../model/look";
import { createGrader } from "./grade";
import { lookAt } from "../model/keyframes";
import { planAudio } from "../engine/audioPlan";
import { getMedia } from "../media/mediaStore";
import { activeVisualClip, visualLayers } from "../model/selectors";
import type { Clip, Project } from "../model/types";

const TYPES = [
  "video/mp4;codecs=avc1.4D4028,mp4a.40.2",
  "video/mp4;codecs=avc1.64001F,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm",
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
];

export const pickType = (supported: (t: string) => boolean): string | undefined =>
  TYPES.find(supported);

export interface ExportOptions {
  /** The short edge in pixels: 480, 720 or 1080. Never larger than the project. */
  res: number;
  fps: number;
  /** Bits per pixel per frame. */
  detail: number;
}

/**
 * A phone may accept a format and then record nothing (seen on iPhone). So record a moment with each one and keep the
 * first that produces data. `undefined` lets the browser choose.
 */
async function workingType(
  stream: MediaStream,
  bits: number,
  tick: () => void,
): Promise<{ mimeType?: string } | null> {
  const choices = [...TYPES.filter((t) => MediaRecorder.isTypeSupported(t)), undefined];
  for (const mimeType of choices) {
    try {
      const probe = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bits });
      let bytes = 0;
      probe.ondataavailable = (e) => (bytes += e.data.size);
      const stopped = new Promise<void>((done) => {
        probe.onstop = () => done();
        probe.onerror = () => done();
        setTimeout(done, 4000);
      });
      probe.start(1000);
      const timer = setInterval(tick, 33);
      await new Promise((done) => setTimeout(done, 700));
      if (probe.state !== "inactive") probe.stop();
      await stopped;
      clearInterval(timer);
      if (bytes > 0) return { mimeType };
    } catch {
      // not usable: try the next one
    }
  }
  return null;
}

/** The project's shape at the chosen resolution, with even numbers. */
export function exportSize(width: number, height: number, res: number) {
  const k = Math.min(1, res / Math.min(width, height));
  const even = (n: number) => Math.round((n * k) / 2) * 2;
  return { width: even(width), height: even(height) };
}

export const bitrate = (size: { width: number; height: number }, o: ExportOptions) =>
  Math.round(size.width * size.height * o.fps * o.detail);

/**
 * Basic export (cuts only): play the timeline onto a canvas and record it, in real time. Must be called straight from
 * a tap, because iOS only starts audio from one.
 */
export async function exportVideo(
  project: Project,
  canvas: HTMLCanvasElement,
  options: ExportOptions,
  signal: AbortSignal,
  onProgress: (done: number) => void,
): Promise<Blob> {
  const type =
    typeof MediaRecorder === "undefined"
      ? undefined
      : pickType((t) => MediaRecorder.isTypeSupported(t));
  if (!type || !canvas.captureStream) throw new Error("This browser cannot record video.");
  const fps = project.settings.fps;
  const end = Math.max(0, ...project.clips.map((c) => c.start + c.duration));
  if (end === 0) throw new Error("The timeline is empty.");

  const audio = new AudioContext();
  void audio.resume();
  const videos = new Map<string, HTMLVideoElement>();
  const layerVideos = new Map<string, HTMLVideoElement>();
  const ghosts = new Map<string, HTMLVideoElement>();
  const images = new Map<string, HTMLImageElement>();
  const urls: string[] = [];
  let recorder: MediaRecorder | undefined;
  try {
    // load every picture source first, so a missing file is reported before recording starts
    for (const asset of project.assets) {
      if (asset.kind === "audio" || !project.clips.some((c) => c.assetId === asset.id)) continue;
      if (asset.id === ADJUSTMENT_ID) continue; // no file: only settings
      if (asset.source.type !== "stored")
        throw new Error("Demo footage cannot be exported yet. Use your own media.");
      const blob = await getMedia(asset.source.mediaId);
      if (!blob) throw new Error(`Missing file: ${asset.name}`);
      const url = URL.createObjectURL(blob);
      urls.push(url);
      if (asset.kind === "image") {
        const img = new Image();
        img.src = url;
        await img.decode();
        images.set(asset.id, img);
      } else {
        const v = document.createElement("video");
        v.muted = true;
        v.playsInline = true;
        v.preload = "auto";
        v.src = url;
        // iOS only loads and unlocks a video once it has been asked to play
        await v.play().catch(() => undefined);
        v.pause();
        if (v.readyState < 2)
          await new Promise<void>((done) => {
            v.addEventListener("loadeddata", () => done(), { once: true });
            setTimeout(done, 5000);
          });
        videos.set(asset.id, v);
      }
    }

    // overlays get their own video elements: the same file may also be playing underneath
    for (const clip of project.clips) {
      const track = project.tracks.find((t) => t.id === clip.trackId);
      const base = videos.get(clip.assetId);
      if (track?.kind !== "overlay" || !base) continue;
      const v = base.cloneNode() as HTMLVideoElement;
      v.muted = true;
      v.playsInline = true;
      await v.play().catch(() => undefined);
      v.pause();
      v.currentTime = clip.sourceIn / fps;
      layerVideos.set(clip.id, v);
    }

    // the outgoing picture of a dissolve keeps running underneath, so it needs its own video
    for (const b of project.clips) {
      const d = dissolveAt(project, b.start);
      const loaded = d?.to.id === b.id ? videos.get(d.from.assetId) : undefined;
      if (!d || !loaded) continue;
      const v = loaded.cloneNode() as HTMLVideoElement;
      v.muted = true;
      v.playsInline = true;
      await v.play().catch(() => undefined);
      v.pause();
      v.currentTime = (d.from.sourceIn + d.from.duration * d.from.speed) / fps;
      ghosts.set(b.id, v);
    }

    const out = audio.createMediaStreamDestination();
    // an all-but-silent signal keeps the sound track delivering from the first moment; iPhone may record nothing
    // while it is empty
    const hum = audio.createOscillator();
    const hush = audio.createGain();
    hush.gain.value = 0.0001;
    hum.connect(hush).connect(out);
    hum.start();
    const plan = planAudio(project, 0);
    const sounds = new Map<string, AudioBuffer>();
    for (const id of plan.mediaIds) {
      const blob = await getMedia(id);
      if (!blob) throw new Error("A sound file is missing.");
      try {
        sounds.set(id, await audio.decodeAudioData(await blob.arrayBuffer()));
      } catch {
        // a video without sound, or a format this browser cannot decode: stays silent, as in the preview
      }
    }

    const size = exportSize(project.settings.width, project.settings.height, options.res);
    canvas.width = size.width;
    canvas.height = size.height;
    const g = canvas.getContext("2d")!;
    g.fillRect(0, 0, size.width, size.height);
    const stream = canvas.captureStream(options.fps);
    out.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    const chunks: Blob[] = [];
    let tock = 0;
    const found = await workingType(stream, bitrate(size, options), () => {
      g.fillStyle = `rgb(${(tock = (tock + 9) % 40)}, 0, 0)`;
      g.fillRect(0, 0, 4, 4);
    });
    if (!found)
      throw new Error(
        `This phone recorded nothing in any format at ${size.width}x${size.height}. Tap “Run recording test” below.`,
      );
    if (signal.aborted) throw new Error("Export cancelled.");
    recorder = new MediaRecorder(stream, {
      mimeType: found.mimeType,
      videoBitsPerSecond: bitrate(size, options),
    });
    recorder.ondataavailable = (e) => chunks.push(e.data);
    const stopped = new Promise<void>((resolve, reject) => {
      recorder!.onstop = () => resolve();
      recorder!.onerror = () => reject(new Error("Recording failed."));
    });

    const t0 = audio.currentTime + 0.1;
    for (const item of plan.items) {
      const buffer = sounds.get(item.mediaId);
      if (!buffer || item.offsetSec >= buffer.duration) continue;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = item.rate;
      source.connect(out);
      source.start(t0 + item.whenSec, item.offsetSec, item.lengthSec);
    }
    recorder.start(1000);

    let grade: ReturnType<typeof createGrader> | undefined;
    /** Draw one picture with its place, crop, flip, opacity and blend. */
    const paint = (raw: Clip, source: CanvasImageSource, w: number, h: number, frame: number) => {
      const clip = withAdjustments(project, raw, Math.floor(frame));
      if (!w || !h) return;
      const look = lookAt(clip, frame);
      const k = Math.min(size.width / w, size.height / h) * look.scale;
      g.save();
      g.globalAlpha = look.opacity;
      g.globalCompositeOperation = look.blend === "normal" ? "source-over" : look.blend;
      g.translate(size.width * (0.5 + look.x / 100), size.height * (0.5 + look.y / 100));
      g.rotate((look.rotation * Math.PI) / 180);
      g.scale(look.flipX ? -1 : 1, look.flipY ? -1 : 1);
      const sx = (w * look.crop.left) / 100;
      const sy = (h * look.crop.top) / 100;
      const sw = w - sx - (w * look.crop.right) / 100;
      const sh = h - sy - (h * look.crop.bottom) / 100;
      const picture =
        cssFilter(look.adjust) === "none" && !clip.chroma && !hasEffects(clip)
          ? source
          : drawClip(
              (grade ??= createGrader()),
              source,
              w,
              h,
              clip,
              look.adjust,
              frame / project.settings.fps,
              motionOf(clip, frame, w / h, size.width / size.height),
            );
      if (clip.mask) {
        const m = maskBox(clip.mask, w * k, h * k);
        g.beginPath();
        g.moveTo(-m.x + m.round, -m.y);
        g.arcTo(m.x, -m.y, m.x, m.y, m.round);
        g.arcTo(m.x, m.y, -m.x, m.y, m.round);
        g.arcTo(-m.x, m.y, -m.x, -m.y, m.round);
        g.arcTo(-m.x, -m.y, m.x, -m.y, m.round);
        g.clip();
      }
      g.drawImage(picture, sx, sy, sw, sh, (sx - w / 2) * k, (sy - h / 2) * k, sw * k, sh * k);
      g.restore();
    };
    let shown: string | undefined;
    let drawn = 0;
    let ticks = 0;
    await new Promise<void>((resolve, reject) => {
      const draw = () => {
        if (signal.aborted) return reject(new Error("Export cancelled."));
        if (document.hidden)
          return reject(new Error("Export stopped: keep the app on screen while it runs."));
        const frame = Math.max(0, (audio.currentTime - t0) * fps);
        if (frame >= end) return resolve();
        const clip = activeVisualClip(project, Math.floor(frame));
        const v = clip && videos.get(clip.assetId);
        videos.forEach((other) => other !== v && other.pause());
        const next = handoffAt(project, Math.floor(frame), fps, 0);
        const ready = next && videos.get(next.assetId);
        if (next && ready && ready !== v && !ready.seeking) {
          const at = next.sourceIn / fps;
          if (Math.abs(ready.currentTime - at) > 0.05) ready.currentTime = at;
        }
        let source: CanvasImageSource | undefined = clip && images.get(clip.assetId);
        let w = 0;
        let h = 0;
        if (source) ({ naturalWidth: w, naturalHeight: h } = source as HTMLImageElement);
        if (clip && v) {
          const want = (clip.sourceIn + (frame - clip.start) * clip.speed) / fps;
          v.playbackRate = clip.speed;
          if (!v.seeking && (shown !== clip.id || Math.abs(v.currentTime - want) > 0.25))
            v.currentTime = want;
          if (v.paused) void v.play().catch(() => undefined);
          [source, w, h] = [v, v.videoWidth, v.videoHeight];
        }
        // while a video is still seeking, keep the last picture instead of flashing black
        // the recorder only gets a frame when the canvas changes, so touch it even while a video is busy
        g.drawImage(canvas, 0, 0, 1, 1, 0, 0, 1, 1);
        if (!v || (!v.seeking && v.readyState >= 2)) {
          drawn += 1;
          g.fillStyle = project.settings.background ?? "#000";
          g.fillRect(0, 0, size.width, size.height);
          const d = dissolveAt(project, Math.floor(frame));
          ghosts.forEach((v2, key) => key !== d?.to.id && v2.pause());
          if (d) {
            const ghost = ghosts.get(d.to.id);
            const still = images.get(d.from.assetId);
            const held = d.from.start + d.from.duration - 1;
            if (ghost) {
              if (ghost.paused) void ghost.play().catch(() => undefined);
              if (ghost.readyState >= 2)
                paint(d.from, ghost, ghost.videoWidth, ghost.videoHeight, held);
            } else if (still) paint(d.from, still, still.naturalWidth, still.naturalHeight, held);
          }
          if (clip && source) paint(clip, source, w, h, frame);
          const above = visualLayers(project, Math.floor(frame)).slice(1);
          layerVideos.forEach((o, id) => !above.some((c) => c.id === id) && o.pause());
          for (const top of above) {
            const o = layerVideos.get(top.id);
            const img = images.get(top.assetId);
            if (o) {
              const want = (top.sourceIn + (frame - top.start) * top.speed) / fps;
              o.playbackRate = top.speed;
              if (!o.seeking && Math.abs(o.currentTime - want) > 0.3) o.currentTime = want;
              if (o.paused) void o.play().catch(() => undefined);
              if (o.readyState >= 2) paint(top, o, o.videoWidth, o.videoHeight, frame);
            } else if (img) paint(top, img, img.naturalWidth, img.naturalHeight, frame);
          }
        }
        shown = clip?.id;
        ticks += 1;
        onProgress(frame / end);
        requestAnimationFrame(draw);
      };
      draw();
    });
    recorder.stop();
    await stopped;
    const used = recorder.mimeType || found.mimeType || type;
    const video = new Blob(chunks, { type: used.split(";")[0] });
    if (!video.size)
      throw new Error(
        `The recording came out empty. Details: ${used}, ${size.width}x${size.height}, ` +
          `${drawn}/${ticks} frames, ${chunks.length} parts, sound ${audio.state}.`,
      );
    return video;
  } finally {
    if (recorder && recorder.state !== "inactive") recorder.stop();
    [...videos.values(), ...layerVideos.values(), ...ghosts.values()].forEach((v) => {
      v.pause();
      v.removeAttribute("src");
      v.load();
    });
    urls.forEach((u) => URL.revokeObjectURL(u));
    void audio.close();
  }
}
