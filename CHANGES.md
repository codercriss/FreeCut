# CHANGES — v1.4.12 → v1.5.0 (Split and Delete are real — first Phase 2 editing feature)

## Where things stand

- **Phone playback works** (you confirmed). **CI is parked at your request** — the WebKit job is still red; the
  diagnostic digest step and the raw-bytes storage fallback are in place for when we come back to it (open the webkit
  job → step *Digest of what failed and why*).
- Moving on to **editing**. The Split and Delete buttons on the timeline were mock; now they work.

## What you can do now

| | Phone | Desktop |
|---|---|---|
| **Split** | Tap a clip to select it, scroll the playhead inside it, tap **Split** (scissors) | Select a clip, put the playhead inside it, click **Split** or press **S** |
| **Delete** | Tap a clip, tap **Delete** (bin) | Select a clip, click **Delete** or press **Delete / Backspace** |
| **Undo** | Undo (player bar) — one tap undoes one Split or Delete | Undo button or Ctrl/Cmd+Z |

- With nothing selected, **Split** cuts the main-track clip under the playhead.
- A cut never changes the video: the two pieces together show exactly what the clip showed (sound and speed
  included). Each piece keeps all the clip's settings.
- **Delete** follows the **Main track magnet** toggle (magnet symbol): **on** — later clips on the main track slide left
  to close the gap; **off** (the default) — the gap stays. *This is a decision for you: say if you want the gap to
  close by default.*
- Both buttons grey out when there is nothing to do, and both pause playback first.

## Verification (run here)

typecheck · lint · format · **538 unit tests in 47 files** (+25 new) · build — green. Chromium e2e: phone **25 passed**,
desktop **26 passed** (3 / 4 skipped by design), including a new real-browser test: import a clip, add it twice, cut
it, **play across the cut**, delete a piece, undo. WebKit: CI (parked).

## How to test on the iPhone (P19)

1. Add a video to the timeline, tap it to select, scroll the playhead into the middle, tap **Split**. The clip becomes
   two; the timeline length doesn't change.
2. Press Play from before the cut. Does it play **across the join** smoothly, or does the picture hiccup there?
   (With a heavy clip it may — that is the "pre-warm the next clip" item, and I would like to know.)
3. Tap the second piece, tap **Delete**, then **Undo**. Turn the magnet on (magnet icon) and delete a *middle* piece:
   the later ones should slide left.

## Changed / new files

- `src/store/commands.ts` *(splitClip, removeClips, batch)*; `src/model/selectors.ts` *(splitTargets)*
- `src/editor/timeline/EditButtons.tsx` **(new)**; `Timeline.tsx`, `MobileTimeline.tsx` *(use it)*; `src/editor/shortcuts.ts`; `src/styles/editor.css`
- Tests: `src/store/editing.test.ts` **(new)**, `src/editor/timeline/EditButtons.test.tsx` **(new)**, `e2e/media.spec.ts`
- `CHANGES.md`, `Handover.md`, `Knowledge_Contribution.md`, `Roadmap.md`, `package.json`, `package-lock.json`

## What's next (Phase 2, in order of how much it unlocks)

Trim (drag a clip's ends), then move/reorder, then multi-select, duplicate/copy-paste, and snapping. If the phone
test shows a hiccup at the join, "pre-warm the next clip" jumps the queue.
