import { Frame, X } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { SHAPES, shapeOf } from "../../model/canvas";
import { setCanvas } from "../../store/commands";
import { useProject, useProjectStore } from "../../store/ProjectContext";

const COLOURS = ["#000000", "#ffffff", "#2b2b30", "#c0392b", "#1f5fa8", "#1e7d4f"];

export function CanvasButton({ size }: { size: number }) {
  const store = useProjectStore();
  const settings = useProject((p) => p.settings);
  const video = useProject((p) => {
    const main = p.tracks.find((t) => t.kind === "main")?.id;
    const clip = p.clips.filter((c) => c.trackId === main).sort((a, b) => a.start - b.start)[0];
    return p.assets.find((a) => a.id === clip?.assetId);
  });
  const [open, setOpen] = useState(false);
  const shapes =
    video?.width && video.height ? [...SHAPES, shapeOf(video.width, video.height)] : SHAPES;
  const background = settings.background ?? "#000000";
  return (
    <>
      <button
        className="ve-tl-btn"
        aria-label="Canvas"
        title="Canvas"
        onClick={() => setOpen(true)}
      >
        <Frame size={size} strokeWidth={1.8} />
      </button>
      {open &&
        createPortal(
          <div className="ve-tracks" role="dialog" aria-label="Canvas">
            <div>
              <header>
                <b>Canvas</b>
                <button aria-label="Close" onClick={() => setOpen(false)}>
                  <X size={20} />
                </button>
              </header>
              <div className="ve-swatches" role="group" aria-label="Shape">
                {shapes.map((s) => (
                  <button
                    key={s.ratio}
                    aria-pressed={s.width === settings.width && s.height === settings.height}
                    onClick={() => store.execute(setCanvas(s))}
                  >
                    {s.ratio}
                  </button>
                ))}
              </div>
              <div className="ve-swatches" role="group" aria-label="Background">
                {COLOURS.map((c) => (
                  <button
                    key={c}
                    aria-label={`Background ${c}`}
                    aria-pressed={background === c}
                    style={{ background: c }}
                    onClick={() => store.execute(setCanvas({ background: c }))}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Custom background colour"
                  value={background}
                  onChange={(e) => store.execute(setCanvas({ background: e.target.value }))}
                />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
