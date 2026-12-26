import { useState } from "react";
import type { Clip, Transition } from "../model/types";
import { setTransition, touchingPairs } from "../store/commands";
import { useProject } from "../store/ProjectContext";
import { Row } from "../ui/controls";
import { Card } from "./Card";

const NAMES = ["dissolve", "fade", "slide", "zoom", "spin", "wipe"] as const;

/** The join between the selected main-track clip and the one touching it on the right. */
export function TransitionRow({
  clip,
  run,
}: {
  clip: Clip;
  run: (c: ReturnType<typeof setTransition>) => void;
}) {
  const fps = useProject((p) => p.settings.fps);
  const joined = useProject((p) => touchingPairs(p).some(([a]) => a.id === clip.id));
  const [seconds, setSeconds] = useState(0.5);
  const name = clip.transOut?.name;
  const apply = (next: Transition["name"] | undefined, length: number, all = false) =>
    run(setTransition(clip.id, next, Math.round(length * fps), all));
  return (
    <Card title="Transition to next clip">
      {!joined && (
        <p className="ve-note">Select a main-track clip with another touching its end.</p>
      )}
      <Row label="Style">
        <select
          className="ve-select-field"
          aria-label="Transition"
          disabled={!joined}
          value={name ?? ""}
          onChange={(e) => apply((e.target.value || undefined) as Transition["name"], seconds)}
        >
          <option value="">No transition</option>
          {NAMES.map((n) => (
            <option key={n} value={n}>
              {n === "fade" ? "Fade through background" : n[0].toUpperCase() + n.slice(1)}
            </option>
          ))}
        </select>
      </Row>
      <Row label="Length">
        <select
          className="ve-select-field"
          aria-label="Transition length"
          disabled={!joined}
          value={seconds}
          onChange={(e) => {
            const next = Number(e.target.value);
            setSeconds(next);
            if (name) apply(name, next);
          }}
        >
          {[0.3, 0.5, 1].map((s) => (
            <option key={s} value={s}>
              {s} s
            </option>
          ))}
        </select>
      </Row>
      <div className="ve-curves">
        <button disabled={!joined} onClick={() => apply(name, seconds, true)}>
          Apply to all
        </button>
      </div>
    </Card>
  );
}
