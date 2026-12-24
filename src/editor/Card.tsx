import type { ReactNode } from "react";

/** A titled group of controls in the properties tabs. */
export function Card({
  title,
  value,
  onReset,
  children,
}: {
  title: string;
  value?: string;
  onReset?: () => void;
  children: ReactNode;
}) {
  return (
    <section className="ve-card" aria-label={title}>
      <header>
        <strong>{title}</strong>
        {value && <output>{value}</output>}
        {onReset && (
          <button className="ve-card-reset" onClick={onReset}>
            Reset
          </button>
        )}
      </header>
      {children}
    </section>
  );
}
