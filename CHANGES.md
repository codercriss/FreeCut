# CHANGES — v1.4.8 → v1.4.9 (60 fps / slow-decoder A/V drift re-tuned — 1b.2 item 1)

**This is a real code fix** to the picture-sync controller (`src/engine/drift.ts`) plus its tests. Nothing else in
`src/` changed. It is the first of 1b.2's three items (high-fps A/V desync).

## What the measurement showed (it was not what we guessed)

L-060(a) suspected 60 fps itself. I rebuilt the playback loop in headless Chromium and measured 30 and 60 fps:

- **Healthy decoder:** the old controller was already fine at both rates — 0 rate changes, drift ≤ 18 ms.
- **Main-thread stalls:** they don't move the picture in Chromium (decode runs off the main thread).
- **A decoder running a few percent below real time** (what your iPhone report shows: clock 0.97×, 5–9 % of visible
  frames skipped): the old controller left the picture **> 45 ms behind the sound for 53–56 % of frames at 0.97×
  and 100 % at 0.94×** — the same at 30 and 60 fps. Two reasons: the ±80 ms dead zone is wider than the ~45 ms at
  which sound-ahead-of-picture is noticeable, and a ±6 % speed nudge cannot beat a decoder that is 6 % slow.
  60 fps clips just push a phone harder, so they hit it first.

## The fix

| | before | now |
|---|---|---|
| Dead zone, picture **behind** the sound | ±80 ms | **45 ms** |
| Dead zone, picture **ahead** | ±80 ms | 80 ms (unchanged — much less visible) |
| Release the correction at | 20 ms | **15 ms** |
| Speed-up when behind | 6 % | **10 %** |
| Slow-down when ahead | 6 % | 6 % (unchanged) |

Measured after: **1–4 % of frames** more than 45 ms behind at 0.97× and 0.94×, at 30 and 60 fps; still **0 rate
changes** on a healthy decoder; about 1.8 rate changes per second while chasing a slow decoder (the L-054 bug was 35/s).

## Limits (please read)

- **Not verified on the phone.** The slow decoder is emulated; rate changes could still stutter iOS in a way
  headless Chromium can't show. Phone test P4 / P11 in `Handover.md §10` is the real check.
- A decoder slower than about **0.91×** cannot be fixed by speed nudges at all (0.90 × 1.10 < 1). That is what the
  preview proxies (1b.2 item 2) are for — it is the next item.

## Verification (run here)

typecheck · lint · **470 unit tests in 41 files** (459 + 11 new: asymmetric dead zone, and a deterministic slow-decoder
simulation at 24/30/60 fps — the new tests fail with the old constants) · build — all green. Playwright e2e not
re-run (app behaviour outside `drift.ts` is unchanged; CI remains the source of truth for WebKit).

## How to update

1. Upload the files below (all replace existing ones). Nothing new, nothing to delete.
2. Commit; check Actions is green.
3. **On your iPhone:** import a **60 fps** clip, add it, press Play and watch lips/claps against the sound for 30 s+.
   Tell me: better, same or worse? any new stutter? (Also try the heavy clip — if it still lags, that is the proxy item.)

## Changed files (7)

- `CHANGES.md` *(this note)*
- `src/engine/drift.ts` *(asymmetric dead zone, new constants, comments)*
- `src/engine/drift.test.ts` *(updated + slow-decoder simulation tests)*
- `Knowledge_Contribution.md` *(L-062 added; L-060(a) marked as superseded)*
- `Handover.md` *(header: version / delivered / next)*
- `Roadmap.md` *(1b.2 item 1 status)*
- `package.json` / `package-lock.json` *(version 1.4.9)*

## What's next (1b.2)

Item 2 — heavy-clip handling / preview proxies (`OffscreenCanvas` / worker downscale on import above a
resolution × bitrate threshold; export still uses the original). Then item 3 — pre-warm the next clip at a cut and
move the filmstrip encode off the main thread.
