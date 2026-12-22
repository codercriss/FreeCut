import type { Id } from "../model/types";
import { createStore } from "./createStore";

/** Ephemeral UI state — NOT part of the project and NOT undoable. */
export interface EditorState {
  selectedClipIds: Id[];
  /** Phone "Select" mode: a tap adds or removes a clip instead of replacing the selection. */
  multiSelect: boolean;
}

export const editorStore = createStore<EditorState>({ selectedClipIds: [], multiSelect: false });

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
