import { Card } from "./Card";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useControls, useFrame } from "../engine/playback";
import { keyPosition } from "../model/keyframes";
import type { Clip, Ease } from "../model/types";
import { setKeyEase } from "../store/commands";

const CURVES: [Ease, string][] = [
  ["linear", "Linear"],
  ["in", "Ease in"],
  ["out", "Ease out"],
  ["smooth", "Smooth"],
  ["spring", "Spring"],
];

/** For an animated clip: step between keyframes and pick the curve of the stretch under the playhead. */
export function CurveRow({
  clip,
  run,
}: {
  clip: Clip;
  run: (c: ReturnType<typeof setKeyEase>) => void;
}) {
  const controls = useControls();
  const frame = useFrame();
  const keys = clip.keyframes;
  if (!keys?.length) return null;
  const pos = keyPosition(clip, frame) + clip.speed / 2;
  const from = [...keys].reverse().find((k) => k.at <= pos) ?? keys[0];
  const marks = keys
    .map((k) => Math.round(clip.start + (k.at - clip.sourceIn) / clip.speed))
    .filter((f) => f >= clip.start && f < clip.start + clip.duration);
  const before = marks.filter((f) => f < frame).pop();
  const after = marks.find((f) => f > frame);
  const go = (to: number | undefined) => {
    if (to === undefined) return;
    controls.pause();
    controls.seek(to);
  };
  return (
    <Card title="Keyframe curve">
      <div className="ve-curves" role="group" aria-label="Keyframe curve">
        <button
          aria-label="Previous keyframe"
          disabled={before === undefined}
          onClick={() => go(before)}
        >
          <ChevronLeft size={16} />
        </button>
        {CURVES.map(([ease, label]) => (
          <button
            key={ease}
            aria-pressed={(from.ease ?? "linear") === ease}
            onClick={() => run(setKeyEase(clip.id, Math.floor(controls.liveFrame()), ease))}
          >
            {label}
          </button>
        ))}
        <button aria-label="Next keyframe" disabled={after === undefined} onClick={() => go(after)}>
          <ChevronRight size={16} />
        </button>
      </div>
    </Card>
  );
}
