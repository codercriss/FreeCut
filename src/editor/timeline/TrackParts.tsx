import { useClipMotion } from "./useClipMotion";
import { saveCover } from "./saveCover";
import { useControls } from "../../engine/playback";
import { loopStore } from "../../engine/loop";
import { Eye, EyeOff, Lock } from "lucide-react";
import type { MouseEvent } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { useMemo } from "react";
import type { Asset, Clip, Id } from "../../model/types";
import { setTrackHidden, setTrackMuted } from "../../store/commands";
import { useProject, useProjectStore } from "../../store/ProjectContext";
import { IconAudioTrack, IconCover } from "../../ui/icons";
import { AudioClip, VideoClip } from "./Clips";
import { movePreviewStore } from "./movePreview";
import { snapStore } from "./snapping";
import { useMoveController } from "./useMoveController";
import { useStore } from "../../store/createStore";
import type { TimeScale, TrackRow } from "./geometry";

interface ClipsProps {
  rows: TrackRow[];
  clips: Clip[];
  assets: Asset[];
  scale: TimeScale;
  selectedIds: Id[];
  onToggle: (id: Id, additive?: boolean) => void;
}

/** Every clip of every visible track, positioned by the shared time scale. */
export function TrackClips({ rows, clips, assets, scale, selectedIds, onToggle }: ClipsProps) {
  const byId = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
  const rowOf = useMemo(() => new Map(rows.map((r) => [r.track.id, r])), [rows]);
  useClipMotion();
  const { bind, guardClick } = useMoveController(scale.framesToWidth(1), rows);
  const marker = useStore(movePreviewStore, (s) => s);
  const markerRow =
    marker.indicator !== null && marker.trackId ? rowOf.get(marker.trackId) : undefined;
  const snapFrame = useStore(snapStore, (s) => s.frame);
  const last = rows[rows.length - 1];
  const markers = useProject((p) => p.markers);
  const allClips = useProject((p) => p.clips);
  const range = useStore(loopStore, (s) => s);
  return (
    <>
      {rows.length > 0 &&
        [
          ...markers.map((m) => ({ key: m.id, frame: m.frame, color: "#e9c13a" })),
          ...(range.in !== null ? [{ key: "in", frame: range.in, color: "#58c4d8" }] : []),
          ...(range.out !== null ? [{ key: "out", frame: range.out, color: "#58c4d8" }] : []),
        ].map((line) => (
          <div
            key={line.key}
            style={{
              position: "absolute",
              left: scale.frameToX(line.frame),
              top: rows[0].top,
              height: last.top + last.height - rows[0].top,
              borderLeft: `2px dashed ${line.color}`,
              pointerEvents: "none",
              zIndex: 3,
            }}
          />
        ))}
      {rows.flatMap((row) =>
        allClips
          .filter((c) => c.trackId === row.track.id)
          .flatMap((c) =>
            (c.keyframes ?? [])
              .map((k) => c.start + (k.at - c.sourceIn) / c.speed)
              .filter((f) => f >= c.start && f < c.start + c.duration)
              .map((f) => (
                <div
                  key={`${c.id}-${f}`}
                  className="ve-key-mark"
                  style={{ left: scale.frameToX(f), top: row.clipTop + row.clipHeight - 10 }}
                />
              )),
          ),
      )}
      {snapFrame !== null && rows.length > 0 ? (
        <div
          className="ve-snap-line"
          data-testid="snap-line"
          style={{
            left: scale.frameToX(snapFrame),
            top: rows[0].top,
            height: last.top + last.height - rows[0].top,
          }}
        />
      ) : null}
      {markerRow && marker.indicator !== null ? (
        <div
          className="ve-move-marker"
          style={{
            left: scale.frameToX(marker.indicator),
            top: markerRow.clipTop,
            height: markerRow.clipHeight,
          }}
        />
      ) : null}
      {clips.map((clip) => {
        const row = rowOf.get(clip.trackId);
        const asset = byId.get(clip.assetId);
        if (!row || !asset) return null;
        const box = {
          left: scale.frameToX(clip.start),
          width: scale.framesToWidth(clip.duration),
          top: row.clipTop,
          height: row.clipHeight,
          pxPerFrame: scale.framesToWidth(1),
        };
        const common = {
          clip,
          asset,
          fps: scale.fps,
          selected: selectedIds.includes(clip.id),
          onToggle: guardClick((e: MouseEvent) =>
            onToggle(clip.id, e.shiftKey || e.ctrlKey || e.metaKey),
          ),
          moveHandlers: bind(clip),
          ...box,
        };
        return row.track.kind === "audio" ? (
          <AudioClip key={clip.id} {...common} />
        ) : (
          <VideoClip key={clip.id} {...common} />
        );
      })}
    </>
  );
}

