import type { ReactNode } from "react";

/** A section of a properties tab, built like the ones in Video → Basic. */
export function Card({
  title,
  onReset,
  children,
}: {
  title: string;
  value?: string;
  onReset?: () => void;
  children: ReactNode;
}) {
  return (
    <section className="ve-sec ve-tabsec" aria-label={title}>
      <div className="ve-sec-head">
        <strong>{title}</strong>
        {onReset && (
          <button className="ve-tabsec-reset" onClick={onReset}>
            Reset
          </button>
        )}
      </div>
      <div className="ve-sec-body">{children}</div>
    </section>
  );
}
