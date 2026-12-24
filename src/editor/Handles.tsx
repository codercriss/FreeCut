import { useRef, type PointerEvent, type WheelEvent } from "react";
import { gesture, type Point, type Pose } from "../model/gesture";
import { valuesAt } from "../model/keyframes";
import { assetById, visualLayers } from "../model/selectors";
import { setClipPose } from "../store/commands";
import { useStore } from "../store/createStore";
import { editorStore } from "../store/editorStore";
import { useProject, useProjectStore } from "../store/ProjectContext";

/**
 * On the paused preview: drag the selected clip to move it; pinch and twist (or the mouse wheel) to size and turn it.
 * The outline shows where its picture is.
 */
export function Handles({ frame, playing }: { frame: number; playing: boolean }) {
  const store = useProjectStore();
  const id = useStore(editorStore, (s) => s.selectedClipIds[0]);
  const clip = useProject((p) => visualLayers(p, Math.max(0, frame)).find((c) => c.id === id));
  const asset = useProject((p) => (clip ? assetById(p, clip.assetId) : undefined));
  const ratio = useProject((p) => p.settings.width / p.settings.height);
  const fingers = useRef(new Map<number, Point>());
  const start = useRef<{ points: Point[]; pose: Pose } | null>(null);
  if (!clip || playing || !clip.sections.transform) return null;
  const now = valuesAt(clip, frame);
  const picture = asset?.width && asset.height ? asset.width / asset.height : ratio;

  // every change of finger count starts again from the current pose, so nothing jumps
  const begin = () => {
    const pose = valuesAt(store.getProject().clips.find((c) => c.id === clip.id) ?? clip, frame);
    start.current = fingers.current.size ? { points: [...fingers.current.values()], pose } : null;
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    begin();
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!fingers.current.has(e.pointerId) || !start.current) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const box = e.currentTarget.getBoundingClientRect();
    const next = gesture(
      start.current.points,
      [...fingers.current.values()],
      box.width,
      box.height,
      start.current.pose,
    );
    store.execute(setClipPose(clip.id, frame, next));
  };
  const up = (e: PointerEvent) => {
    fingers.current.delete(e.pointerId);
    begin();
  };
  const wheel = (e: WheelEvent) =>
    store.execute(
      setClipPose(clip.id, frame, { ...now, zoom: now.zoom - Math.sign(e.deltaY) * 2 }),
    );
  const scale = now.zoom / 50;

  return (
    <div
      className="ve-handles"
      aria-label="Drag to move, pinch to resize"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onWheel={wheel}
    >
      <div
        className="ve-outline"
        style={{
          transform: `translate(${now.x}%, ${now.y}%) rotate(${now.rotation}deg) scale(${scale})`,
        }}
      >
        <i
          style={{
            width: `${Math.min(1, picture / ratio) * 100}%`,
            height: `${Math.min(1, ratio / picture) * 100}%`,
          }}
        />
      </div>
    </div>
  );
}
