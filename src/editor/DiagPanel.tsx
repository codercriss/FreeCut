import { useEffect, useState } from "react";
import { diagStore, readDiag } from "../engine/diag";
import { useStore } from "../store/createStore";

/** The live playback diagnostics (see engine/diag.ts). Draws nothing — and costs nothing — until switched on. */
export function DiagPanel() {
  const on = useStore(diagStore, (s) => s.on);
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    if (!on) return undefined;
    const refresh = () => setLines(readDiag());
    refresh();
    const id = window.setInterval(refresh, 300);
    return () => window.clearInterval(id);
  }, [on]);
  if (!on) return null;
  return (
    <pre className="ve-diag" data-testid="diag-panel" aria-live="off">
      {lines.join("\n")}
    </pre>
  );
}
