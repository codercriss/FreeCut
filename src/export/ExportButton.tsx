import { X } from "lucide-react";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useProjectStore } from "../store/ProjectContext";
import { bitrate, exportSize, exportVideo, type ExportOptions } from "./exportVideo";

type Phase = "closed" | "settings" | "running" | "done" | "failed";

const CHOICES = [
  {
    key: "res",
    label: "Resolution",
    items: [
      [480, "480p"],
      [720, "720p"],
      [1080, "1080p"],
    ],
  },
  {
    key: "fps",
    label: "Frame rate",
    items: [
      [24, "24"],
      [30, "30"],
      [60, "60"],
    ],
  },
  {
    key: "detail",
    label: "Quality",
    items: [
      [0.07, "Smaller"],
      [0.12, "Standard"],
      [0.2, "High"],
    ],
  },
] as const;

export function ExportButton({ className, children }: { className: string; children: ReactNode }) {
  const store = useProjectStore();
  const [phase, setPhase] = useState<Phase>("closed");
  const [options, setOptions] = useState<ExportOptions>({ res: 720, fps: 30, detail: 0.12 });
  const [done, setDone] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<{ file: File; url: string } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const abort = useRef<AbortController | null>(null);

  const reset = (next: Phase) => {
    abort.current?.abort();
    if (file) URL.revokeObjectURL(file.url);
    setFile(null);
    setPhase(next);
  };

  const start = () => {
    if (!canvas.current) return;
    const controller = new AbortController();
    abort.current = controller;
    setDone(0);
    setConfirming(false);
    setPhase("running");
    const job = exportVideo(store.getProject(), canvas.current, options, controller.signal, (p) =>
      setDone(Math.floor(p * 1000) / 10),
    );
    // keep the screen awake where the browser can
    const lock = navigator.wakeLock?.request("screen").catch(() => undefined);
    void job
      .then(
        (blob) => {
          if (controller.signal.aborted) return;
          const name = `video.${blob.type.includes("mp4") ? "mp4" : "webm"}`;
          const made = new File([blob], name, { type: blob.type });
          setFile({ file: made, url: URL.createObjectURL(made) });
          setPhase("done");
        },
        (e: Error) => {
          if (controller.signal.aborted) return;
          setError(e.message);
          setPhase("failed");
        },
      )
      .finally(() => void lock?.then((l) => l?.release()));
  };

  const project = phase === "closed" ? null : store.getProject();
  const size = project
    ? exportSize(project.settings.width, project.settings.height, options.res)
    : { width: 16, height: 9 };
  const seconds = project
    ? Math.max(0, ...project.clips.map((c) => c.start + c.duration)) / project.settings.fps
    : 0;
  const megabytes = Math.max(1, Math.round((bitrate(size, options) * seconds) / 8e6));
  const ratio = size.width / size.height;
  const stroke = Math.min(size.width, size.height) * 0.02;
  const title = {
    closed: "",
    settings: "Export video",
    running: "Exporting…",
    done: "Your video is ready",
    failed: "Export failed",
  }[phase];

  return (
    <>
      <button className={className} onClick={() => setPhase("settings")}>
        {children}
      </button>
      {phase !== "closed" &&
        createPortal(
          <div className="ve-export-screen" role="dialog" aria-label="Export">
            <button
              className="ve-export-x"
              aria-label="Close"
              onClick={() => (phase === "running" ? setConfirming(true) : reset("closed"))}
            >
              <X size={22} />
            </button>
            <h2>{title}</h2>
            {phase === "running" && <p>Keep this screen open and don’t lock your phone.</p>}
            {phase === "failed" && <p>{error}</p>}

            <div
              className="ve-export-preview"
              hidden={phase !== "running" && phase !== "done"}
              style={{ "--ratio": ratio } as CSSProperties}
            >
              <canvas ref={canvas} />
              <svg viewBox={`0 0 ${size.width} ${size.height}`}>
                <rect
                  width={size.width}
                  height={size.height}
                  fill="none"
                  stroke="#fff"
                  strokeWidth={stroke}
                  pathLength={100}
                  strokeDasharray={`${phase === "done" ? 100 : done} 100`}
                />
              </svg>
              {phase === "running" && <strong>{done.toFixed(1)}%</strong>}
            </div>

            {phase === "settings" && (
              <>
                {CHOICES.map((row) =>
                  row.key === "res" ? (
                    <label className="ve-export-row" key={row.key}>
                      <span>{row.label}</span>
                      <select
                        value={options.res}
                        onChange={(e) => setOptions({ ...options, res: Number(e.target.value) })}
                      >
                        {row.items.map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <div
                      className="ve-export-row"
                      key={row.key}
                      role="group"
                      aria-label={row.label}
                    >
                      <span>{row.label}</span>
                      {row.items.map(([value, label]) => (
                        <button
                          key={value}
                          aria-pressed={options[row.key] === value}
                          onClick={() => setOptions({ ...options, [row.key]: value })}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  ),
                )}
                <p>
                  {size.width} × {size.height} · about {megabytes} MB
                </p>
                {(options.res > 720 || options.fps > 30) && (
                  <p>This may stutter on older phones.</p>
                )}
                <button className="ve-export-main" onClick={start}>
                  Export
                </button>
              </>
            )}

            {phase === "done" && file && (
              <>
                {navigator.canShare?.({ files: [file.file] }) && (
                  <button
                    className="ve-export-main"
                    onClick={() => void navigator.share({ files: [file.file] }).catch(() => {})}
                  >
                    Save / Share
                  </button>
                )}
                <a href={file.url} download={file.file.name}>
                  Download
                </a>
              </>
            )}
            {phase === "running" && confirming && (
              <div className="ve-export-confirm" role="alertdialog" aria-label="Stop exporting?">
                <div>
                  <h3>Stop exporting?</h3>
                  <p>Your progress will be lost.</p>
                  <button className="ve-export-main" onClick={() => setConfirming(false)}>
                    Keep exporting
                  </button>
                  <button
                    className="ve-export-stop"
                    onClick={() => {
                      setConfirming(false);
                      reset("closed");
                    }}
                  >
                    Stop export
                  </button>
                </div>
              </div>
            )}
            {phase === "failed" && (
              <button className="ve-export-main" onClick={() => reset("settings")}>
                Try again
              </button>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
