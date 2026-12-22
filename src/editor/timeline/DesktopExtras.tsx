import { Keyboard } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { editorStore, setSelection } from "../../store/editorStore";
import { isTyping } from "../shortcuts";

const KEYS = [
  ["Space", "Play / pause"],
  ["S", "Split"],
  ["B", "Razor"],
  ["Delete", "Delete"],
  ["Ctrl/Cmd + D", "Duplicate"],
  ["Ctrl/Cmd + C, V", "Copy, paste"],
  ["Ctrl/Cmd + A", "Select all (add Shift: forward)"],
  ["I, O", "In and out points"],
  ["M", "Marker"],
  ["Shift / Ctrl click, or drag", "Select several"],
  ["?", "This list"],
];

const boxOf = (x1: number, y1: number, x2: number, y2: number) => ({
  left: Math.min(x1, x2),
  top: Math.min(y1, y2),
  width: Math.abs(x2 - x1),
  height: Math.abs(y2 - y1),
});

/** Mouse-only tools: drag a box to select, right-click a clip for a menu, and the shortcuts list. */
export function DesktopExtras({
  size,
  actions,
}: {
  size: number;
  actions: [string, () => void][];
}) {
  const [box, setBox] = useState<ReturnType<typeof boxOf> | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [help, setHelp] = useState(false);
  const mouse = window.matchMedia?.("(pointer: fine)").matches ?? false;

  useEffect(() => {
    let lastPointer = "";
    let stop = () => {};
    const down = (e: PointerEvent) => {
      lastPointer = e.pointerType;
      const el = e.target as Element;
      if (!el.closest?.(".ve-menu")) setMenu(null);
      if (e.pointerType !== "mouse" || e.button !== 0 || !el.closest?.(".ve-tl-canvas")) return;
      if (el.closest("[data-clip-id], button, .ve-ruler, .ve-playhead, .ve-trim")) return;
      const before =
        e.shiftKey || e.ctrlKey || e.metaKey ? editorStore.getState().selectedClipIds : [];
      const move = (m: PointerEvent) => {
        const b = boxOf(e.clientX, e.clientY, m.clientX, m.clientY);
        if (b.width < 4 && b.height < 4) return;
        setBox(b);
        const hit = [...document.querySelectorAll<HTMLElement>("[data-clip-id]")]
          .filter((clip) => {
            const r = clip.getBoundingClientRect();
            return (
              r.right > b.left &&
              r.left < b.left + b.width &&
              r.bottom > b.top &&
              r.top < b.top + b.height
            );
          })
          .map((clip) => clip.dataset.clipId!);
        setSelection([...new Set([...before, ...hit])]);
      };
      const up = () => {
        setBox(null);
        stop();
      };
      stop = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    };
    const context = (e: MouseEvent) => {
      const id = (e.target as Element).closest?.<HTMLElement>("[data-clip-id]")?.dataset.clipId;
      if (!id || lastPointer !== "mouse") return; // a long press on a phone moves the clip
      e.preventDefault();
      if (!editorStore.getState().selectedClipIds.includes(id)) setSelection([id]);
      setMenu({ x: e.clientX, y: e.clientY });
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(null);
        setHelp(false);
      } else if (e.key === "?" && !isTyping(e.target)) setHelp((h) => !h);
    };
    window.addEventListener("pointerdown", down);
    window.addEventListener("contextmenu", context);
    window.addEventListener("keydown", key);
    return () => {
      stop();
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("contextmenu", context);
      window.removeEventListener("keydown", key);
    };
  }, []);

  return (
    <>
      {mouse && (
        <button
          className="ve-tl-btn"
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts (?)"
          onClick={() => setHelp(true)}
        >
          <Keyboard size={size} strokeWidth={1.8} />
        </button>
      )}
      {createPortal(
        <>
          {box && <div className="ve-marquee" style={box} />}
          {menu && (
            <div
              className="ve-menu"
              role="menu"
              style={{
                left: Math.min(menu.x, window.innerWidth - 170),
                top: Math.min(menu.y, window.innerHeight - actions.length * 34 - 16),
              }}
            >
              {actions.map(([label, run]) => (
                <button
                  key={label}
                  role="menuitem"
                  onClick={() => {
                    setMenu(null);
                    run();
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {help && (
            <div className="ve-tracks" role="dialog" aria-label="Keyboard shortcuts">
              <div>
                <header>
                  <b>Keyboard shortcuts</b>
                  <button onClick={() => setHelp(false)}>Close</button>
                </header>
                {KEYS.map(([k, what]) => (
                  <div className="ve-track-row" key={k}>
                    <span>{what}</span>
                    <kbd>{k}</kbd>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>,
        document.body,
      )}
    </>
  );
}
