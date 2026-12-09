# CHANGES — v1.5.1 → v1.6.0 (trim a clip by dragging its ends)

## Where things stand

You confirmed playback across a cut is smooth, so the "pre-warm the next clip" idea stays parked. CI is still parked.
This release adds the next basic editing action: **trimming**.

## What you can do now

1. **Tap a clip to select it.** White grips appear at its left and right ends.
2. **Drag the right grip** to change where the clip ends (shorter, or longer if the video has more footage).
3. **Drag the left grip** to cut from the front.
4. **Release** — the change is applied as one step, so **Undo** reverses a whole drag.

While you drag, the clip redraws live (its length, its filmstrip). Playback pauses when you start dragging.

## How it behaves (the rules)

- A clip can't be shorter than one frame, and can't show more of the video than the video has.
- It can't run over the next clip.
- **On the main track with the Main track magnet on (the default):** trimming the end pulls the later clips left
  (or pushes them right when you lengthen it); cutting the front keeps the clip where it is and closes the gap — the
  same as Delete. *This is a decision for you: say if you'd rather trimming never moves other clips.*
- Magnet off: cutting the front moves the clip's start (its end stays put), and neighbours are barriers.
- Overlay and audio tracks never move other clips.

## Verification (run here)

typecheck · lint · format · **588 unit tests in 51 files** (+43 new) · build — green. Chromium e2e: phone **26 passed**,
desktop **26 passed** (4 skipped by design), including a new real-browser test that **drags both grips with the
mouse** on an 8-second clip and checks: the length changes, **the picture after a front-trim really comes from
later in the file**, and Undo restores. WebKit CI: parked.

## How to test on the iPhone (P21)

1. Add a video to the timeline, tap it (grips appear on both ends).
2. Drag the **right** grip left, then right again. Does it follow your thumb? Is the grip easy to hit?
3. Drag the **left** grip right. Press Play — the clip should start from later in the video.
4. Undo twice. The timeline should be back to how it was.
5. Check it doesn't scroll the timeline sideways when you drag a grip.
Tell me if the grips are too small or too close to the clip edge for your thumb.

## Changed / new files

- `src/model/trim.ts` **(new)** + `src/model/trim.test.ts` **(new)**; `src/store/commands.ts` *(trimClip)*
- `src/editor/timeline/TrimHandles.tsx` **(new)**, `trimPreview.ts` **(new)**, `TrimHandles.test.tsx` **(new)**;
  `Clips.tsx`, `TrackParts.tsx`; `src/styles/editor.css`; `src/store/editing.test.ts`; `e2e/media.spec.ts`
- `CHANGES.md`, `Handover.md`, `Knowledge_Contribution.md`, `Roadmap.md`, `package.json`, `package-lock.json`

## What's next (Phase 2)

Move/reorder clips (drag a clip to a new place), then multi-select, duplicate / copy-paste, and snapping.
