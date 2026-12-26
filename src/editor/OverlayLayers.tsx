import { handoffAt } from "../model/handoff";
import { dissolveAt } from "../model/dissolve";
import { motionOf } from "../model/motion";
import { withAdjustments } from "../model/adjustment";
import { hasEffects } from "../model/effects";
import { maskPath } from "../model/mask";
import { KeyCanvas } from "./KeyCanvas";
import { useEffect, useRef } from "react";
import { useMediaUrl } from "../media/useMediaUrl";
import { lookAt } from "../model/keyframes";
import { cropPath, cssFilter } from "../model/look";
import { assetById, visualLayers } from "../model/selectors";
import type { Asset, Clip } from "../model/types";
import { shallowEqual } from "../store/createStore";
import { useProject } from "../store/ProjectContext";

interface Props {
  frame: number;
  playing: boolean;
}

/** The overlay pictures, drawn over the base one. Their videos are silent (sound comes from the audio plan). */
export function OverlayLayers({ frame, playing }: Props) {
  const clips = useProject((p) => visualLayers(p, Math.max(0, frame)).slice(1), shallowEqual);
  return (
    <>
      {clips.map((clip) => (
        <Layer key={clip.id} clip={clip} frame={frame} playing={playing} />
      ))}
    </>
  );
}

/**
 * While playing: the next clip, loaded a moment early and shown from the cut until the main video has caught up, so
 * picture and sound run on without a stop.
 */
export function Handoff({ frame, playing }: Props) {
  const fps = useProject((p) => p.settings.fps);
  const id = useProject((p) => handoffAt(p, frame, Math.round(1.5 * fps), fps)?.id ?? "");
  const clip = useProject((p) => p.clips.find((c) => c.id === id));
  if (!playing || !clip) return null;
  const waiting = frame < clip.start;
  return (
    <Layer
      key={clip.id}
      clip={clip}
      frame={Math.max(frame, clip.start)}
      playing={!waiting}
      hidden={waiting}
    />
  );
}

/** The clip being dissolved away from, under the base picture. Mounted a second early so it is ready. */
export function Ghost({ frame, playing }: Props) {
  const fps = useProject((p) => p.settings.fps);
  const found = useProject((p) => {
    const d = dissolveAt(p, Math.max(0, frame), fps);
    return d ? `${d.from.id}|${d.active ? "on" : ""}` : "";
  });
  const [id, on] = found.split("|");
  const clip = useProject((p) => p.clips.find((c) => c.id === id));
  if (!clip) return null;
  const held = clip.start + clip.duration - 1;
  return (
    <Layer
      clip={clip}
      frame={frame}
      playing={playing}
      lookFrame={Math.min(frame, held)}
      hidden={!on}
    />
  );
}

function Layer({
  clip,
  frame,
  playing,
  lookFrame = frame,
  hidden,
}: Props & { clip: Clip; lookFrame?: number; hidden?: boolean }) {
  const asset: Asset | undefined = useProject((p) => assetById(p, clip.assetId));
  const fps = useProject((p) => p.settings.fps);
  const ratio = useProject((p) => p.settings.width / p.settings.height);
  const url = useMediaUrl(asset?.source.type === "stored" ? asset.source.mediaId : null);
  const project = useProject((p) => p);
  const video = useRef<HTMLVideoElement>(null);
  const time = Math.max(0, (clip.sourceIn + (frame - clip.start) * clip.speed) / fps);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.playbackRate = clip.speed;
    const slack = playing ? 0.3 : 0.02;
    if (!v.seeking && Math.abs(v.currentTime - time) > slack) v.currentTime = time;
    if (!playing) v.pause();
    else if (v.paused) v.play()?.catch(() => undefined);
  }, [time, playing, clip.speed, url]);

  if (!url || !asset) return null;
  const shown = withAdjustments(project, clip, lookFrame);
  const look = lookAt(shown, lookFrame);
  const picture = asset.width && asset.height ? asset.width / asset.height : ratio;
  const sx = look.flipX ? -look.scale : look.scale;
  const sy = look.flipY ? -look.scale : look.scale;
  return (
    <div
      className="ve-layer"
      style={{
        transform: `translate(${look.x}%, ${look.y}%) rotate(${look.rotation}deg) scale(${sx}, ${sy})`,
        clipPath: cropPath(look.crop, picture, ratio),
        opacity: hidden ? 0 : look.opacity,
        mixBlendMode: look.blend,
        filter: cssFilter(look.adjust),
      }}
    >
      <div className="ve-mask" style={{ clipPath: maskPath(clip.mask, picture, ratio) }}>
        {asset.kind === "image" ? (
          <img src={url} alt="" />
        ) : (
          <video
            ref={video}
            src={url}
            muted
            playsInline
            preload="auto"
            onLoadedData={(e) => {
              const v = e.currentTarget;
              if (v.paused && !playing)
                v.play()?.then(
                  () => v.pause(),
                  () => undefined,
                );
            }}
          />
        )}
        {(shown.chroma || hasEffects(shown)) && (
          <KeyCanvas clip={shown} motion={motionOf(shown, frame, picture, ratio)} />
        )}
      </div>
    </div>
  );
}
