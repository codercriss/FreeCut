# CHANGES — v1.8.0 → v1.9.0 (Auto snapping works)

## Where things stand

The sound-level meter on the phone and dragging between tracks both worked on your phone — thank you. CI is still
parked. This release makes the **Auto snapping** toggle (the horseshoe magnet) real.

## What it does

When you **drag a clip** or **drag a clip's end** (trim), an edge that gets close to something **jumps exactly onto
it**, and a thin **yellow line** shows where it caught. It catches on:

- the **playhead**,
- the very **start** of the timeline (frame 0),
- the **start and end of other clips** (on any track).

Close means about 9 pixels on screen, so it feels the same however far you've zoomed. When you drag a whole clip,
**both** of its ends can catch (whichever is nearer). On the phone you also get a **tiny tick** each time it catches a
new spot (where the device allows).

**Turn it off** with the horseshoe icon — a message says "Auto snapping on/off". With it off, nothing snaps.

## Where it does not apply

- **Re-ordering on the main track with the magnet on** — the clips take fixed slots there, so there's nothing to catch.
- **Trimming a main-track clip with the magnet on** only catches the **playhead** (everything after it moves, so other
  clips' edges aren't useful targets).

## Handy trick

Put the playhead exactly where you want a cut or an end, select the clip, and drag its end grip close to the
playhead: it lands exactly on it.

## Verification (run here)

typecheck · lint · format · **677 unit tests in 56 files** (+29 new) · build — green. Chromium e2e: phone **30 passed**,
desktop **30 passed** (3 skipped by design), including a real-mouse test that drops a clip end 4 px past the playhead
and checks it lands **exactly on it** (and fails if snapping is switched off). WebKit CI: parked.

## How to test on the iPhone (P24)

1. Put the playhead somewhere inside a clip. Select the clip and drag its **right grip** until it is close to the
   playhead: it should jump onto the playhead and show a yellow line (and tick).
2. Do the same with the **left grip**.
3. **Press and hold** a clip, drag it so its start is near another clip's end: it should catch with a line.
4. Tap the **horseshoe**: the message says snapping is off; repeat step 1 — nothing should catch.
5. **Tell me if it feels too sticky or too weak** — the catch distance is easy to change.

## Changed / new files

- `src/model/snap.ts` **(new)** + `snap.test.ts` **(new)**
- `src/editor/timeline/snapping.ts` **(new)**, `Snapping.test.tsx` **(new)**; `TrimHandles.tsx`, `useMoveController.ts`,
  `TrackParts.tsx`, `ToggleButtons.tsx`; `src/styles/editor.css`; `Flash.test.tsx`, `TrimHandles.test.tsx`, `MoveClips.test.tsx`
- `e2e/media.spec.ts`
- `CHANGES.md`, `Handover.md`, `Knowledge_Contribution.md`, `Roadmap.md`, `package.json`, `package-lock.json`

## What's next (Phase 2)

Multi-select, duplicate and copy/paste. After that, the linkage toggle (a video and its sound moving together), then
making an overlay clip a real overlay (size and position on screen).
