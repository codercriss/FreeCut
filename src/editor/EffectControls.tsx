import { ArrowDown, ArrowUp } from "lucide-react";
import { EFFECTS } from "../model/effects";
import type { Clip, ClipEffect } from "../model/types";
import { newId } from "../media/classify";
import { addClipEffect, arrangeEffect, setEffectStrength } from "../store/commands";
import { Row, Slider } from "../ui/controls";

type Run = (c: ReturnType<typeof addClipEffect>) => void;

export function EffectStrength({ clip, fx, run }: { clip: Clip; fx: ClipEffect; run: Run }) {
  if (!EFFECTS.some((e) => e.type === fx.type)) return null;
  const value = fx.strength ?? 50;
  const at = clip.effects.findIndex((e) => e.id === fx.id);
  const arrange = (action: "toggle" | -1 | 1) => run(arrangeEffect(clip.id, fx.id, action));
  return (
    <>
      <Row label="">
        <Slider
          label={`${fx.name} strength`}
          value={value}
          onChange={(v) => run(setEffectStrength(clip.id, fx.id, v))}
        />
        <span className="ve-pct">{value}</span>
      </Row>
      <div className="ve-fx-tools">
        <button
          aria-label={`Apply ${fx.name} earlier`}
          disabled={at === 0}
          onClick={() => arrange(-1)}
        >
          <ArrowUp size={14} />
        </button>
        <button
          aria-label={`Apply ${fx.name} later`}
          disabled={at === clip.effects.length - 1}
          onClick={() => arrange(1)}
        >
          <ArrowDown size={14} />
        </button>
        <button aria-pressed={!fx.off} onClick={() => arrange("toggle")}>
          {fx.off ? "Off" : "On"}
        </button>
      </div>
    </>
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
