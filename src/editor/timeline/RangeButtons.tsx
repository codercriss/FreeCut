import { Flag, Repeat, Rows3 } from "lucide-react";
import { useCallback, useEffect } from "react";
import { useControls } from "../../engine/playback";
import { loopStore, setLoop } from "../../engine/loop";
import { toggleMarker } from "../../store/commands";
import { useStore } from "../../store/createStore";
import { heightStore, toggleTall } from "./trackHeight";
import { isTyping } from "../shortcuts";

/** Loop, in / out points (keys I, O) and markers (M). */
export function RangeButtons({
  size,
  store,
  newMarkerId,
}: {
  size: number;
  store: { execute(cmd: ReturnType<typeof toggleMarker>): boolean };
  newMarkerId: () => string;
}) {
  const controls = useControls();
  const range = useStore(loopStore, (s) => s);

  const tall = useStore(heightStore, (s) => s.tall);

  const here = useCallback(() => Math.floor(controls.liveFrame()), [controls]);
  const setPoint = useCallback(
    (key: "in" | "out") => {
      const at = here();
      const value = loopStore.getState()[key] === at ? null : at; // same place again clears it
      const other = loopStore.getState()[key === "in" ? "out" : "in"];
      const crossed =
        value !== null && other !== null && (key === "in" ? value >= other : value <= other);
      setLoop({ [key]: value, ...(crossed ? { [key === "in" ? "out" : "in"]: null } : {}) });
    },
    [here],
  );
  const mark = useCallback(
    () => store.execute(toggleMarker(here(), newMarkerId())),
    [store, here, newMarkerId],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === "i") setPoint("in");
      else if (k === "o") setPoint("out");
      else if (k === "m") mark();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setPoint, mark]);

  const button = (label: string, on: boolean, click: () => void, icon: React.ReactNode) => (
    <button
      className={`ve-tl-btn${on ? " active" : ""}`}
      aria-label={label}
      title={label}
      aria-pressed={on}
      onClick={click}
    >
      {icon}
    </button>
  );
  return (
    <>
      {button("Taller tracks", tall, toggleTall, <Rows3 size={size} />)}
      {button(
        "Loop playback",
        range.loop,
        () => setLoop({ loop: !range.loop }),
        <Repeat size={size} />,
      )}
      {button("Set in point (I)", range.in !== null, () => setPoint("in"), <b>[</b>)}
      {button("Set out point (O)", range.out !== null, () => setPoint("out"), <b>]</b>)}
      {button("Marker (M)", false, mark, <Flag size={size} />)}
    </>
  );
}
