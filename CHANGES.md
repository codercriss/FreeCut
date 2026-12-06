# CHANGES — v1.4.9 → v1.4.10 (phone report: silent clips, un-importable iPhone videos, toast position, CI)

From your phone session + CI #21. **Honest status per item** (full detail: `Knowledge_Contribution.md` L-063).

| # | What you saw | Status | What changed |
|---|---|---|---|
| 1 | **CI red** (chromium-phone, `media.spec.ts:113`; webkit too) | **Fixed in code — CI must confirm.** Not reproducible in my sandbox | The phone branch of "add to timeline" read the timecode right after setting `scrollLeft` (a set-then-read race, same as L-057). It now waits with `expect.poll`. |
| 2 | **iPhone `.mov` (4K / 1080p, 30 / 60 fps) won't import** — "Something went wrong…" | **Cause not yet known — made fixable.** Leading suspect: WebKit failing to store a big picker `File` in IndexedDB | `putMedia` retries once from an in-memory copy (not when the disk is full). The import message now ends with the browser's own error, e.g. "(UnknownError: …)". |
| 3 | **TikTok 60 fps: picture smooth, no sound** | **Cause not yet known — no longer silent** | If a clip's sound can't be decoded (or is too big to decode) the toast now says so, with the browser's reason. No fallback yet — I want to see the real error first. |
| 4 | **Toasts too high on iPhone** | **Fixed — device-unverified** | `--safe-bottom` was *never defined* (two rules used it, so it counted as 0). Defined now. Phone toast: low (12 px + safe area) over the open media sheet, above the tool strip when the sheet is closed. |
| 5 | "device." text under the card | Not a bug | It is the library's empty-state text showing behind the toast. |

**1.4.9 lip-sync test (P11): still open.** A clip with no sound can't show A/V drift, so the TikTok clip tells us
nothing about it. Use a clip that has sound (a phone-recorded one once import works, or any 60 fps clip with audio).

## Verification (run here)

typecheck · lint · **477 unit tests in 42 files** (+7 new) · build — green. Chromium e2e **23 passed / 3 skipped on
both chromium-desktop and chromium-phone** (includes a new phone test for the toast position). **WebKit cannot run here
— CI is the check for it.**

## How to update

1. Import the new JSON into CodeMini, commit, push, wait for Actions.
2. **If CI is still red**, send me the failed step's lines that start with `Expected` / `Received` (just above the stack),
   for chromium and for webkit — one number decides it.
3. **On the iPhone:**
   - Import the same `.mov` again. If it still fails, **screenshot the toast** — it now ends with the real error text.
   - Press Play on a clip with sound; if it is silent, the toast now says why — screenshot it.
   - Watch the import toast: it should sit just above the bottom edge. Tell me if it looks too low or too spaced.

## Changed / new files

- `e2e/media.spec.ts` *(polling fix + phone toast test)*
- `src/media/mediaStore.ts`, `src/media/mediaStore.test.ts` *(retry from memory)*
- `src/media/ingest.ts`, `src/media/ingest.test.ts` *(real error in the message)*
- `src/engine/audioEngine.ts`, `src/engine/audioEngine.test.ts` *(why a clip is silent)*
- `src/engine/soundNotice.ts` **(new)**, `src/engine/soundNotice.test.ts` **(new)**
- `src/engine/playback.tsx` *(wires the engine to the notice)*
- `src/editor/ImportToast.tsx` *(shows silent clips)*
- `src/styles/editor.css` *(`--safe-bottom`, toast position)*
- `CHANGES.md`, `Handover.md`, `Knowledge_Contribution.md`, `Roadmap.md`, `package.json`, `package-lock.json`

## What's next

Depends on what the new messages say: a storage failure points to a chunked-write import path; a sound failure points to
a `<video>`-element audio fallback; then 1b.2 item 2 (preview proxies) as planned.
