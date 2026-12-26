import { AdjustmentButton } from "./AdjustmentButton";
import { CanvasButton } from "./CanvasButton";
import { BoxSelect, MoreHorizontal, Pencil } from "lucide-react";
import { ToolGroup } from "./ToolGroup";
import { CutTools } from "./CutTools";
import { DesktopExtras } from "./DesktopExtras";
import { TrackManager } from "./TrackManager";
import { ClipTools } from "./ClipTools";
import { RangeButtons } from "./RangeButtons";
import { clipsFrom } from "../../model/select";
import { ArrowRightToLine, CheckCheck } from "lucide-react";
import {
  Lock,
  LockOpen,
  AudioLines,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect } from "react";
import { useControls, useFrame } from "../../engine/playback";
import { newId } from "../../media/classify";
import { splitTargets } from "../../model/selectors";
import {
  batch,
  canDetach,
  detachAudio,
  duplicateClips,
  pasteClips,
  removeClips,
  setTracksLocked,
  splitClip,
} from "../../store/commands";
import { useStore } from "../../store/createStore";
import { editorStore, setClipboard, setSelection } from "../../store/editorStore";
import { prefsStore } from "../../store/prefsStore";
import { useProject, useProjectStore } from "../../store/ProjectContext";
import { IconSplit } from "../../ui/icons";
import { flash } from "../../ui/flash";
import { withPartners } from "../../store/linkage";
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
const newMarkerId = () => newId("marker");

