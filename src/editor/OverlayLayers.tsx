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

function Layer({ clip, frame, playing }: Props & { clip: Clip }) {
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
  const shown = withAdjustments(project, clip, frame);
  const look = lookAt(shown, frame);
  const picture = asset.width && asset.height ? asset.width / asset.height : ratio;
  const sx = look.flipX ? -look.scale : look.scale;
  const sy = look.flipY ? -look.scale : look.scale;
  return (
    <div
      className="ve-layer"
      style={{
        transform: `translate(${look.x}%, ${look.y}%) rotate(${look.rotation}deg) scale(${sx}, ${sy})`,
        clipPath: cropPath(look.crop, picture, ratio),
        opacity: look.opacity,
        mixBlendMode: look.blend,
        filter: cssFilter(look.adjust),
      }}
    >
      <div className="ve-mask" style={{ clipPath: maskPath(clip.mask, picture, ratio) }}>
        {asset.kind === "image" ? (
          <img src={url} alt="" />
        ) : (
          <video ref={video} src={url} muted playsInline preload="auto" />
        )}
        {(shown.chroma || hasEffects(shown)) && (
          <KeyCanvas clip={shown} motion={motionOf(shown, frame, picture, ratio)} />
        )}
      </div>
    </div>
  );
}
