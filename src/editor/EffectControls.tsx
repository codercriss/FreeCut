import { EFFECTS } from "../model/effects";
import type { Clip, ClipEffect } from "../model/types";
import { newId } from "../media/classify";
import { addClipEffect, setEffectStrength } from "../store/commands";
import { Row, Slider } from "../ui/controls";

type Run = (c: ReturnType<typeof addClipEffect>) => void;

export function EffectStrength({ clip, fx, run }: { clip: Clip; fx: ClipEffect; run: Run }) {
  if (!EFFECTS.some((e) => e.type === fx.type)) return null;
  const value = fx.strength ?? 50;
  return (
    <Row label="">
      <Slider
        label={`${fx.name} strength`}
        value={value}
        onChange={(v) => run(setEffectStrength(clip.id, fx.id, v))}
      />
      <span className="ve-pct">{value}</span>
    </Row>
  );
}

export function AddEffect({ clip, run }: { clip: Clip; run: Run }) {
  const free = EFFECTS.filter((e) => !clip.effects.some((c) => c.type === e.type));
  return (
    <Row label="Add">
      <select
        className="ve-select-field"
        aria-label="Add effect"
        value=""
        disabled={free.length === 0}
        onChange={(e) => {
          const pick = free.find((f) => f.type === e.target.value);
          if (pick) run(addClipEffect(clip.id, newId("fx"), pick.type, pick.name));
        }}
      >
        <option value="">Choose an effect…</option>
        {free.map((e) => (
          <option key={e.type} value={e.type}>
            {e.name}
          </option>
        ))}
      </select>
    </Row>
  );
}
