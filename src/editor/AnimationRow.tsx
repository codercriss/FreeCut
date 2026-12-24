import { Ban, CircleDashed, MoveRight, RotateCw, ZoomIn } from "lucide-react";
import type { Clip } from "../model/types";
import { setClipAnimation } from "../store/commands";
import { useProject } from "../store/ProjectContext";
import { Card } from "./Card";

const TILES = [
  [undefined, "None", Ban],
  ["fade", "Fade", CircleDashed],
  ["slide", "Slide", MoveRight],
  ["zoom", "Zoom", ZoomIn],
  ["spin", "Spin", RotateCw],
] as const;

export function AnimationRow({
  clip,
  run,
}: {
  clip: Clip;
  run: (c: ReturnType<typeof setClipAnimation>) => void;
}) {
  const fps = useProject((p) => p.settings.fps);
  return (
    <>
      {(["animIn", "animOut"] as const).map((side) => (
        <Card key={side} title={side === "animIn" ? "Entrance" : "Exit"}>
          <div className="ve-chips ve-tiles">
            {TILES.map(([name, label, Icon]) => (
              <button
                key={label}
                aria-pressed={clip[side]?.name === name}
                onClick={() => {
                  const frames = Math.round(fps / 2);
                  run(setClipAnimation(clip.id, side, name && { name, frames }));
                }}
              >
                <Icon size={18} strokeWidth={1.7} />
                {label}
              </button>
            ))}
          </div>
        </Card>
      ))}
    </>
  );
}
