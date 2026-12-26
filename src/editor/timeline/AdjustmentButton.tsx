import { SlidersHorizontal } from "lucide-react";
import { useControls } from "../../engine/playback";
import { newId } from "../../media/classify";
import { addAdjustmentLayer } from "../../store/commands";
import { setSelection } from "../../store/editorStore";
import { useProjectStore } from "../../store/ProjectContext";
import { flash } from "../../ui/flash";

export function AdjustmentButton({ size }: { size: number }) {
  const store = useProjectStore();
  const controls = useControls();
  const add = () => {
    const ids = [newId("clip"), newId("track")] as const;
    const at = Math.floor(controls.liveFrame());
    controls.pause();
    if (store.execute(addAdjustmentLayer(at, 3 * store.getProject().settings.fps, ids))) {
      setSelection([ids[0]]);
      flash("Adjustment layer added: give it effects or a filter");
    }
  };
  return (
    <button
      className="ve-tl-btn"
      aria-label="Adjustment layer"
      title="Adjustment layer"
      onClick={add}
    >
      <SlidersHorizontal size={size} strokeWidth={1.8} />
    </button>
  );
}
