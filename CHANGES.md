# CHANGES — v1.4.10 → v1.4.11 (sound for iPhone-recorded videos; CI failure digest)

## What your screenshots showed

- **Import now works** — both `.mov` files are on the timeline with thumbnails (they failed before 1.4.10). Toast
  position looks right. **Chromium CI is green.**
- **Sound still missing on the `.mov` files**, and the new notice says exactly why: `EncodingError: Decoding failed` —
  the iPhone's decoder rejects the whole `.mov` file even though the audio inside is plain AAC. The TikTok `.mp4`
  isn't affected, so your hunch was right: it's the `.mov`.
- **WebKit CI still red.**

## What changed

1. **Sound from iPhone `.mov` / MP4 files** (`src/media/mp4Audio.ts`, new). If the browser refuses a file's sound, the
   app now takes the AAC frames out of the file itself (reading only the audio, never the video) and hands the
   browser a plain AAC stream it is built to decode (two forms, tried in turn). It also skips the encoder's ~21 ms
   lead-in so sound stays in step with the picture. The browser's own decoder is still tried first, so files that work
   today behave exactly as before. **Bonus:** MP4/MOV files over 60 MB can now have sound too.
2. **CI now explains its failures.** On failure, CI prints a digest — each failed test with the start of its error —
   and shows it on the run's **Summary** page. (`scripts/ci-failures.mjs`.)

## Honest status

| | Status |
|---|---|
| Sound extraction | **Verified here** against ffmpeg: audio is identical sample-for-sample to a normal decode, on short fixtures and a 20 s HEVC+AAC `.mov`; real Chromium decodes both forms. **Not yet verified on the iPhone** — that's your test (P15). |
| WebKit CI | **Cause still unknown — and I need to correct myself.** The list of tests above "5 skipped / 25 passed" in the log is the list of **failures**, not passes. About **19 of 50 WebKit tests fail** (every media test that imports a file, plus the "database v1 upgrade" test) — the same ones on the last two runs, so it isn't caused by recent changes, and Chromium passes. I can't run WebKit here. The new digest will show the actual errors. |
| 60 fps lip-sync (1.4.9) | Still not judged: needs a clip *with sound*. Once P15 works, a phone-recorded 60 fps clip is the test. |

## Verification (run here)

typecheck · lint · format · **492 unit tests in 43 files** (+15 new) · build — green. Chromium e2e: 23 passed / 3 skipped
on **both** chromium-desktop and chromium-phone. WebKit: CI only.

## How to update

1. Import the new JSON into CodeMini, commit, push, wait for Actions.
2. **WebKit job still red?** Open the run → the page that lists the three jobs → scroll to **Summary**
   (or the end-to-end (webkit) job → "Digest of what failed and why"). **One screenshot of that** tells me the cause.
3. **iPhone:** re-open the project with the `.mov` clips (or import one again) and press Play. Sound should now play.
   If not, the notice will now end with both reasons (`…; rescue: …`) — screenshot it. Also tell me whether the
   sound is **in step with the picture** (clap/lips) on the 60 fps clip.

## Changed / new files

- `src/media/mp4Audio.ts` **(new)**, `src/media/mp4Audio.test.ts` **(new)**, `src/media/mp4Fixtures.ts` **(new)**
- `src/engine/audioEngine.ts`, `src/engine/audioEngine.test.ts`, `src/engine/audioEngineEnv.ts`
- `scripts/ci-failures.mjs` **(new)**, `.github/workflows/ci.yml`, `playwright.config.ts`, `eslint.config.js`, `.gitignore`
- `CHANGES.md`, `Handover.md`, `Knowledge_Contribution.md`, `Roadmap.md`, `package.json`, `package-lock.json`

## What's next

Depends on (a) whether the iPhone accepts the re-wrapped sound, and (b) what the WebKit digest says. Then 1b.2 item 2
(preview proxies for heavy pictures) as planned.
