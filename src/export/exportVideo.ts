import { maskBox } from "../model/mask";
import { cssFilter } from "../model/look";
import { createGrader } from "./grade";
import { lookAt } from "../model/keyframes";
import { planAudio } from "../engine/audioPlan";
import { getMedia } from "../media/mediaStore";
import { activeVisualClip, visualLayers } from "../model/selectors";
import type { Clip, Project } from "../model/types";

const TYPES = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm",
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
  let runs: HTMLVideoElement[] = [];
  const position = (v: HTMLVideoElement, at: number) =>
    new Promise<void>((done) => {
      if (Math.abs(v.currentTime - at) <= 0.02) return done();
      v.addEventListener("seeked", () => done(), { once: true });
      setTimeout(done, 3000);
      v.currentTime = at;
    });
  const images = new Map<string, HTMLImageElement>();
  const urls: string[] = [];
  let recorder: MediaRecorder | undefined;
  try {
    // load every picture source first, so a missing file is reported before recording starts
    for (const asset of project.assets) {
      if (asset.kind === "audio" || !project.clips.some((c) => c.assetId === asset.id)) continue;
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

    // One video element per continuous run of footage, each already waiting at its first picture. A cut then only
    // has to press play: pausing MediaRecorder to seek gives an empty file on iPhone.
    const segment = (c: Clip) =>
      `${c.assetId}|${c.speed}|${Math.round(c.sourceIn - c.start * c.speed)}`;
    const segments = new Map<string, HTMLVideoElement>();
    for (const clip of [...project.clips].sort((a, b) => a.start - b.start)) {
      const track = project.tracks.find((t) => t.id === clip.trackId);
      const loaded = videos.get(clip.assetId);
      if (!track || track.kind === "audio" || !loaded || segments.has(segment(clip))) continue;
      const v = loaded.cloneNode() as HTMLVideoElement;
      v.muted = true;
      v.playsInline = true;
      await v.play().catch(() => undefined);
      v.pause();
      await position(v, clip.sourceIn / fps);
      segments.set(segment(clip), v);
    }
    runs = [...segments.values()];

    const out = audio.createMediaStreamDestination();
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
    recorder = new MediaRecorder(stream, {
      mimeType: type,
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
    const paint = (clip: Clip, source: CanvasImageSource, w: number, h: number, frame: number) => {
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
        cssFilter(look.adjust) === "none" && !clip.chroma
          ? source
          : (grade ??= createGrader())(source, w, h, look.adjust, clip.chroma);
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
    await new Promise<void>((resolve, reject) => {
      const draw = () => {
        if (signal.aborted) return reject(new Error("Export cancelled."));
        if (document.hidden)
          return reject(new Error("Export stopped: keep the app on screen while it runs."));
        const frame = Math.max(0, (audio.currentTime - t0) * fps);
        if (frame >= end) return resolve();
        const clip = activeVisualClip(project, Math.floor(frame));
        const v = clip && segments.get(segment(clip));
        segments.forEach((other) => other !== v && other.pause());
        let source: CanvasImageSource | undefined = clip && images.get(clip.assetId);
        let w = 0;
        let h = 0;
        if (source) ({ naturalWidth: w, naturalHeight: h } = source as HTMLImageElement);
        if (clip && v) {
          const want = (clip.sourceIn + (frame - clip.start) * clip.speed) / fps;
          const lag = want - v.currentTime;
          // a touch faster while slightly behind (just after a cut); seek only if it is far out
          v.playbackRate = clip.speed * (lag > 0.06 ? 1.15 : 1);
          if (!v.seeking && Math.abs(lag) > 0.3) v.currentTime = want;
          if (v.paused) void v.play().catch(() => undefined);
          [source, w, h] = [v, v.videoWidth, v.videoHeight];
        }
        // while a video is still seeking, keep the last picture instead of flashing black
        if (!v || (!v.seeking && v.readyState >= 2)) {
          g.fillStyle = project.settings.background ?? "#000";
          g.fillRect(0, 0, size.width, size.height);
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
        onProgress(frame / end);
        requestAnimationFrame(draw);
      };
      draw();
    });
    recorder.stop();
    await stopped;
    const video = new Blob(chunks, { type: type.split(";")[0] });
    if (!video.size)
      throw new Error("The recording came out empty. Restart the phone and try 720p at 30.");
    return video;
  } finally {
    if (recorder && recorder.state !== "inactive") recorder.stop();
    videos.forEach((v) => v.pause());
    layerVideos.forEach((v) => v.pause());
    runs.forEach((v) => v.pause());
    urls.forEach((u) => URL.revokeObjectURL(u));
    void audio.close();
  }
}