interface HeadsProps {
  rows: TrackRow[];
  /** Class of each head row (`ve-head-row` desktop, `ve-mob-head` phone). */
  rowClass: string;
  mobile?: boolean;
}

/** Per-track controls at the left of the timeline (cover + mute on the main track, mute on audio tracks). */
export function TrackHeads({ rows, rowClass, mobile = false }: HeadsProps) {
  const store = useProjectStore();
  const controls = useControls();
  const toggleMute = (id: Id, muted: boolean) => store.execute(setTrackMuted(id, !muted));
  const s = mobile ? { cover: 16, vol: 16, audio: 16 } : { cover: 15, vol: 14, audio: 15 };
  return (
    <>
      {rows.map(({ track, top, height }) => {
        if (track.kind === "main") {
          return (
            <div key={track.id} className={rowClass} style={{ top, height }}>
              {track.locked && <Lock size={10} className="ve-th-lock" aria-label="Locked" />}
              <button
                className="ve-th"
                aria-label="Set cover"
                title="Save the picture at the playhead as a cover image"
                onClick={() => void saveCover(store.getProject(), Math.floor(controls.liveFrame()))}
              >
                <IconCover size={s.cover} strokeWidth={1.6} />
              </button>
              <button
                className={`ve-th${track.muted ? " dim" : ""}`}
                onClick={() => toggleMute(track.id, track.muted)}
                aria-label="Mute clip"
                aria-pressed={track.muted}
              >
                {track.muted ? (
                  <VolumeX size={s.vol} strokeWidth={1.7} />
                ) : (
                  <Volume2 size={s.vol} strokeWidth={1.7} />
                )}
              </button>
            </div>
          );
        }
        if (track.kind === "audio") {
          return (
            <div key={track.id} className={rowClass} style={{ top, height }}>
              {track.locked && <Lock size={10} className="ve-th-lock" aria-label="Locked" />}
              <button
                className={`ve-th${track.muted ? " dim" : ""}`}
                onClick={() => toggleMute(track.id, track.muted)}
                aria-label="Mute audio track"
                aria-pressed={track.muted}
              >
                <IconAudioTrack size={s.audio} strokeWidth={1.6} />
              </button>
            </div>
          );
        }
        return (
          <div key={track.id} className={rowClass} style={{ top, height }}>
            {track.locked && <Lock size={10} className="ve-th-lock" aria-label="Locked" />}
            <button
              className={`ve-th${track.hidden ? " dim" : ""}`}
              onClick={() => store.execute(setTrackHidden(track.id, !track.hidden))}
              aria-label="Hide overlay track"
              aria-pressed={track.hidden}
            >
              {track.hidden ? (
                <EyeOff size={s.vol} strokeWidth={1.7} />
              ) : (
                <Eye size={s.vol} strokeWidth={1.7} />
              )}
            </button>
            <button
              className={`ve-th${track.muted ? " dim" : ""}`}
              onClick={() => toggleMute(track.id, track.muted)}
              aria-label="Mute overlay track"
              aria-pressed={track.muted}
            >
              {track.muted ? (
                <VolumeX size={s.vol} strokeWidth={1.7} />
              ) : (
                <Volume2 size={s.vol} strokeWidth={1.7} />
              )}
            </button>
          </div>
        );
      })}
    </>
  );
}
