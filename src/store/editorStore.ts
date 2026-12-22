import type { Clip, Id } from "../model/types";
import { createStore } from "./createStore";

/** Ephemeral UI state — NOT part of the project and NOT undoable. */
export interface EditorState {
  selectedClipIds: Id[];
  /** Phone "Select" mode: a tap adds or removes a clip instead of replacing the selection. */
  multiSelect: boolean;
  /** Clips taken with Copy (kept only while the app is open). */
  clipboard: Clip[];
}

export const editorStore = createStore<EditorState>({
  selectedClipIds: [],
  multiSelect: false,
  clipboard: [],
});

export const setClipboard = (clipboard: Clip[]) =>
  editorStore.setState((s) => ({ ...s, clipboard }));

export const setMultiSelect = (multiSelect: boolean) =>
  editorStore.setState((s) => ({ ...s, multiSelect }));

export const setSelection = (ids: Id[]) =>
  editorStore.setState((s) => ({ ...s, selectedClipIds: ids }));

export const toggleClipSelection = (id: Id) =>
  editorStore.setState((s) => ({
    ...s,
    selectedClipIds: s.selectedClipIds.includes(id)
      ? s.selectedClipIds.filter((x) => x !== id)
      : [...s.selectedClipIds, id],
  }));
