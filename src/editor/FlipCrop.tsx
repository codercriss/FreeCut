import { Card } from "./Card";
import { NO_CROP } from "../model/look";
import type { Clip, Crop } from "../model/types";
import { setClipCrop, toggleFlip } from "../store/commands";
import { Row, Slider } from "../ui/controls";

const SIDES: [keyof Crop, string][] = [
  ["left", "Crop left"],
  ["right", "Crop right"],
  ["top", "Crop top"],
  ["bottom", "Crop bottom"],
];

export function FlipCrop({
  clip,
  run,
}: {
  clip: Clip;
  run: (c: ReturnType<typeof toggleFlip>) => void;
}) {
  const crop = clip.crop ?? NO_CROP;
  return (
    <Card title="Flip and crop">
      <div className="ve-curves" role="group" aria-label="Flip">
        <button aria-pressed={!!clip.flipX} onClick={() => run(toggleFlip(clip.id, "x"))}>
          Flip horizontal
        </button>
        <button aria-pressed={!!clip.flipY} onClick={() => run(toggleFlip(clip.id, "y"))}>
          Flip vertical
        </button>
      </div>
      {SIDES.map(([side, label]) => (
        <Row key={side} label={label}>
          <Slider
            label={label}
            max={45}
            value={crop[side]}
            onChange={(v) => run(setClipCrop(clip.id, side, v))}
          />
          <span className="ve-pct">{crop[side]}%</span>
        </Row>
      ))}
    </Card>
  );
}
