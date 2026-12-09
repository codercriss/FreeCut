# CHANGES — v1.6.0 → v1.7.0 (move and re-order clips by dragging)

## Where things stand

Trim works and the grips are fine on your phone — thank you. CI is still parked. This release adds the next
basic editing action: **moving clips**.

## What you can do now

- **Phone:** **press and hold** a clip for about half a second (it gets selected and gives a small buzz), then
  **drag** it left or right. A normal swipe still scrolls the timeline as before.
- **Desktop:** press a clip with the mouse and drag it.
- **Release** to drop it. **Undo** puts it back in one step.

## How it behaves

- **Main track, magnet on (the default) — re-ordering.** Drag a clip past a neighbour's middle and they swap. A blue
  line shows where it will drop. The old spot closes up, and the clips after the new spot move over only as far as
  needed. Drop it back where it was and nothing changes.
- **Magnet off, or overlay/audio tracks — free moving.** The clip goes where it fits and never overlaps another clip:
  it lands in the nearest gap big enough, even on the other side of a neighbour.
- Playback pauses when you start dragging.

## A bug I found (from the previous version) and fixed

The trim grips' extra touch area reached *inward* as well as outward. On a short selected clip, that covered the
whole clip, so pressing its middle started a trim instead of a move. The new test caught it. The extra reach is now
outward only. (The grips look and work the same.)

## Verification (run here)

typecheck · lint · format · **626 unit tests in 53 files** (+38 new) · build — green. Chromium e2e: phone **27 passed**,
desktop **27 passed** (3 skipped by design), including a new test that **drags real clips with the mouse** on both
layouts: re-order (project length unchanged), undo, then a free move with the magnet off (project gets longer), undo.
WebKit CI: parked.

## How to test on the iPhone (P22)

1. Add a video twice (or use a project with two clips). Tap the timeline's empty area first so nothing is selected.
2. **Swipe** along the timeline: it should still scroll as usual.
3. **Press and hold** one clip (about half a second): you should feel a buzz and see it lift. Then drag it past
   its neighbour's middle: a blue line shows the drop spot. Release: the two swap places. Undo.
4. Turn the magnet **off** (the two-blocks icon) and drag a clip into empty space: it should land where you put it.
5. If the timeline scrolls instead of the clip moving, or the clip jumps back, tell me which — that is the iOS
   touch behaviour I couldn't test here.

## Changed / new files

- `src/model/move.ts` **(new)** + `move.test.ts` **(new)**; `src/store/commands.ts` *(moveClip)*
- `src/editor/timeline/useMoveController.ts` **(new)**, `movePreview.ts` **(new)**, `MoveClips.test.tsx` **(new)**;
  `Clips.tsx`, `TrackParts.tsx`; `src/styles/editor.css` *(lifted look, marker, grips outward-only)*; `e2e/media.spec.ts`
- `CHANGES.md`, `Handover.md`, `Knowledge_Contribution.md`, `Roadmap.md`, `package.json`, `package-lock.json`

## What's next (Phase 2)

Dragging a clip **between tracks** (e.g. a clip onto an overlay track), then multi-select, duplicate / copy-paste,
and snapping to the playhead and clip edges.
