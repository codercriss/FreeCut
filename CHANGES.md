# CHANGES — v1.4.11 → v1.4.12 (picture start on heavy clips, a live diagnostics panel, WebKit storage fallback)

## What you reported

- **The `.mov` sound works.** (L-064 fix confirmed on the phone.)
- **A 2-minute music video:** Play did nothing until the app was reopened; then sound was fine but the picture was
  choppy until Pause → Play.
- **WebKit CI still red** (about 19 of 50 tests; the digest step ran but I haven't seen its content).

## What changed

| # | Problem | Status | Change |
|---|---|---|---|
| 1 | **Picture choppy until Pause → Play** | **Plausible cause modelled and fixed; iPhone-unverified** | On a heavy clip a hard jump takes time to land and the picture then needs time to start, so it lands late again and the controller jumps again — forever. In simulation the old controller made 24–25 jumps in 20 s with the picture late 100 % of the time (at only 0.5 s + 0.3 s of delay). Now each jump is **aimed ahead by the measured delay**, and repeated jumps back off. Result in simulation: 1–3 jumps, 0–8 % late. |
| 2 | **Play does nothing until reopen** | **Cause unknown — not reproducible in Chromium. Now observable.** | New **live diagnostics panel**: tap **Menu (≡)** in the editor. A screenshot of it at the moment it happens tells me what is going on. |
| 3 | **WebKit CI red** | **Hypothesis, not yet confirmed** | Every failing test is one that successfully imports a file, so I believe WebKit's test session refuses to store a Blob in IndexedDB. `putMedia` now has a third attempt that stores the raw bytes instead. |

## The diagnostics panel — how to use it

1. In the editor, tap **Menu (≡)** (top right on the phone; the *Menu* button in the title bar on desktop).
2. A small green-on-black panel appears: play state and which clock leads, the video element's state (ready, paused,
   seeking, size, dropped frames), the sound state, how far the picture is from the sound, **jumps**, speed changes,
   time to first picture, whether background work (filmstrips) is running, and the last 10 events.
3. Do the thing that goes wrong. **Take a screenshot while it is wrong.** Tap Menu again to hide it.

## Verification (run here)

typecheck · lint · format · **513 unit tests in 45 files** (+21 new) · build — green. Chromium e2e: **24 passed / 3 skipped**
on both chromium-desktop and chromium-phone (includes a new diagnostics test). WebKit: CI only.

## How to update

1. Import the new JSON into CodeMini, commit, push, wait for Actions.
2. **WebKit job still red?** Open it and tap the step **"Digest of what failed and why"** (it is green even though tests
   failed) — it lists each failed test with the start of its error. One screenshot of that tells me the cause.
3. **iPhone:** import the 2-minute video again, add it to the timeline, turn the panel on (Menu), press Play.
   - Is the picture still choppy at the start? Note the **jumps** number in the panel.
   - If Play does nothing: screenshot the panel **while** it does nothing.

## Changed / new files

- `src/engine/drift.ts`, `src/engine/drift.test.ts` *(jump backoff, SeekLead)*; `src/editor/Stage.tsx` *(uses them; reports to the panel)*
- `src/engine/diag.ts` **(new)**, `src/engine/diag.test.ts` **(new)**, `src/editor/DiagPanel.tsx` **(new)**, `src/editor/DiagPanel.test.tsx` **(new)**
- `src/engine/playback.tsx`, `src/engine/audioEngine.ts`, `src/media/filmstripQueue.ts` *(panel probes)*
- `src/editor/Editor.tsx`, `src/editor/MobileApp.tsx`, `src/editor/TitleBar.tsx`, `src/styles/editor.css` *(panel + Menu toggle)*
- `src/media/mediaStore.ts`, `src/media/mediaStore.test.ts` *(raw-bytes storage fallback)*
- `e2e/editor.spec.ts` *(diagnostics test)*
- `CHANGES.md`, `Handover.md`, `Knowledge_Contribution.md`, `Roadmap.md`, `package.json`, `package-lock.json`

## What's next

Depends on what the panel shows on the phone (and whether WebKit CI turns green). If "Play does nothing" is background
filmstrip work competing for the decoder, the fix is to make it let go of the decoder the moment Play is pressed.
Then 1b.2 item 2 (preview proxies) as planned.
