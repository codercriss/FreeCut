import { Copy, Trash2 } from "lucide-react";
import { useCallback, useEffect } from "react";
import { useControls, useFrame } from "../../engine/playback";
import { newId } from "../../media/classify";
import { splitTargets } from "../../model/selectors";
import { batch, duplicateClips, removeClips, splitClip } from "../../store/commands";
import { useStore } from "../../store/createStore";
import { editorStore, setSelection } from "../../store/editorStore";
import { prefsStore } from "../../store/prefsStore";
import { useProject, useProjectStore } from "../../store/ProjectContext";
import { IconSplit } from "../../ui/icons";
import { isTyping } from "../shortcuts";

/**
 * The timeline's Split and Delete buttons (phone and desktop), and their keys: S splits, Ctrl/Cmd+D duplicates, Delete deletes.
 *
 * - Split cuts the selected clip(s) at the playhead; with nothing selected, the main-track clip under the playhead.
 *   It does nothing — and the button is greyed out — when the playhead is not strictly inside a clip.
 * - Delete removes the selected clips; with the "Main track magnet" toggle on, the main track closes the gap.
 * - Both pause playback first (the sound plan is made when Play starts, so editing under it would go out of step),
 *   and each is ONE undo step however many clips it touches.
 */
export function EditButtons({ size }: { size: number }) {
  const store = useProjectStore();
  const controls = useControls();
  const frame = useFrame();
  const selected = useStore(editorStore, (s) => s.selectedClipIds);
  const canSplit = useProject((p) => splitTargets(p, selected, frame).length > 0);
  const canDelete = useProject((p) => selected.some((id) => p.clips.some((c) => c.id === id)));

  const split = useCallback(() => {
    const at = Math.floor(controls.liveFrame()); // read before pausing: the exact frame under the playhead
    const ids = splitTargets(store.getProject(), editorStore.getState().selectedClipIds, at);
    if (ids.length === 0) return;
    controls.pause();
    const commands = ids.map((id) => splitClip(id, at, newId("clip")));
    store.execute(commands.length === 1 ? commands[0] : batch("clip.split", "Split", commands));
  }, [store, controls]);

  const remove = useCallback(() => {
    const project = store.getProject();
    const ids = editorStore
      .getState()
      .selectedClipIds.filter((id) => project.clips.some((c) => c.id === id));
    if (ids.length === 0) return;
    controls.pause();
    if (store.execute(removeClips(ids, prefsStore.getState().magnet))) setSelection([]);
  }, [store, controls]);

  const duplicate = useCallback(() => {
    const project = store.getProject();
    const ids = editorStore
      .getState()
      .selectedClipIds.filter((id) => project.clips.some((c) => c.id === id));
    if (ids.length === 0) return;
    controls.pause();
    const copies = ids.map(() => newId("clip"));
    if (store.execute(duplicateClips(ids, copies, prefsStore.getState().magnet)))
      setSelection(copies);
  }, [store, controls]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.altKey) return;
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === "d" && !e.shiftKey) {
          e.preventDefault(); // the browser's "bookmark" key
          if (!e.repeat) duplicate();
        }
        return;
      }
      if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        split();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        remove();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [split, remove, duplicate]);

  return (
    <>
      <button
        className="ve-tl-btn"
        aria-label="Split"
        title="Split at the playhead (S)"
        disabled={!canSplit}
        onClick={split}
      >
        <IconSplit size={size} strokeWidth={1.8} />
      </button>
      <button
        className="ve-tl-btn"
        aria-label="Duplicate"
        title="Duplicate the selected clip (Ctrl/Cmd+D)"
        disabled={!canDelete}
        onClick={duplicate}
      >
        <Copy size={size} strokeWidth={1.8} />
      </button>
      <button
        className="ve-tl-btn"
        aria-label="Delete"
        title="Delete the selected clip (Delete)"
        disabled={!canDelete}
        onClick={remove}
      >
        <Trash2 size={size} strokeWidth={1.8} />
      </button>
    </>
  );
}
