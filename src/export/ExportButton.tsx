import { useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useProjectStore } from "../store/ProjectContext";
import { exportVideo } from "./exportVideo";

export function ExportButton({ className, children }: { className: string; children: ReactNode }) {
  const store = useProjectStore();
  const [status, setStatus] = useState("");
  const [done, setDone] = useState(0);
  const [file, setFile] = useState<{ file: File; url: string } | null>(null);
  const abort = useRef<AbortController | null>(null);

  const close = () => {
    abort.current?.abort();
    if (file) URL.revokeObjectURL(file.url);
    setFile(null);
    setStatus("");
  };

  const start = () => {
    const controller = new AbortController();
    abort.current = controller;
    setDone(0);
    setStatus("Exporting… keep this screen open.");
    exportVideo(store.getProject(), controller.signal, (p) => setDone(Math.floor(p * 100))).then(
      (blob) => {
        if (controller.signal.aborted) return;
        const name = `video.${blob.type.includes("mp4") ? "mp4" : "webm"}`;
        const made = new File([blob], name, { type: blob.type });
        setFile({ file: made, url: URL.createObjectURL(made) });
        setStatus("Your video is ready.");
      },
      (e: Error) => !controller.signal.aborted && setStatus(e.message),
    );
  };

  const canShare = file && navigator.canShare?.({ files: [file.file] });
  return (
    <>
      <button className={className} onClick={start}>
        {children}
      </button>
      {status &&
        createPortal(
          <div className="ve-export-veil" role="dialog" aria-label="Export">
            <div className="ve-export-box">
              <p>{status}</p>
              {status.startsWith("Exporting") && <progress max={100} value={done} />}
              {file && (
                <a href={file.url} download={file.file.name}>
                  Download
                </a>
              )}
              {canShare && (
                <button
                  onClick={() => void navigator.share({ files: [file.file] }).catch(() => {})}
                >
                  Save / Share
                </button>
              )}
              <button onClick={close}>{status.startsWith("Exporting") ? "Cancel" : "Close"}</button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
