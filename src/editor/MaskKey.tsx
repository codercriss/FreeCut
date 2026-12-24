import type { Clip } from "../model/types";
import { setClipEffect } from "../store/commands";
import { Row, Slider } from "../ui/controls";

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
  return (
    <div className="ve-sec">
      <div className="ve-curves">
        {part === "mask" && (
          <label>
            Mask{" "}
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
          </label>
        )}
        {part === "chroma" && (
          <button
            aria-pressed={!!chroma}
            onClick={() => set({ chroma: chroma ? undefined : { color: "#00ff00", strength: 40 } })}
          >
            Green screen
          </button>
        )}
        {part === "chroma" && chroma && (
          <input
            type="color"
            aria-label="Colour to remove"
            value={chroma.color}
            onChange={(e) => set({ chroma: { ...chroma, color: e.target.value } })}
          />
        )}
      </div>
      {part === "mask" && mask && (
        <Row label="Mask size">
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
      {part === "chroma" && chroma && (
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
    </div>
  );
}
