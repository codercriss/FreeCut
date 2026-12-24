import type { Animation, Clip } from "../model/types";
import { setClipAnimation } from "../store/commands";
import { useProject } from "../store/ProjectContext";
import { Row } from "../ui/controls";
import { Card } from "./Card";

const NAMES = ["fade", "slide", "zoom", "spin"] as const;

export function AnimationRow({
  clip,
  run,
}: {
  clip: Clip;
  run: (c: ReturnType<typeof setClipAnimation>) => void;
}) {
  const fps = useProject((p) => p.settings.fps);
  return (
    <Card title="Animation">
      {(["animIn", "animOut"] as const).map((side) => (
        <Row key={side} label={side === "animIn" ? "In" : "Out"}>
          <select
            className="ve-select-field"
            aria-label={side === "animIn" ? "Entrance animation" : "Exit animation"}
            value={clip[side]?.name ?? ""}
            onChange={(e) => {
              const name = e.target.value as Animation["name"] | "";
              const frames = Math.round(fps / 2);
              run(setClipAnimation(clip.id, side, name ? { name, frames } : undefined));
            }}
          >
            <option value="">No animation</option>
            {NAMES.map((n) => (
              <option key={n} value={n}>
                {n[0].toUpperCase() + n.slice(1)}
              </option>
            ))}
          </select>
        </Row>
      ))}
    </Card>
  );
}
