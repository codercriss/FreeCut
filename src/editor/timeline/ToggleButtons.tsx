import { Link2, Magnet } from "lucide-react";
import { useStore } from "../../store/createStore";
import { prefsStore, togglePref, type Prefs } from "../../store/prefsStore";
import { flash } from "../../ui/flash";
import { IconAxis, IconTrackMagnet } from "../../ui/icons";

/** What a toggle just did, in words — shown for a moment so it is clear WHICH of the look-alike icons was tapped. */
const SAY: Record<keyof Prefs, (on: boolean) => string> = {
  magnet: (on) =>
    on
      ? "Main track magnet on: deleting a clip closes the gap"
      : "Main track magnet off: deleting a clip leaves a gap",
  snap: (on) =>
    on
      ? "Auto snapping on: dragged edges catch on the playhead and other clips"
      : "Auto snapping off",
  link: (on) => `Linkage ${on ? "on" : "off"}`,
  axis: (on) => `Preview axis ${on ? "on" : "off"}`,
};
const toggle = (k: keyof Prefs) => {
  togglePref(k);
  flash(SAY[k](prefsStore.getState()[k]));
};

/** The four timeline toggles (magnet / snap / link / axis). Remembered per device; the magnet and auto snapping do something so far. */
export function ToggleButtons({ mobile = false }: { mobile?: boolean }) {
  const prefs = useStore(prefsStore, (p) => p);
  const sz = mobile ? { a: 17, b: 16, c: 17, d: 17 } : { a: 14, b: 13, c: 14, d: 14 };
  const attr = (title: string) => (mobile ? { "aria-label": title } : { title });
  return (
    <>
      <button
        className={`ve-tl-btn${prefs.magnet ? " active" : ""}`}
        onClick={() => toggle("magnet")}
        aria-pressed={prefs.magnet}
        {...attr("Main track magnet")}
      >
        <IconTrackMagnet size={sz.a} strokeWidth={1.7} />
      </button>
      <button
        className={`ve-tl-btn${prefs.snap ? " active" : ""}`}
        onClick={() => toggle("snap")}
        aria-pressed={prefs.snap}
        {...attr("Auto snapping")}
      >
        <Magnet size={sz.b} strokeWidth={1.9} />
      </button>
      <button
        className={`ve-tl-btn${prefs.link ? " active" : ""}`}
        onClick={() => toggle("link")}
        aria-pressed={prefs.link}
        {...attr("Linkage")}
      >
        <Link2 size={sz.c} strokeWidth={1.9} />
      </button>
      <button
        className={`ve-tl-btn${prefs.axis ? " active" : ""}`}
        onClick={() => toggle("axis")}
        aria-pressed={prefs.axis}
        {...attr("Preview axis")}
      >
        <IconAxis size={sz.d} strokeWidth={1.7} />
      </button>
    </>
  );
}
