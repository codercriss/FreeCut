import type { Clip } from "../model/types";
import { setClipEffect } from "../store/commands";
import { Row, Slider } from "../ui/controls";
import { Card } from "./Card";

type Shape = NonNullable<Clip["mask"]>["shape"];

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
        <Row label="Shape">
          <select
            className="ve-select-field"
            aria-label="Mask"
            value={mask?.shape ?? ""}
            onChange={(e) => {
              const shape = e.target.value as Shape | "";
              set({ mask: shape ? { shape, size: mask?.size ?? 100 } : undefined });
            }}
          >
            <option value="">No mask</option>
            <option value="circle">Circle</option>
            <option value="rounded">Rounded</option>
            <option value="cinema">Cinema bars</option>
          </select>
        </Row>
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
    <Card title="Green screen">
      <div className="ve-curves">
        <button
          aria-pressed={!!chroma}
          onClick={() => set({ chroma: chroma ? undefined : { color: "#00ff00", strength: 40 } })}
        >
          Green screen
        </button>
        {chroma && (
          <input
            type="color"
            aria-label="Colour to remove"
            value={chroma.color}
            onChange={(e) => set({ chroma: { ...chroma, color: e.target.value } })}
          />
        )}
      </div>
      {chroma && (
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
      )}
    </Card>
  );
}
