import { NO_ADJUST } from "../model/look";
import type { Adjust, Clip } from "../model/types";
import { resetClipAdjust, setClipAdjust } from "../store/commands";
import { Row, Slider } from "../ui/controls";

const KEYS: [keyof Adjust, string][] = [
  ["brightness", "Brightness"],
  ["contrast", "Contrast"],
  ["saturation", "Saturation"],
];

export function ColourSection({
  clip,
  run,
}: {
  clip: Clip;
  run: (c: ReturnType<typeof resetClipAdjust>) => void;
}) {
  const adjust = clip.adjust ?? NO_ADJUST;
  return (
    <div className="ve-sec">
      <div className="ve-curves">
        <strong>Colour</strong>
        <button disabled={!clip.adjust} onClick={() => run(resetClipAdjust(clip.id))}>
          Reset colour
        </button>
      </div>
      {KEYS.map(([key, label]) => (
        <Row key={key} label={label}>
          <Slider
            label={label}
            min={-100}
            max={100}
            value={adjust[key]}
            onChange={(v) => run(setClipAdjust(clip.id, key, v))}
          />
          <span className="ve-pct">{adjust[key]}</span>
        </Row>
      ))}
    </div>
  );
}
