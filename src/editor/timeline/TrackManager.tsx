import { ArrowDown, ArrowUp, Layers, Trash2, X } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { newId } from "../../media/classify";
import { addTrack, moveTrack, removeTrack, toggleSolo } from "../../store/commands";
import { useProject, useProjectStore } from "../../store/ProjectContext";

export function TrackManager({ size }: { size: number }) {
  const store = useProjectStore();
  const tracks = useProject((p) => p.tracks);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="ve-tl-btn"
        aria-label="Tracks"
        title="Tracks"
        onClick={() => setOpen(true)}
      >
        <Layers size={size} strokeWidth={1.8} />
      </button>
      {open &&
        createPortal(
          <div className="ve-tracks" role="dialog" aria-label="Tracks">
            <div>
              <header>
                <b>Tracks</b>
                <button aria-label="Close" onClick={() => setOpen(false)}>
                  <X size={20} />
                </button>
              </header>
              {tracks.map((t, i) => (
                <div className="ve-track-row" key={t.id}>
                  <span>{t.name}</span>
                  <button aria-pressed={!!t.solo} onClick={() => store.execute(toggleSolo(t.id))}>
                    Solo
                  </button>
                  <button
                    aria-label={`Move ${t.name} up`}
                    disabled={tracks[i - 1]?.kind !== t.kind}
                    onClick={() => store.execute(moveTrack(t.id, -1))}
                  >
                    <ArrowUp size={18} />
                  </button>
                  <button
                    aria-label={`Move ${t.name} down`}
                    disabled={tracks[i + 1]?.kind !== t.kind}
                    onClick={() => store.execute(moveTrack(t.id, 1))}
                  >
                    <ArrowDown size={18} />
                  </button>
                  <button
                    aria-label={`Delete ${t.name}`}
                    disabled={t.kind === "main" || t.locked}
                    onClick={() => store.execute(removeTrack(t.id))}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
              <footer>
                <button onClick={() => store.execute(addTrack("overlay", newId("track")))}>
                  + Overlay track
                </button>
                <button onClick={() => store.execute(addTrack("audio", newId("track")))}>
                  + Audio track
                </button>
              </footer>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
