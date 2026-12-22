import { RefreshCw, Snowflake } from "lucide-react";
import { useRef, useState } from "react";
import { useControls, useFrame } from "../../engine/playback";
import { captureFrame } from "../../media/captureFrame";
import { newId } from "../../media/classify";
import { importMedia } from "../../media/importer";
import { getMedia } from "../../media/mediaStore";
import { canFreeze, insertFreeze, replaceClipAsset } from "../../store/commands";
import { useStore } from "../../store/createStore";
import { editorStore } from "../../store/editorStore";
import { prefsStore } from "../../store/prefsStore";
import { useProject, useProjectStore } from "../../store/ProjectContext";
import { flash } from "../../ui/flash";

/** Freeze frame and Replace for the one selected clip. */
export function ClipTools({ size }: { size: number }) {
  const store = useProjectStore();
  const controls = useControls();
  const frame = useFrame();
  const selected = useStore(editorStore, (s) => s.selectedClipIds);
  const id = selected.length === 1 ? selected[0] : "";
  const freezable = useProject((p) => canFreeze(p, id, frame));
  const replaceable = useProject((p) => p.clips.some((c) => c.id === id && !c.linkId));
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const target = useRef("");

  const freeze = async () => {
    const at = Math.floor(controls.liveFrame());
    const project = store.getProject();
    const clip = project.clips.find((c) => c.id === id);
    const asset = project.assets.find((a) => a.id === clip?.assetId);
    if (!clip || asset?.source.type !== "stored" || !canFreeze(project, id, at)) return;
    controls.pause();
    setBusy(true);
    try {
      const blob = await getMedia(asset.source.mediaId);
      if (!blob) throw new Error("The video file is missing.");
      const seconds = (clip.sourceIn + (at - clip.start) * clip.speed) / project.settings.fps;
      const still = (await importMedia([await captureFrame(blob, seconds)], store)).assets[0];
      const length = 3 * project.settings.fps;
      if (still)
        store.execute(insertFreeze(id, at, still.id, [newId("clip"), newId("clip")], length));
    } catch (e) {
      flash((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const replace = async (file: File) => {
    controls.pause();
    const asset = (await importMedia([file], store)).assets[0];
    const ripple = prefsStore.getState().magnet;
    if (asset && !store.execute(replaceClipAsset(target.current, asset.id, ripple)))
      flash("That file can’t replace this clip");
  };

  return (
    <>
      <button
        className="ve-tl-btn"
        aria-label="Freeze frame"
        title="Hold the picture under the playhead for 3 seconds"
        disabled={!freezable || busy}
        onClick={() => void freeze()}
      >
        <Snowflake size={size} strokeWidth={1.8} />
      </button>
      <button
        className="ve-tl-btn"
        aria-label="Replace clip"
        title="Replace the selected clip with another file"
        disabled={!replaceable}
        onClick={() => {
          target.current = id;
          input.current?.click();
        }}
      >
        <RefreshCw size={size} strokeWidth={1.8} />
      </button>
      <input
        ref={input}
        type="file"
        accept="video/*,image/*,audio/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void replace(file);
        }}
      />
    </>
  );
}
