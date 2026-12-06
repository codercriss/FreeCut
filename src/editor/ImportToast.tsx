import { useEffect } from "react";
import { dismissSound, silentText, soundNotice } from "../engine/soundNotice";
import { dismissImport, importStore } from "../media/importStore";
import { useStore } from "../store/createStore";
import { useProject } from "../store/ProjectContext";

/**
 * Progress and result of an import, shown over either layout. Successes fade away; problems stay until dismissed.
 * Also says so when a clip has no sound (L-063), instead of letting it play silently.
 */
export function ImportToast() {
  const s = useStore(importStore, (x) => x);
  const silent = useStore(soundNotice, (x) => x.items);
  const assets = useProject((p) => p.assets);
  const silentRows = Object.entries(silent).map(([mediaId, reason]) => ({
    name:
      assets.find((a) => a.source.type === "stored" && a.source.mediaId === mediaId)?.name ??
      "A clip",
    text: silentText(reason),
  }));
  const clean = !!s.summary && s.summary.failed.length === 0 && s.summary.warnings.length === 0;
  useEffect(() => {
    if (!clean) return undefined;
    const t = setTimeout(dismissImport, 4000);
    return () => clearTimeout(t);
  }, [clean]);

  if (!s.running && !s.summary && silentRows.length === 0) return null;
  const total = s.items.length;
  const done = s.items.filter((i) => i.state === "done" || i.state === "error").length;
  const current = s.items.find((i) => i.state === "working");

  return (
    <div className="ve-toast" role="status" aria-live="polite">
      {s.running ? (
        <div className="ve-toast-row">
          <span className="ve-spinner" aria-hidden="true" />
          <span>
            Importing {Math.min(done + 1, Math.max(total, 1))} of {Math.max(total, 1)}
            {current ? ` — ${current.name}` : "…"}
          </span>
        </div>
      ) : (
        s.summary && (
          <>
            <div className="ve-toast-row">
              <span>
                {s.summary.added > 0
                  ? `Added ${s.summary.added} file${s.summary.added === 1 ? "" : "s"} to the library.`
                  : "Nothing was imported."}
              </span>
              <button
                onClick={() => {
                  dismissImport();
                  dismissSound();
                }}
              >
                {clean ? "OK" : "Dismiss"}
              </button>
            </div>
            {s.summary.warnings.map((w, i) => (
              <div key={`w${i}`} className="ve-toast-warn">
                <b>{w.name}</b> — {w.message}
              </div>
            ))}
            {s.summary.failed.map((f, i) => (
              <div key={i} className="ve-toast-err">
                <b>{f.name}</b> — {f.message}
              </div>
            ))}
          </>
        )
      )}
      {silentRows.length > 0 && (
        <>
          {!s.running && !s.summary && (
            <div className="ve-toast-row">
              <span>
                {silentRows.length === 1 ? "A clip has no sound." : "Some clips have no sound."}
              </span>
              <button onClick={dismissSound}>Dismiss</button>
            </div>
          )}
          {silentRows.map((r, i) => (
            <div key={`s${i}`} className="ve-toast-warn">
              <b>{r.name}</b> — {r.text}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
