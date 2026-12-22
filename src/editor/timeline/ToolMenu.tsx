import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * A toolbar button that opens a list of tools. The tools stay mounted while it is closed, so their keyboard shortcuts
 * keep working. Each tool's `aria-label` is shown as its text.
 */
export function ToolMenu({
  label,
  icon,
  children,
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  const [at, setAt] = useState<CSSProperties | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!at) return;
    const outside = (e: PointerEvent) => {
      const el = e.target as Node;
      if (!panel.current?.contains(el) && !trigger.current?.contains(el)) setAt(null);
    };
    window.addEventListener("pointerdown", outside, true);
    return () => window.removeEventListener("pointerdown", outside, true);
  }, [at]);

  const toggle = () => {
    const box = trigger.current?.getBoundingClientRect();
    if (at || !box) return setAt(null);
    const left = Math.max(8, Math.min(box.left, window.innerWidth - 228));
    // open towards the side with more room
    setAt(
      box.top > window.innerHeight / 2
        ? { left, bottom: window.innerHeight - box.top + 6, maxHeight: box.top - 16 }
        : { left, top: box.bottom + 6, maxHeight: window.innerHeight - box.bottom - 16 },
    );
  };

  return (
    <>
      <button
        ref={trigger}
        className={`ve-tl-btn${at ? " active" : ""}`}
        aria-label={label}
        aria-expanded={!!at}
        title={label}
        onClick={toggle}
      >
        {icon}
      </button>
      {createPortal(
        <div
          ref={panel}
          className="ve-toolmenu"
          role="group"
          aria-label={label}
          hidden={!at}
          style={at ?? undefined}
          onClick={(e) => {
            // slip is tapped repeatedly, so it keeps the menu open
            const button = (e.target as Element).closest("button");
            if (button && !/^Sli(p|de) /.test(button.ariaLabel ?? "")) setAt(null);
          }}
        >
          {children}
        </div>,
        document.body,
      )}
    </>
  );
}
