import { ChevronLeft } from "lucide-react";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";

/**
 * A CapCut-style tool category: tapping it swaps the toolbar for its tools, with a back button. The tools stay mounted
 * while closed, so their keyboard shortcuts keep working. (CSS hides the toolbar's other items while one is open.)
 */
export function ToolGroup({
  label,
  icon,
  children,
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const enter = (e: MouseEvent<HTMLButtonElement>) => {
    const bar = e.currentTarget.closest(".ve-mob-tlbar");
    setOpen(true);
    if (bar) bar.scrollLeft = 0;
  };

  return (
    <div className={`ve-group${open ? " open" : ""}`}>
      {open ? (
        <button
          className="ve-tl-btn ve-back"
          aria-label="Back"
          title="Back"
          onClick={() => setOpen(false)}
        >
          <ChevronLeft size={18} strokeWidth={2.2} />
        </button>
      ) : (
        <button className="ve-tl-btn" aria-label={label} title={label} onClick={enter}>
          {icon}
        </button>
      )}
      <div className="ve-group-body" role="group" aria-label={label}>
        {children}
      </div>
    </div>
  );
}