export function EditButtons({ size }: { size: number }) {
  const store = useProjectStore();
  const controls = useControls();
  const frame = useFrame();
  const selected = useStore(editorStore, (s) => s.selectedClipIds);
  const canSplit = useProject((p) => splitTargets(p, selected, frame).length > 0);
  const canDelete = useProject((p) => selected.some((id) => p.clips.some((c) => c.id === id)));

  const split = useCallback(() => {
    const at = Math.floor(controls.liveFrame()); // read before pausing: the exact frame under the playhead
    let ids = splitTargets(store.getProject(), editorStore.getState().selectedClipIds, at);
    if (prefsStore.getState().link) ids = withPartners(store.getProject(), ids);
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

  const hasClipboard = useStore(editorStore, (s) => s.clipboard.length > 0);

  const copy = useCallback(() => {
    const ids = editorStore.getState().selectedClipIds;
    const clips = store.getProject().clips.filter((c) => ids.includes(c.id));
    if (clips.length === 0) return false;
    setClipboard(clips);
    flash(clips.length === 1 ? "Clip copied" : `${clips.length} clips copied`);
    return true;
  }, [store]);

  const paste = useCallback(() => {
    const { clipboard } = editorStore.getState();
    if (clipboard.length === 0) return false;
    const at = Math.floor(controls.liveFrame());
    controls.pause();
    const ids = clipboard.map(() => newId("clip"));
    if (store.execute(pasteClips(clipboard, ids, at, prefsStore.getState().magnet)))
      setSelection(ids.filter((id) => store.getProject().clips.some((c) => c.id === id)));
    else flash("Nothing to paste here");
    return true;
  }, [store, controls]);

  const canUnlink = useProject((p) => selected.some((id) => canDetach(p, id)));

  const detach = useCallback(() => {
    const ids = editorStore.getState().selectedClipIds;
    controls.pause();
    const copies = ids.map(() => newId("clip"));
    if (store.execute(detachAudio(ids, copies))) flash("Sound moved to the audio track");
  }, [store, controls]);

  const locked = useProject((p) =>
    p.tracks.some(
      (t) => t.locked && p.clips.some((c) => c.trackId === t.id && selected.includes(c.id)),
    ),
  );

  const toggleLock = () => {
    const tracks = store
      .getProject()
      .clips.filter((c) => editorStore.getState().selectedClipIds.includes(c.id))
      .map((c) => c.trackId);
    if (store.execute(setTracksLocked(tracks, !locked)))
      flash(locked ? "Track unlocked" : "Track locked");
  };

  const selectFrom = useCallback(
    (from: number) => setSelection(clipsFrom(store.getProject(), from)),
    [store],
  );
  const selectForward = useCallback(
    () => selectFrom(Math.floor(controls.liveFrame())),
    [selectFrom, controls],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.altKey) return;
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === "d" && !e.shiftKey) {
          e.preventDefault(); // the browser's "bookmark" key
          if (!e.repeat) duplicate();
        }
        const k = e.key.toLowerCase();
        if (k === "a") {
          e.preventDefault(); // not the page's text
          if (e.shiftKey) selectForward();
          else selectFrom(0);
          return;
        }
        if (!e.shiftKey && !e.repeat && (k === "c" || k === "v")) {
          // only take over the browser's copy / paste when there is a clip to act on
          if (k === "c" ? copy() : paste()) e.preventDefault();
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
  }, [split, remove, duplicate, copy, paste, selectFrom, selectForward]);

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
        aria-label="Delete"
        title="Delete the selected clip (Delete)"
        disabled={!canDelete}
        onClick={remove}
      >
        <Trash2 size={size} strokeWidth={1.8} />
      </button>
      <ToolGroup label="Edit" icon={<Pencil size={size} strokeWidth={1.8} />}>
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
          aria-label="Copy"
          title="Copy the selected clips (Ctrl/Cmd+C)"
          disabled={!canDelete}
          onClick={copy}
        >
          <ClipboardCopy size={size} strokeWidth={1.8} />
        </button>
        <button
          className="ve-tl-btn"
          aria-label="Paste"
          title="Paste at the playhead (Ctrl/Cmd+V)"
          disabled={!hasClipboard}
          onClick={paste}
        >
          <ClipboardPaste size={size} strokeWidth={1.8} />
        </button>
        <CutTools size={size} />
        <ClipTools size={size} />
        <button
          className="ve-tl-btn"
          aria-label="Detach audio"
          title="Move the selected video's sound to the audio track"
          disabled={!canUnlink}
          onClick={detach}
        >
          <AudioLines size={size} strokeWidth={1.8} />
        </button>
        <button
          className={`ve-tl-btn${locked ? " active" : ""}`}
          aria-label="Lock track"
          aria-pressed={locked}
          title="Lock or unlock the selected clip's track"
          disabled={!canDelete}
          onClick={toggleLock}
        >
          {locked ? (
            <Lock size={size} strokeWidth={1.8} />
          ) : (
            <LockOpen size={size} strokeWidth={1.8} />
          )}
        </button>
      </ToolGroup>
      <ToolGroup label="Select" icon={<BoxSelect size={size} strokeWidth={1.8} />}>
        <button
          className="ve-tl-btn"
          aria-label="Select all"
          title="Select all clips (Ctrl/Cmd+A)"
          onClick={() => selectFrom(0)}
        >
          <CheckCheck size={size} strokeWidth={1.8} />
        </button>
        <button
          className="ve-tl-btn"
          aria-label="Select forward"
          title="Select everything from the playhead on (Ctrl/Cmd+Shift+A)"
          onClick={selectForward}
        >
          <ArrowRightToLine size={size} strokeWidth={1.8} />
        </button>
      </ToolGroup>
      <ToolGroup label="More" icon={<MoreHorizontal size={size} strokeWidth={1.8} />}>
        <RangeButtons size={size} store={store} newMarkerId={newMarkerId} />
        <AdjustmentButton size={size} />
        <CanvasButton size={size} />
        <TrackManager size={size} />
        <DesktopExtras
          size={size}
          actions={[
            ["Split", split],
            ["Duplicate", duplicate],
            ["Copy", copy],
            ["Paste", paste],
            ["Delete", remove],
          ]}
        />
      </ToolGroup>
    </>
  );
}
