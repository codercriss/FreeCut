import type { Clip } from "../model/types";
import { setClipSpeed } from "../store/commands";
import { editorStore } from "../store/editorStore";
import { withPartners } from "../store/linkage";
import { prefsStore } from "../store/prefsStore";
import { useProjectStore } from "../store/ProjectContext";
import { flash } from "../ui/flash";
import { Card } from "./Card";

const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 4];

export function SpeedRow({ clip }: { clip: Clip }) {
  const store = useProjectStore();
  const choose = (speed: number) => {
    const { magnet, link } = prefsStore.getState();
    const picked = editorStore.getState().selectedClipIds;
    const base = picked.includes(clip.id) ? picked : [clip.id];
    const ids = link ? withPartners(store.getProject(), base) : base;
    if (speed !== clip.speed && !store.execute(setClipSpeed(ids, speed, magnet)))
      flash("No room for that speed here");
  };
  return (
    <Card title="Speed" value={`${clip.speed}×`}>
      <div className="ve-curves" role="group" aria-label="Speed">
        {SPEEDS.map((s) => (
          <button key={s} aria-pressed={clip.speed === s} onClick={() => choose(s)}>
            {s}×
          </button>
        ))}
      </div>
    </Card>
  );
}
