# CHANGES — v1.7.0 → v1.8.0 (sound-level meter on the phone; drag clips between tracks)

## Where things stand

Move and re-order work on your phone — thank you. CI is still parked. Two things in this release:

## 1. Sound level on the phone

The two-bar **sound-level meter** that desktop already had is now in the phone's player bar, **just before Undo**
(Play in the middle, then meter, Undo, Redo, Fullscreen). It reads the real level of the sound while playing and
rests flat when paused. Same component as on desktop, a little larger for the phone.

## 2. Drag a clip to another track

Same gesture as moving (phone: **press and hold**, then drag; desktop: drag), now also **up or down**.

- **What goes where:** video and photos can go on the main track or the overlay track; sound only on audio tracks.
  If you drag a clip to a track that can't hold it, it simply stays in its own row.
- **Magnet off:** the clip lands where you drop it, in the nearest gap that fits (never overlapping).
- **Magnet on:** a clip leaving the main track closes the gap behind it; a clip arriving on the main track is dropped
  between its clips (they make room), with the blue marker line showing where.
- **On the phone**, the empty overlay track is normally hidden. Drag a clip **upward** past the top track and it goes
  to the overlay; the overlay row appears once it holds something.
- Undo reverses the whole move in one step.

**Important to know:** the player shows one picture at a time. While a clip is on the overlay track, **it covers the
main clip's picture completely** (the sound of both still plays together). Real picture-in-picture (smaller, placed
on top) is a later feature.

## Verification (run here)

typecheck · lint · format · **648 unit tests in 54 files** (+22 new) · build — green. Chromium e2e: phone **29 passed**,
desktop **29 passed** (3 skipped by design), including real mouse drags on both layouts (re-order, free move, **up
onto the overlay track**, undo) and a check that the meter sits right before Undo on the phone. WebKit CI: parked.

## How to test on the iPhone (P23)

1. **Meter:** look at the player bar — you should see the two small bars just left of Undo. Play a clip **with
   sound**: the bars should move with the sound; paused, they sit flat.
2. **Between tracks:** with a video clip on the timeline, **press and hold** it, then drag **upward**. The clip
   should follow your finger above the top track; release — it moves to the overlay track (the timeline gains a
   row). The picture on screen should now be that clip while the playhead is over it. Undo puts it back.
3. Drag a **sound** clip upward — it should stay on the audio track (sound can't go on a picture track).
4. Drag the overlay clip back **down** onto the main track, over the gap between two clips: a blue line shows where.

## Changed / new files

- `src/editor/LevelMeter.tsx` **(new)** + `LevelMeter.test.tsx` **(new)**; `PlayerPanel.tsx`, `MobileApp.tsx`; `src/styles/editor.css`
- `src/model/move.ts` *(trackAccepts, cross-track)* + `move.test.ts`; `src/store/commands.ts` *(moveClip takes a track)*
- `src/editor/timeline/useMoveController.ts`, `movePreview.ts`, `Clips.tsx`, `TrackParts.tsx`, `MoveClips.test.tsx`
- `e2e/editor.spec.ts`, `e2e/media.spec.ts`
- `CHANGES.md`, `Handover.md`, `Knowledge_Contribution.md`, `Roadmap.md`, `package.json`, `package-lock.json`

## What's next (Phase 2)

Multi-select, duplicate and copy/paste, then snapping to the playhead and clip edges. After that the roadmap turns
to making an overlay clip a real overlay (size and position on screen).
