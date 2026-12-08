# CHANGES — v1.5.0 → v1.5.1 (gap-closing is the default; toggles say what they did)

## What you reported

- With the magnet on, deleting a middle piece didn't slide the later ones left.
- And: do what I recommended — close the gap by default.

## What I found

I reproduced your exact flow with real taps on the real toggle, on both the phone and desktop layouts. **With the
Main track magnet on, deleting the middle clip does close the gap** (the timeline went from 1918 to 1798 frames); with it
off, nothing moves. So the delete logic itself is right.

The most likely trap is that the toolbar has **two magnet-looking icons**: the **two-blocks-joined** icon is *Main track
magnet* (the one Delete uses); the **horseshoe** is *Auto snapping* (no effect on Delete yet). I can't prove that's what
happened on your phone, so I've made it impossible to miss next time (below). There was also a second, hidden problem:
the old default was *off*, and a device that had ever saved its toggles would have kept "off" even after I changed the
default.

## What changed

1. **Closing the gap is now the default** (Main track magnet starts **on**). A one-time migration resets the magnet
   setting on devices that saved the old default (yours included); your other toggles are untouched, and anything you
   choose from now on is remembered.
2. **Every timeline toggle now tells you what it is and what it did**, in a small message above the tool strip for
   about two seconds:
   - "Main track magnet **on**: deleting a clip closes the gap" / "…**off**: deleting a clip leaves a gap"
   - "Auto snapping on/off", "Linkage on/off", "Preview axis on/off"

## Verification (run here)

typecheck · lint · format · **545 unit tests in 49 files** (+7 new) · build — green. Chromium e2e: phone **25 passed**,
desktop **25 passed** (4 skipped by design). The split/delete e2e now checks: default gap-closing, the on-screen
message, and the magnet-off path (gap stays). WebKit CI: parked.

## How to check on the iPhone (P20)

1. Open the app and the editor. Delete a **middle** clip (add a video twice, delete the first copy): the later one
   should slide left **without touching any toggle**.
2. Tap the **two-blocks icon**: a message should say "Main track magnet off…". Delete another middle clip: the gap
   stays. Tap it again: "…on…".
3. Tap the **horseshoe**: it should say "Auto snapping…" — that's a different thing.
4. If a delete still doesn't slide left with the magnet on, send me a screenshot taken right after tapping the icon
   (the message will show which toggle it was).

## Changed / new files

- `src/store/prefsStore.ts` *(default + migration)*; `src/store/prefsStore.test.ts` **(new)**
- `src/ui/flash.ts` **(new)**, `src/editor/Flash.tsx` **(new)**, `src/editor/Flash.test.tsx` **(new)**, `src/editor/Editor.tsx`
- `src/editor/timeline/ToggleButtons.tsx`; `src/styles/editor.css`; `e2e/media.spec.ts`
- `CHANGES.md`, `Handover.md`, `Knowledge_Contribution.md`, `package.json`, `package-lock.json`

## What's next

Trim by dragging a clip's ends (the other editing action people do constantly), then move/reorder. If P19's question —
does playback hiccup at the join of a cut — shows a stutter on a heavy clip, "pre-warm the next clip" goes first.
