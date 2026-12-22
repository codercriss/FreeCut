import { createStore } from "../../store/createStore";
import type { LayoutMetrics } from "./geometry";

/** Taller rows show bigger thumbnails. There is no shorter size: the track buttons would not fit. */
export const heightStore = createStore({ tall: false });
export const toggleTall = () => heightStore.setState((s) => ({ tall: !s.tall }));

export const withHeight = (m: LayoutMetrics, tall: boolean): LayoutMetrics => {
  if (!tall) return m;
  const grow = (r: LayoutMetrics["rows"]["main"]) => {
    const extra = Math.round(r.height * 0.4);
    return { ...r, height: r.height + extra, clipHeight: r.clipHeight + extra };
  };
  const { main, overlay, audio } = m.rows;
  return { ...m, rows: { main: grow(main), overlay: grow(overlay), audio: grow(audio) } };
};
