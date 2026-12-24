import type { Clip } from "../model/types";
import { setClipEffect } from "../store/commands";
import { Row, Slider } from "../ui/controls";
import { Card } from "./Card";

const SHAPES = [
  [undefined, "None"],
  ["circle", "Circle"],
  ["rounded", "Rounded"],
  ["cinema", "Cinema"],
] as const;
const KEY_COLOURS = [
  ["#00ff00", "Green"],
  ["#0000ff", "Blue"],
] as const;

export function MaskKey({
  part,
  clip,
  run,
}: {
  part: "mask" | "chroma";
  clip: Clip;
  run: (c: ReturnType<typeof setClipEffect>) => void;
}) {
  const { mask, chroma } = clip;
  const set = (patch: Partial<Pick<Clip, "mask" | "chroma">>) => run(setClipEffect(clip.id, patch));
  if (part === "mask")
    return (
      <Card title="Mask">
        <div className="ve-chips ve-tiles" role="group" aria-label="Mask shape">
          {SHAPES.map(([shape, label]) => (
            <button
              key={label}
              aria-pressed={mask?.shape === shape}
              onClick={() => set({ mask: shape && { shape, size: mask?.size ?? 100 } })}
            >
              <i className={`ve-shape ${shape ?? "none"}`} />
              {label}
            </button>
          ))}
        </div>
        {mask && (
          <Row label="Size">
            <Slider
              label="Mask size"
              min={20}
              max={100}
              value={mask.size}
              onChange={(size) => set({ mask: { ...mask, size } })}
            />
            <span className="ve-pct">{mask.size}%</span>
          </Row>
        )}
      </Card>
    );
  return (
    <Card title="Green screen" onReset={chroma ? () => set({ chroma: undefined }) : undefined}>
      <div className="ve-chips" role="group" aria-label="Colour to remove">
        {KEY_COLOURS.map(([color, label]) => (
          <button
            key={color}
            aria-pressed={chroma?.color === color}
            onClick={() => set({ chroma: { color, strength: chroma?.strength ?? 40 } })}
          >
            <i className="ve-dot" style={{ background: color }} />
            {label}
          </button>
        ))}
        <label>
          <input
            type="color"
            aria-label="Custom colour to remove"
            value={chroma?.color ?? "#00ff00"}
            onChange={(e) =>
              set({ chroma: { color: e.target.value, strength: chroma?.strength ?? 40 } })
            }
          />
          Custom
        </label>
      </div>
      {chroma ? (
        <Row label="Strength">
          <Slider
            label="Strength"
            min={1}
            max={100}
            value={chroma.strength}
            onChange={(strength) => set({ chroma: { ...chroma, strength } })}
          />
          <span className="ve-pct">{chroma.strength}</span>
        </Row>
      ) : (
        <p>Pick the colour behind your subject.</p>
      )}
    </Card>
  );
}
