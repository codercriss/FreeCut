# Knowledge & Contribution Guide

> **How to read this file.** The filename was open to interpretation, so it does two jobs:
> **Part A — Contributing:** how to change the code, add content, document, and hand work over.
> **Part B — Knowledge base:** a living record of decisions, learnings, glossary and research notes so nothing we figure out has to be rediscovered.
> If you only have 5 minutes: read **A1 (rules of the road)**, **A6 (PR checklist)** and skim **B3 (learnings)**.

---

# Part A — Contributing

## A1. Rules of the road

1. **Read first:** `Handover.md` → `how_it_works.md` → the relevant `Roadmap.md` phase.
2. **One phase, one theme.** Don't mix a feature with an unrelated refactor.
3. **The project is data.** UI, preview and export read the same project model; UI components never own project state *(enforced since Phase 0 — see `how_it_works.md §3–4`)*.
4. **Every edit is a command** (undoable). If it changes the project and can't be undone, it's a bug.
5. **Keep it offline-safe.** No runtime network calls, no remote fonts/images/scripts. Anything that needs the network must be opt-in and documented.
6. **Original assets only** (see A8). When in doubt, leave it out.
7. **Desktop *and* phone.** A feature isn't done until both layouts work (see `Roadmap.md §1` Definition of Done).
8. **Accessible by default.** Keyboard-reachable, labelled, `prefers-reduced-motion` respected.
9. **Document as you go.** Code without the matching doc update is unfinished (A5).
10. **Say what you didn't do.** Deferred work goes in the phase's *not-done* list, never silently dropped.

---

## A2. Setup & commands

```bash
npm install
npm run dev        # dev server (no service worker)
npm run build      # production build + PWA
npm run preview    # test the built app + offline behaviour
```
```bash
npm run typecheck      # tsc: browser code (strict) + config/e2e. NOTE: Vitest does NOT type-check
npm run lint           # ESLint 9 (flat config)
npm run format         # Prettier (index.html and *.md are ignored on purpose)
npm test               # Vitest — pure logic, persistence (fake-indexeddb), components (jsdom)
npm run verify         # typecheck → lint → test → build   ← run this before every delivery
npm run e2e            # Playwright (Chromium + WebKit, desktop + phone); first: npx playwright install chromium webkit
```
**Minimum before handing over a phase:** `npm run verify` green, `npm run e2e` green on Chromium **and** WebKit (CI does both), and the review script written and walked through.

Node ≥ 18.18.

---

## A3. Code standards

**Today (baseline conventions — keep until Phase 0 changes them):**
- Function components + hooks. Constants that are meant to be tuned sit at the top of the file with a comment.
- Class names are prefixed by area: `ve-` editor, `hm-` Home, `fc-` screen layers, `sc-` hero-scene animation.
- Comments explain *why*, not *what* (see the iOS notes in `index.html`).
- Seeded randomness (`lcg`/`rng`) for generated art so renders are identical.
- Animation: `transform`/`opacity` only; wrap in `prefers-reduced-motion`.

**In force since Phase 0:**
- TypeScript, `strict` for new code. Prefer `type` aliases for data, `interface` for contracts.
- **Time is integer frames (or ticks), never floating seconds**, inside the model. Convert only at the UI/IO boundary.
- Pure logic (time maths, snapping, trimming, keyframe evaluation, schema migration) lives in plain modules with **no React/DOM imports** so it is trivially unit-testable.
- Heavy work (decode, thumbnails, waveform, export, AI) runs in Workers; no long tasks (> 50 ms) on the main thread.
- No `any` without a `// why` comment. No silent `catch {}` — log or surface.
- Files over ~400 lines are a smell; split by responsibility.
- UI primitives (Slider, NumberBox, etc.) are keyboard-operable and have ARIA roles/labels.
- Formatting: Prettier defaults + ESLint (config lands in Phase 0). Don't hand-format.

**Naming:** components `PascalCase`; hooks `useThing`; commands `verbNoun` (`splitClip`, `trimClipStart`); model fields `camelCase`; CSS classes `prefix-kebab`.

---

## A4. Branches, commits, versions

- Branch: `phase-N/short-topic` (e.g. `phase-2/ripple-delete`).
- **Commit messages:** the owner commits updates himself and asked for **one plain-language message per update, written by the assistant in the chat (not in a file)** — a short summary line anyone can read, e.g. "Show sharp originals in the player and fix blurry previews". For developers working in git, the style is `area: imperative summary` with a body that explains *why*.
- Version: `package.json` bumps **minor** per phase (`1.1.0` after Phase 0, …) and **patch** for fixes within a phase. The zip is named `freecut-phase-N.zip`.
- Project-file schema has its own `schemaVersion`; any change needs a **migration + a test with an old fixture** (Phase 0 onward).

---

## A5. Documentation duties (what to update, when)

| You changed… | Update |
|---|---|
| Anything user-visible or architectural | `how_it_works.md` (the relevant section — rewrite, don't append) |
| The project model (`model/types.ts`) | **schema version bump + migration + a frozen fixture + test** (recipe below), `how_it_works.md §3` |
| Status of a feature / new bug / new gotcha | `Handover.md` §4 (status), §6 (issues), §11 (gotchas) |
| Finished a phase | `Handover.md` §8 (phase log), `Roadmap.md` §8 (tracker) |
| Made a decision with trade-offs | `Handover.md` §7 + an ADR (A9) if non-trivial |
| Learned something non-obvious | Part B3 below (learning entry) |
| Added/removed a bundled asset | `public/assets/LICENSES.json` (A8) |
| Changed how to contribute | This file |

---

## A6. Pull-request / delivery checklist

- [ ] Scope matches one roadmap item; deferred items listed
- [ ] Works on **desktop layout** and **phone layout** (resize < 820 px; test touch if possible)
- [ ] Undo/redo works for every project-changing action
- [ ] State survives reload where it should (persistence)
- [ ] Keyboard path exists (desktop); touch targets ≥ 44 px (phone)
- [ ] `prefers-reduced-motion` respected for any new animation
- [ ] No console errors/warnings in a normal session
- [ ] Unit tests for new pure logic; component tests for new UI; e2e smoke still green on Chromium **and** WebKit
- [ ] **Mutation check:** break the new behaviour on purpose and confirm a test fails (see L-016)
- [ ] `npm run build` green; PWA still installs and works offline (`build` + `preview`)
- [ ] Home ⇄ Editor transitions and iOS behaviour not regressed
- [ ] No new network calls; no un-manifested assets
- [ ] Docs updated per A5
- [ ] Review script written (numbered, ~10 min, expected results)
- [ ] Verification record included (commands + outputs)

---

## A7. How to add things (recipes)

### Add a Home headline
Append a two-line array to `HEADLINES` in `src/Home.jsx`. It joins the random rotation automatically.

### Add a Home hero scene
1. Write a component in `src/HeroScenes.jsx` drawn on a **400×300** canvas, keeping the **lower half dark** so the headline stays readable.
2. Use ids derived from the `u` prop (via `useId`) for gradients/clip-paths so scenes can coexist.
3. Register it in `SCENE_ART` and append its id to `SCENES`.
4. Give moving parts classes (`sc-…`) and keyframes in `SCENE_CSS`. Rules: transform/opacity only; nothing wider than the canvas moves sideways; everything off under `prefers-reduced-motion`.
5. Check it as a thumbnail (non-`live`) and as the hero (`live`).

### Rename the product
`BRAND_NAME` / `BRAND_ACCENT` in **both** `src/VideoEditor.jsx` and `src/Home.jsx`; `<title>`, `apple-mobile-web-app-title`, `description` in `index.html`; `name`/`short_name`/`description` in `vite.config.js`; `freecut.home.pick` key if desired; icons in `public/`. *(Phase 0 collapses this to one `brand` module.)*

### Change the accent colour
`--accent` in both CSS blocks (`.ve-app`, `.hm`), `BRAND_ACCENT` in both files, `theme_color` in `index.html`/`vite.config.js`, and the favicon/icons.

### Add a command (any project edit) — *the most common change*
1. Add a factory to `src/store/commands.ts`: `export const doThing = (id, value): Command => ({ type, label, coalesceKey?, apply })`.
2. `apply(project)` is **pure** and **clamps/rounds** its input; return the **same `project` object** when nothing changes (unknown id, same value) — the store then records no history.
3. Give drag-style commands a `coalesceKey` (`"clip.opacity:<clipId>"`) so a drag is one undo step; discrete commands get none.
4. Test in `commands.test.ts`: effect, no-op returns the same object, clamping, and `validateProject(result)` is still empty.
5. Call it from the UI with `useProjectStore().execute(cmd)`. Never mutate the project in a component.
6. Several commands that must undo together → `store.transaction("Label", () => { … })`.

### Add or change a field on the project (schema change)
1. Edit `model/types.ts`; bump `SCHEMA_VERSION`.
2. Add `MIGRATIONS[oldVersion]` in `model/migrations.ts`: a **pure** function from the old shape to the new (must not mutate its input).
3. **Freeze the old shape:** copy the previous `fixtures/project.vN.json` as-is (never edit or regenerate old fixtures) and add a test that `migrateProject(oldFixture)` produces a valid current project with the expected new defaults.
4. Update `validateProject`, `createSampleProject`, `createEmptyProject`, `defaults.ts`.
5. Update `how_it_works.md §3` and `Handover.md §6/§7`.
6. Remember: a project saved by a *newer* app is refused (`too-new`) and quarantined — never silently downgraded.

### Add support for a new media type or source
1. `media/classify.ts`: extension/MIME; 2. `media/probe.ts`: how to read its duration/size and the user-facing error text; 3. `thumbnail.ts` if it needs a poster/waveform (best-effort, with a timeout); 4. extend `AssetKind`/`AssetSource` in `model/types.ts` → **schema change recipe above**; 5. tests: `ingest.test.ts` (fake deps) + an e2e with a real tiny file generated by ffmpeg (see `e2e/fixtures/`).

### Write a component test
Use `src/test/harness.tsx`: `const { store, wrap } = makeHarness(); render(wrap(<Thing />))`. Put `// @vitest-environment jsdom` at the top of the file. Wrap store changes made outside React events in `act(() => void store.undo())`. Query by role/name (what a user and a screen reader see), not by class.

### Add an e2e test
`e2e/editor.spec.ts`. The `errors` fixture is automatic — your test fails on any console error. Use `exact: true` for button names that are substrings of others. Use `isMobile` to branch/skip. Keep it deterministic: pause playback first, wait for `[role=status][data-state=saved]` before reloading.

### *(Planned recipes — written when the phase lands)*
- **Add an effect** (shader pass + parameter schema + UI + export parity test) — Phase 4
- **Add a transition** — Phase 4
- **Add a LUT / filter preset** — Phase 4
- **Add a text template / font** — Phase 5
- **Add a sticker / animated sticker** — Phase 5
- **Add a project template** — Phase 9
- **Add a keyboard shortcut / bind a command to a key** — Phase 2 (undo/redo shortcuts live in `editor/shortcuts.ts`)
- **Add a locale** — Phase 10

---

## A8. Assets & licensing

**Accepted:** CC0 / public domain; MIT, Apache-2.0, BSD, OFL (fonts) and similar permissive licences; assets created for this project.
**Not accepted:** anything of unclear provenance ("free download" sites with no licence), anything ripped from another product, **any CapCut/ByteDance assets** (effects, templates, stickers, fonts, music, icons, copy) or their trade dress/logo; GPL/AGPL code unless we explicitly decide to adopt that licence project-wide.

**Manifest (`public/assets/LICENSES.json`, created in Phase 1):** every bundled asset gets an entry:
```json
{
  "file": "audio/music/sunrise.mp3",
  "title": "Sunrise",
  "author": "Name",
  "source": "https://…",
  "license": "CC0-1.0",
  "licenseUrl": "https://…",
  "attributionRequired": false,
  "added": "2026-10-16"
}
```
Attribution-required assets are surfaced in **Settings → About → Licences** (Phase 9).

**Dependencies:** before adding an npm package, record its licence, size (gzip), maintenance state, and why a smaller/own implementation won't do. Prefer lazy-loaded imports for heavy ones. For WASM encoders/decoders and AI models, a **licence + patent review** is required first.

*(Engineering hygiene, not legal advice.)*

---

## A9. Decision records (ADR template)

Create `docs/adr/NNNN-title.md` (folder introduced when the first ADR is written) and add a one-line row to `Handover.md §7`.

```md
# ADR NNNN — <title>
- Status: proposed | accepted | superseded by NNNN
- Date: YYYY-MM-DD
- Deciders: <names>

## Context
What problem, what constraints, what we know (with evidence).

## Options considered
1. … (pros / cons)
2. …

## Decision
What we chose and why.

## Consequences
Good, bad, follow-ups, how we'll know if it was wrong.
```

---

## A10. Bug reports & review feedback

**Bug:** title · environment (device, OS, browser + version, installed PWA or tab) · steps · expected · actual · screenshot/recording · frequency · project file attached if relevant.
**Review feedback to me** after each phase: pass/fail per review-script step; changes labelled **blocking** or **later**; answers to open **[DECISION]** items; real-device notes (iOS/Android) — I can't test physical devices from here.

---

# Part B — Knowledge base

## B1. How to add a knowledge entry

Add to the right section below. Keep entries short, dated, and evidence-based. **Mark confidence** — `verified` (I ran it / read the code), `reported` (someone observed it), `assumed` (reasoned, untested). Never present an assumption as fact.

**Learning entry template**
```md
### L-NNN — <title>        (date · area · confidence)
**Context:** when does this matter?
**Finding:** what is true / what to do.
**Evidence:** code ref, test, doc, device.
**Impact:** what it changes / what to avoid.
```

**Research note template** (before starting a phase that depends on a platform API)
```md
### R-NNN — <API / library / model>        (date)
- Question we need answered:
- Browser/OS support found (with source + date checked):
- Limits (size, memory, codecs, quotas):
- Licence / patents:
- Prototype result:
- Recommendation:
```

---

## B2. Research backlog (to complete **at the start of the dependent phase**)

| ID | Topic | Needed by | Question |
|---|---|---|---|
| R-001 | WebCodecs (decode + encode) | **Researched in 1b.0** (see B2b) | Result: video decode exists on iOS 16.4+, HEVC unproven there, audio codecs only in newer Safari → not the base for 1b; revisit for export. **Device-confirmed 2026-10-31** (HEVC ✘, no AudioDecoder). Done unless a feature needs WebCodecs later (export) |
| R-002 | OPFS + IndexedDB limits | **Researched in Phase 1a** (see B2b) | Result: IndexedDB Blobs chosen for Phase 1; OPFS later. Still open: real quota numbers on target iPhones, large-file (1 GB+) behaviour, `persist()` behaviour |
| R-003 | Demux/mux libraries | Phase 1 / 7 | Which MP4/WebM/MOV demuxers & muxers are small, maintained, permissively licensed? Fragmented MP4 for streaming export? |
| R-004 | WebGL2 compositing at 4K | **Partly researched in 1b.0** (see B2b) | Result: video → texture uploads on iOS have a history of slow paths → 2D canvas first. **Device-confirmed 2026-10-31 (small clips):** uploads 1.0 ms, seeks 55–74 ms, muted playback 1.0× hidden or visible, 30 fps while painting every frame to a canvas. **Heavy-clip Playback check 2026-11-12:** hidden path still perfect (0 skipped, 0.97×); **visible/canvas path drops 5–9 % of frames**; scrubbing worst case 452 ms; canvas per-frame median 16 ms. The frame drops are on the visible path only, so the proxy path is what 1b.2 needs (L-059/L-060). Still open: multi-layer budget, context-loss handling |
| R-005 | Web Audio as master clock | **Partly researched in 1b.0** (see B2b) | Result: gesture-start rule, silent-switch fix, element volume ignored on iOS. Device-confirmed: unlock ✔, audioSession ✔, decode ✔. **Built in 1b.1** (audio clock master, join/late-join, drift controller); **phone-confirmed at heavy-ish bitrate 2026-11-12** (decode 59 ms for an 8.7 MB HEVC clip's audio; hidden path stays at 0.97×). **Open:** the drift controller was tuned at 30 fps and **desyncs at 60 fps** (L-060) — re-tune before 1b.2 closes; Bluetooth output latency not compensated |
| R-006 | File System Access / Web Share | Phase 7 | Support matrix; fallbacks for save/share |
| R-007 | MediaRecorder codecs | Phase 6 / 9 | Per-browser mime types for audio/video capture; variable-bitrate quirks |
| R-008 | On-device speech-to-text | Phase 5 | Model options, size, languages, WebGPU vs WASM speed, licence |
| R-009 | On-device segmentation / matting | Phase 8 | Model options, quality vs speed on phones, licence |
| R-010 | Font loading | Phase 5 | Local Font Access availability; embedding user fonts in project files; shaping for complex scripts |
| R-011 | Wake Lock & background throttling | Phase 7 | Can a long export survive a locked screen / background tab on mobile? |
| R-012 | Beat detection approaches | Phase 6 | Lightweight algorithms vs models; accuracy on music vs speech |
| R-013 | Lottie/animated sticker runtimes | Phase 5 | Licence, size, deterministic frame stepping for export parity |
| R-014 | Accessibility patterns for timelines | Phase 10 | ARIA for drag-and-drop timelines; keyboard models in pro editors |

### B2b. Research notes (completed)

#### R-002 — OPFS vs IndexedDB for imported media   (2026-10-16 · web search; **not verified on a device**)
- **Question:** where do imported video/photo/audio bytes live so they survive closing the app, on iPhone Safari and Chrome?
- **OPFS (`navigator.storage.getDirectory()`):** reported available in Safari since 15.2. The simple main-thread write API, `FileSystemFileHandle.createWritable()`, is **reported to have arrived only in Safari 26** (a quoted release note in a WebKit bug-tracker thread); older iOS versions need `createSyncAccessHandle()` inside a Web Worker. One third-party source also mentions a Safari 26.4 bug where writing a typed-array *view* ignores its `byteOffset` and writes the whole buffer — a reason not to build on it blind.
- **Eviction (reported):** Safari's tracking-prevention policy can delete a site's script-writable storage after about 7 days without user interaction; **Home Screen web apps are exempt**. Chrome evicts only under storage pressure and `navigator.storage.persist()` helps.
- **Licence/patents:** n/a. **Prototype:** IndexedDB Blob writes measured at 1–15 ms for a 65 KB file in Chromium; IndexedDB already proven on the owner's iPhone for the project record (Phase 0 review).
- **Decision:** Phase 1 stores media as **IndexedDB Blobs** behind `media/mediaStore.ts` (works on every target browser today). OPFS (with a Worker write path) is a later optimisation if big files demand it (Phase 1c proxies). A visible iPhone tip recommends installing to the Home Screen.
- **Confidence:** the Safari-26 / 7-day claims are *reported*, not tested by us. Re-verify on caniuse/MDN before relying on either.

#### R-001 — WebCodecs on iPhone Safari   (2026-10-30 · web search; **not verified on a device** — the Playback check does that)
- **Question:** can we decode imported iPhone video (HEVC) and its audio with WebCodecs, on iOS 16 (the owner's iPhone X cannot go higher)?
- **Video decode:** reported in Safari since **16.4** (MDN compatibility data; a news item on Apple's WebCodecs support). So `VideoDecoder` should exist on the owner's phone if it runs 16.4+.
- **HEVC:** an Apple Developer Forums thread (`developer.apple.com/forums/thread/729464`, "HEVC On Web Codecs") reports an HEVC decoder configuration being **rejected on 16.4**; the thread did not give a resolution we could rely on. iPhones record HEVC by default, so this is the case that matters.
- **Audio:** MDN's "Codec selection" page says AAC encoding is supported only on Safari versions that have `AudioEncoder`, **Safari 26+**. We assume `AudioDecoder` arrived in the same release; *not confirmed*.
- **Licence/patents:** HEVC is patent-encumbered; decoding goes through the OS/browser, we ship no codec.
- **Device result (2026-10-31 · owner's iPhone, iOS 16.7, Home Screen app) — confirmed:** `VideoDecoder` ✔ and `VideoEncoder` ✔ exist; `AudioDecoder` ✘ and `AudioEncoder` ✘ do not. `isConfigSupported`: H.264 1080p ✔, VP9 ✔, **HEVC 1080p ✘ and HEVC 4K ✘ (both rejected with “Config is not valid”)**, AV1 ✘. The browser's `canPlayType` says HEVC ✔ and H.264 ✔, so iPhone clips play through `<video>`. (We tried no `description`/hvcC; a config that supplies one is untried — irrelevant while `<video>` plays HEVC.)
- **Prototype result (design):** `diagnostics/playbackCheck` prints `VideoDecoder.isConfigSupported` for H.264/HEVC/VP9/AV1 and `AudioDecoder` for AAC/Opus, including any rejection message.
- **Recommendation:** do **not** build 1b on WebCodecs. Use native `<video>` (the browser's own HEVC/H.264 path) for pictures and Web Audio buffers for sound; keep WebCodecs behind feature detection for export (E1).
- **Confidence:** medium (forum thread + compatibility tables). Settled only by the owner's Playback-check screenshot.

#### R-004 — Video → canvas / WebGL texture cost on iOS   (2026-10-30 · web search; **not verified on a device**)
- **Question:** how expensive is putting a decoded video frame into a canvas/texture each frame on an A11-class phone?
- **Reported:** WebKit bug 216250 (iOS 14 beta) describes video-to-texture uploads **falling off the GPU path into slow software conversion**; bug 226830 reports `texImage2D` from a video being slow, with a figure of **about 7 ms per upload on an iPhone 12 Pro** (an iPhone X is slower); bug 235845 shows `requestVideoFrameCallback` support landing in early 2022 (exact Safari version not confirmed by us).
- **Limits:** a 30 fps frame budget is 33 ms for decode, copy, compositing and UI.
- **Device result (2026-10-31 · small 576×640 clip — *not* a stress test):** `texImage2D(video)` median **1.0 ms** (slowest ~2 ms); seek-to-`seeked` median **74 ms** (slowest 116) — both good; `requestVideoFrameCallback` ✔; WebGL 2 ✔, largest texture 16384. The `drawImage` number (0.0 ms) is **meaningless**: 2D canvas calls are queued, so timing the call times the queueing (fixed in 1.3.1 — L-048). **Unexplained: a muted hidden `<video>` ran at 0.42× real time (13 fps, 0 skipped) — see Handover N34.** Heavy-clip numbers still missing.
- **Prototype result (design):** The Playback check measures `drawImage(video)` while playing, `texImage2D(video)` while playing, seek-to-`seeked` latency and **skipped frames**, on the owner's own largest imported video. (In headless Chromium with software decoding: copies ≈ 0.6 ms, uploads ≈ 0.4 ms — meaningless for iOS, but proves the measurement works.)
- **Recommendation:** composite on a **2D canvas** in 1b; defer WebGL until effects need it (Phase 4) and re-measure then. Use `requestVideoFrameCallback` where present.
- **Confidence:** medium-low (old bug reports; numbers from a different phone).

#### R-005 — Web Audio as the master clock on iOS   (2026-10-30 · web search; **not verified on a device**)
- **Question:** what must we do so sound starts, obeys our mixer and is not muted by the side switch?
- **Start rule:** reported that iOS only lets an `AudioContext` start from inside a direct user gesture, so it must be created/resumed **synchronously** in the Play tap.
- **Silent switch:** reported that the ringer switch **mutes Web Audio but not a `<video>` with sound**. Setting `navigator.audioSession.type = "playback"` is the documented fix; caniuse/MDN data say it exists from **iOS 16.4**. Before that, the known workaround is looping a silent `<audio>` element.
- **Element volume:** Apple's documentation says iOS does **not let JavaScript set media-element volume**, and a Stack Overflow answer plus WebKit bug 151589 (open since 2015) report that routing a media element through a `GainNode` has been broken/distorted since iOS 13. So per-clip volume and track mute cannot ride on the `<video>`.
- **Device result (2026-10-31 · owner's iPhone, iOS 16.7) — mostly confirmed, one claim contradicted:** `AudioContext` **runs right after the tap** (48000 Hz) ✔; `navigator.audioSession` **present and reads back “playback”** ✔ (so no silent-`<audio>` hack is needed on this phone); `decodeAudioData` of the owner's mp4 (24.3 s stereo) took **66 ms** ✔; both test tones were audible (silent-switch position during the test not stated). **Contradicted:** setting an element's volume to 0.5 **reads back 0.5** on iOS 16.7, against the old documentation that said it is not settable — whether it changes loudness is untested. The Web Audio design stands anyway (it is chosen for the clock, the meter and mixing several clips, not only for volume).
- **Prototype result (design):** The Playback check tests unlock-after-tap, `audioSession` presence and read-back, element-volume write-back, `decodeAudioData` of the owner's own video, and two test tones (Web Audio vs `<audio>`) to hear with the silent switch on.
- **Recommendation:** decode each clip's sound to an `AudioBuffer` and play it through Web Audio (reliable per-clip gain, mute, `AnalyserNode` meter); make `AudioContext.currentTime` the master clock; draw the muted `<video>` against it. Cap decoding by file size (as the waveform code does) and handle long files with proxies (1c).
- **Open:** drift correction and latency compensation — measure in 1b.1.
- **Confidence:** medium (several independent sources agree on the gesture and silent-switch rules; the volume/GainNode claim rests on old reports).

---

## B3. Learnings (seeded from the v1.0.0 baseline — all `verified` by reading the code)

### L-001 — iOS home-screen apps can start one status-bar too short   (2026-10-16 · iOS/PWA · verified)
**Context:** installed PWA on iPhone. **Finding:** the visible area can be mis-measured until the first scroll. The baseline fixes it by (a) keeping the page taller than the screen (`body` min-height uses `calc(100dvh + safe-top + 4px)` in standalone) and (b) scrolling 1 px and back after `load` and on every return to visible. **Evidence:** comments + scripts in `index.html`. **Impact:** don't make the page non-scrollable; keep the editor layer `position: fixed`. After editing `apple-mobile-web-app-*` meta tags, remove and re-add the Home Screen icon.

### L-002 — Distinguishing programmatic scroll from user scroll   (2026-10-16 · phone timeline · verified)
**Context:** scroll position drives the playhead *and* playback drives scroll position. **Finding:** `ScrollSync` records the `scrollLeft` it just set in `lastProg`; `onScroll` ignores events within 1.5 px of it, so only real user scrolls call `seek()`. **Evidence:** `ScrollSync`, `MobileTimeline.onScroll`. **Impact:** any future code that sets `scrollLeft` (zoom anchoring, auto-follow) must go through the same mechanism or it will create seek feedback loops.

### L-003 — Split "time" from "controls" in React context   (2026-10-16 · performance · verified)
**Context:** the frame number changes ~60×/s. **Finding:** two contexts — `FrameCtx` (frame) and `ControlCtx` (stable callbacks) — mean buttons don't re-render per frame. **Evidence:** `PlaybackProvider`. **Impact:** keep this separation; in Phase 1 go further and update the playhead imperatively (ref + `transform`) so the tree doesn't re-render at all while playing.

### L-004 — Frame advance must be time-based, not tick-based   (2026-10-16 · playback · verified)
**Finding:** the clock accumulates `elapsed × FPS` and advances by the integer part, carrying the remainder, so playback speed is correct on 30/60/120/144 Hz displays. **Impact:** don't replace with "+1 frame per rAF".

### L-005 — SVG `<use>` needs document-unique ids   (2026-10-16 · SVG · verified)
**Finding:** editor footage uses `<symbol>`s referenced by id, so `SceneDefs` must be rendered once per shell; Home's hero scenes avoid collisions by building ids from `useId`. `BrandMark`'s fixed mask id used to collide-prone — **fixed in Phase 0** (unique id per instance via `useId`). **Impact:** always derive ids from `useId` for reusable SVG.

### L-006 — Both screens are mounted during a transition   (2026-10-16 · navigation · verified)
**Finding:** for ~480 ms both layers exist; `TRANSITION_MS` must exceed the longest animation (0.46 s). The editor's `PlaybackProvider` is inside the editor layer, so **leaving the editor discards playback state**. **Impact:** project state must live *above* the editor layer — **done in Phase 0** (the store is a module singleton above the layers); playback state still resets on every editor open.

### L-007 — Safe-area insets are gated to iOS on purpose   (2026-10-16 · layout · verified)
**Finding:** `--safe-top/--safe-bottom` are only non-zero when `html.ios` is set; Android/desktop always get 0. **Impact:** use the variables, not raw `env()`, in new layout code.

### L-008 — Reduced-motion is a first-class path   (2026-10-16 · accessibility · verified)
**Finding:** transitions degrade to a quick fade; hero animations are off; Home's swap animations are wrapped in `prefers-reduced-motion: no-preference`. **Impact:** every new animation needs the same treatment.

### L-009 — Desktop timeline geometry was mock-derived — **FIXED in Phase 0**   (2026-10-16 · timeline · confirmed by arithmetic, then in a screenshot)
**Finding:** playhead origin (452 px), clip width (624 px) and audio offsets are constants chosen to match a reference picture; ruler time at the playhead ≠ timecode. The phone timeline is correct (50 % padded canvas, `scrollLeft = t × pps`). **Resolution:** Phase 0 introduced one time↔pixel function (`TimeScale`); the clips were already drawn at 22.3 px/s, so that became the single scale. Regression tests at unit and browser level. **Impact:** never hard-code a pixel position; go through `geometry.ts`.

### L-010 — PWA exists only in production builds   (2026-10-16 · tooling · verified)
**Finding:** `vite-plugin-pwa` emits the service worker during `build`; `dev` has none. Test offline with `npm run build && npm run preview`. **Verified build output:** 15 precache entries / 299 KiB.

### L-011 — Snapshot undo is cheap because of structural sharing   (2026-10-16 · state · verified)
**Finding:** commands rebuild only the changed path (`{...p, tracks: …}`), so before/after snapshots share `clips`/`assets` (a test asserts identity). **Impact:** keep commands shaped that way — a command that deep-clones the whole project would make history expensive.

### L-012 — Undo coalescing needs a barrier   (2026-10-16 · state · verified)
**Finding:** merging "same key within 600 ms" is wrong right after an undo/redo: the *older* entry now on top can look recent and swallow the next edit. The store sets a barrier after undo/redo/transaction/replace. **Evidence:** regression test in `projectStore.test.ts`; verified to fail without the barrier. **Impact:** any new history operation must set the barrier too.

### L-013 — Vitest does not type-check   (2026-10-16 · tooling · verified)
**Finding:** `tsc` found type errors in tests that Vitest happily ran. `npm run build` runs `tsc` first, which is why it caught them. **Impact:** run `npm run typecheck` (or `verify`), not just `npm test`.

### L-014 — React Testing Library: store changes outside events need `act()`   (2026-10-16 · testing · verified)
**Finding:** `store.undo()` called directly updates the store synchronously but React hasn't re-rendered; the assertion sees the old DOM. Wrap in `act(() => void store.undo())`. Events fired through `fireEvent` are already wrapped.

### L-015 — A fixture that builds new state per call makes tests pass vacuously   (2026-10-16 · testing · verified)
**Finding:** my first OPFS test used `async () => fakeRoot()` — a *new empty filesystem every call* — so "missing file → null" passed for the wrong reason. Real OPFS is one persistent root. **Impact:** when a "not found" test passes immediately, first prove the "found" case works in the same test.

### L-016 — Mutation spot-checks find weak tests   (2026-10-16 · testing · verified)
**Finding:** breaking 7 behaviours on purpose caught 6; the 7th (history barrier) exposed a test that never created the situation it claimed to cover. **Impact:** before calling a risky area "tested", change the code to be wrong and watch a test fail. The script is trivial: patch one line, run the test file, restore.

### L-017 — Prove a refactor is visually neutral with numbers, not eyes   (2026-10-16 · process · verified)
**Finding:** (a) CSS moved out of JS strings was verified by minifying old and new with esbuild and comparing (after ignoring whitespace in `calc()`/custom properties) — all four files equivalent; (b) before/after screenshots from the same headless Chromium with fixed `Math.random`, no `rAF`, reduced motion, then `pixelmatch`. A 20 % diff was immediately explained by a visible, intentional change. **Impact:** repeat this for every phase that claims "looks the same".

### L-018 — `pgrep -f` / `pkill -f` can match your own shell command   (2026-10-16 · tooling · verified)
**Finding:** `pkill -f "vite preview"` inside a command that contains that text kills the command itself. Find servers by port or by scanning `/proc` excluding your own PID. **Related:** a stale preview server on port 4173 would make Playwright (`reuseExistingServer`) test the wrong build.

### L-019 — The sandboxed Chromium needs `--no-sandbox` and must NOT use `--single-process`   (2026-10-16 · tooling · verified)
**Finding:** the Chromium from `@sparticuz/chromium` crashes when a second browser context is created if launched with its default `--single-process`; removing that flag makes Playwright work. **Impact:** only relevant to sandboxed runs (`FREECUT_CHROMIUM`); normal machines use `npx playwright install`.

### L-020 — Don't let Prettier touch `index.html`   (2026-10-16 · tooling · verified)
**Finding:** it would re-flow inline scripts whose comments and exact order matter for the iOS standalone fix. It is in `.prettierignore`. Markdown is ignored too (tables).

### L-021 — IndexedDB: resolve on transaction `complete`, not request `success`   (2026-10-16 · storage · verified)
**Finding:** a request can succeed and its transaction still abort (quota). `idb.ts` resolves on `oncomplete`, so "saved" means durable. Also: don't cache a *failed* `open()` promise, or the app can never recover when storage comes back; and `indexedDB.open` can throw synchronously (Firefox private mode).

### L-022 — Quarantine before overwrite   (2026-10-16 · storage · verified)
**Finding:** when a stored project can't be read, copy the raw record to `meta` (`quarantine:<id>:<ts>`) *before* writing the replacement, so a bug in our loader can never destroy someone's work. A test asserts the call order.

### L-023 — `requestIdleCallback` is not universal   (2026-10-16 · compatibility · assumed from general browser-support knowledge; NOT verified on a Safari device)
**Finding:** I believe Safari doesn't ship `requestIdleCallback` (re-check on caniuse/MDN). Either way the editor warm-up feature-detects it and falls back to a 1.2 s timeout. **Impact:** never call it unguarded; D-007 makes Safari a target.

### L-024 — A busy main thread silently slows everything async   (2026-10-16 · performance · verified by tracing)
**Context:** importing a 65 KB video took 5–8 s in a software-rendered browser. **Finding:** not the poster code (isolated: ~0.5 s), not IndexedDB (1–15 ms). A trace of every media-element event showed `canvas.toBlob` returning ~3.8 s late and `canplay` ~2.4 s late: the editor *opened playing*, re-rendering the timeline 60×/s, so callbacks queued behind React. Opening paused took the e2e suite from 7.1 to 3.7 minutes. **Method:** patch `document.createElement` to log `loadedmetadata/loadeddata/seeked/canplay/error` with timestamps, run the real import, read the log. **Impact:** never run heavy work while the 60 fps render loop is on; measure before optimising the wrong thing.

### L-025 — Guard every promise that depends on a browser callback   (2026-10-16 · robustness · verified)
**Finding:** `canvas.toBlob`, `video` events and `decodeAudioData` can arrive late or never (iOS is strict). Each has a timeout (`withTimeout`) and a *fallback* (no poster / no waveform / a clear message) so an import can never hang or fail because a nice-to-have failed.

### L-026 — Inject the browser, test the logic   (2026-10-16 · testing · verified)
**Finding:** `ingest.ts` takes `probe/poster/peaks/put/remove/newId/fps` as dependencies, so quota errors, half-stored files, bad files and ordering are unit-tested in milliseconds; the real decoders are exercised only by the e2e tests with real files. **Impact:** keep the DOM-touching code thin and the orchestration pure.

### L-027 — Test database upgrades with a REAL old database   (2026-10-16 · storage · verified)
**Finding:** the v1→v2 upgrade is tested twice: in Vitest (build a genuine v1 IndexedDB by hand, then open it with new code) and in Chromium (recreate a Phase 0 phone's stored state, load the app, edit, and inspect what was written: DB version 2, schema 2, name intact). **Impact:** any future `DB_VERSION` or `SCHEMA_VERSION` bump needs both.

### L-028 — The orphan sweep must be paranoid   (2026-10-16 · storage · verified)
**Finding:** deleting "unreferenced" media is the one place a bug destroys user data. The sweep (a) reads *every* project record tolerantly, including corrupt and unknown-schema ones, (b) also honours quarantined copies, (c) never deletes anything under 10 minutes old (an import stores bytes before the project references them), (d) only runs at startup when undo history is empty. Each rule has a test. **Impact:** don't loosen any of them; extend the tests when adding new places that reference media (clips with their own files, proxies…).

### L-029 — Elements outside `.ve-app` don't get its CSS variables or font   (2026-10-16 · styling · verified in a screenshot)
**Finding:** the import toast rendered in a serif font with a grey default button and a white "accent" link because it sits outside `.ve-app`, where `--text`, `--accent` and `font-family` are defined. **Impact:** anything rendered outside `.ve-app` (toasts, portals) must declare its own tokens/font. **Method:** *look at a screenshot* — no test would have caught this.

### L-030 — Don't advertise features a clip doesn't have   (2026-10-16 · UI honesty · verified)
**Finding:** the demo clip's "Effects – Edit / Filters / Adjust" chips were hard-coded; on real imported clips they implied effects that didn't exist. They now reflect the clip's data (test included). **Impact:** UI chrome must derive from the model, not from the prototype's mock.

### L-031 — Phone-only reviewing works when the app ships its own evidence   (2026-10-16 · process)
**Finding:** with only an iPhone available, the loop that works is: CI runs Playwright (Chromium + WebKit) on GitHub; the owner runs a short phone script; screenshots in `docs/phase-N/` show what to expect. **Impact:** every phase ships a phone-first review script, screenshots, and a `CHANGES.md` listing files to add/replace/delete (GitHub's web uploader accepts ≤100 files per upload and never deletes old files).

### L-032 — Playwright/ESM and the 300-second command limit   (2026-10-16 · tooling · verified)
**Finding:** the project is an ES module, so e2e specs use `fileURLToPath(import.meta.url)` instead of `__dirname`. Long suites must run in the background (`setsid nohup … &`) and be polled, because a single tool call is capped at 300 s. e2e now sets `timeout: 60 s` / `expect.timeout: 20 s` — software video decoding is slow, and tests should fail on bugs, not speed.

### L-033 — Prettier reflows code, so scripted edits must not assume line shapes   (2026-10-16 · tooling · verified three times)
**Finding:** multi-line JSX and long conditions defeat regex/single-line string replacement after a format pass (twice this phase an edit applied halfway and produced a syntax error that `tsc` caught). **Impact:** edit with anchored multi-line replacements and run `tsc` immediately after any scripted change.

### L-034 — iOS Safari and video thumbnails: what we know and what we don't   (2026-10-20 · iOS · evidence: owner's iPhone X, iOS 16; cause = hypothesis)
**UPDATE (1.2.1, verified by the owner on a real iPhone and on Android): the fix works — thumbnails now appear.** **Observed (verified):** on iPhone X / iOS 16 the 1.2.0 poster maker returned nothing for an `.mp4`, while the metadata (duration) read fine and the import succeeded. The same code worked in Chromium. **Hypothesis (not proven):** iOS ignores `preload="auto"` for a video nobody asked to play, may not paint frames for a detached element, and a seek needs decoded data. **Remedy built (1.2.1):** attach an invisible muted `playsinline` element, `play()` briefly, pause, seek, wait for a presented frame, draw; distrust blank pictures; fall back to seek-only; browser-native first-frame fallback; user-triggered retry with notes. **Impact:** the unit tests encode the *hypothesis* (an iOS-like fake that only loads frames after `play()`); only the phone can confirm it. Keep the notes — they are the instrument.

### L-035 — When you can't test a platform, make the product its own test rig   (2026-10-20 · process)
**Finding:** with an owner who has one iPhone and an assistant with none, the fastest loop is: failure → *visible reason in the UI* → owner screenshots it → targeted fix. So import warnings carry the step trail and ⋯ → Create thumbnail shows it on failure. **Impact:** any feature that depends on a browser quirk should ship with a user-visible "why it failed" path, not just a console log (an iPhone has no console).

### L-036 — A blank canvas is not a picture   (2026-10-20 · robustness · verified in tests)
**Finding:** when a browser draws no frame, `drawImage` silently leaves the canvas empty; encoding it yields a valid black JPEG that would *hide* every fallback and the retry button. `isBlankPixels` samples the result, and a blank picture is accepted only if the video really reported a decoded frame (`readyState ≥ 2`). **Impact:** validate the *output* of anything that can silently produce nothing.

### L-037 — Simulate the quirk, don't just mock the success   (2026-10-20 · testing)
**Finding:** a scriptable `FakeVideo` (events fire only after `play()`; `play()` refused; never loads; no picture size) found two real design flaws before they shipped — the black-canvas problem above and wrong error descriptions. A test that documents the *old* behaviour ("the old approach would have failed on the iOS-like video") keeps the reason for the design visible.

### L-038 — One sprite beats many images for a filmstrip   (2026-10-20 · performance/design · verified)
**Finding:** a timeline clip can have dozens of cells; giving each its own image/object URL would mean dozens of decodes and blobs. One sprite (≤24 frames, ≤2048 px wide for iOS canvas limits) is a single decode and a single URL; each cell is just CSS `background-size`/`background-position`. The maths (`cellStyle`) is pure and has a test that no cell can show a neighbouring frame. Sample the **middle** of equal slices so a cell's frame is the one at its centre.

### L-039 — Every derived blob needs a sweep rule   (2026-10-20 · storage · verified)
**Finding:** adding `${mediaId}:strip` meant adding it to `mediaKeysOfAsset` and `rawMediaKeys`; otherwise the orphan sweep (which deletes anything unreferenced after 10 minutes) would have silently deleted every filmstrip. Tests assert the strip is kept for referenced videos and removed for orphans. **Rule:** any new derived media key ⇒ update both functions and the sweep tests *in the same change*.

### L-040 — Build expensive derived media lazily, serially, once, and fail soft   (2026-10-20 · robustness)
**Finding:** filmstrips are built the first time a clip is shown (so old imports get them too), one video at a time (phones decode one comfortably), never repeated in a page load, and a failure leaves the older, simpler picture in place and logs why. **Impact:** use `requestFilmstrip`'s shape for future derived data (proxies, waveforms for video, scene cuts).

### L-041 — A one-off flaky test is a note, not a shrug   (2026-10-20 · testing)
**Finding:** the App smoke test failed once under load and then passed 9 times in a row. It's recorded as N24 so a second occurrence is recognised as a pattern; changing the test to be more tolerant without understanding it would have hidden a possible real race.

### L-042 — Never stretch a thumbnail as the main view   (2026-10-20 · quality · owner report, verified)
**Finding:** the owner said imported media looked "reduced in quality". Originals were intact; the player was showing the 320 px poster scaled up. **Rule:** thumbnails are for lists; the main view uses the original (photo) or a real decoded frame (video). Keep the small picture *underneath* as a safety net and reveal the real one only when it has loaded / been verified — then a quirky decoder degrades to "slightly soft", never to "black".

### L-043 — Chasing a moving target with one seek in flight   (2026-10-20 · performance · verified in tests)
**Finding:** seeking a native video on every playhead change piles up work on phones. `StageVideo` allows one seek at a time; when it lands it jumps straight to the *latest* requested time (skipping the ones in between). A test drives rapid target changes and asserts exactly this. **Impact:** reuse the pattern for any "follow a changing value with something slow" problem.

### L-044 — Owner's preference: one plain commit message per update   (2026-10-20 · process)
**Rule:** end every delivery with a single plain-language commit message in the chat — a short summary line a non-developer can paste, never inside a file. (See `A4`.)

### L-045 — On iOS, audio must start synchronously inside the tap   (2026-10-30 · audio/iOS · reported; unit-tested ordering)
Create/`resume()` the `AudioContext` and set `navigator.audioSession.type = "playback"` in the **first statements of the tap handler, before any `await`** — one `await` earlier and iOS may leave the context suspended (a silent first press). The Playback check does this and a unit test asserts the call order (and was mutation-checked: inserting an `await` fails it). Desktop Chrome forgives late starts, so a green desktop test proves nothing here.

### L-046 — Measure what a steady clock hides   (2026-10-30 · testing/measurement · verified)
A video clock can keep perfect real time while the picture stutters, because the browser drops frames to keep up. "Clock ran at 1.00×" alone graded a 24-fps-for-30-fps run as fine. Count **skipped frames from the frame timestamps** too (`skippedFrames`); in headless Chromium it read 0% on a light 360p clip and 19% on a heavy 720p one, so it tracks real load.

### L-047 — Reading the tool's own output beats trusting that it ran   (2026-10-30 · process · verified)
When the real toolchain isn't installable (no network), say exactly what was and wasn't run, and replace what you can with something real: a stand-in test runner, a strict `tsc` against the project's real modules, and a headless-browser end-to-end of the real code. A test harness bug (the first browser run said "no video" because the harness never re-rendered) looks exactly like an app bug until you read the output carefully.

### L-048 — A measurement that disturbs what it measures is worthless   (2026-10-31 · testing/measurement · verified)
Two traps in the first playback check. (1) Timing `drawImage(video)` printed **0.0 ms** on the iPhone: 2D canvas calls are *queued*, so the call time is the queueing time, not the copy. (2) The obvious fix — read a pixel back after every copy to force it to finish — stalled the page so much that the video itself dropped frames (22 of 90 in headless Chromium; even every 8th frame still skipped 20 of 47), so the "playing" row would have blamed the phone for the test. The honest design: judge **playback health** with the ordinary queued draws (clock, skipped frames, decoder drops) and measure **one forced-finish copy separately**, sparsely, from new frames.

### L-049 — Design the experiment so the data names the cause   (2026-10-31 · testing · verified in Chromium; awaiting the phone)
A single number (“0.42× real time”) could mean throttled-when-hidden, a slow start, or a phone that can't keep up. Rather than guess, the 1.3.1 check plays the same video **hidden → visible → hidden → visible+drawing**. slow/fast/slow = hidden video is throttled; slow/fast/fast = first-play warm-up; slow/slow/slow = can't play in real time. It also keeps the *timeline* (overall vs second-half speed, start-up delay, `waiting`/`stalled` events, decoder drops), not just an average.

### L-050 — Browser documentation goes stale; ask the device   (2026-10-31 · research · verified)
Of the iOS claims researched in 1b.0, the gesture-start rule, the `audioSession` fix and the WebCodecs/HEVC gap were all confirmed on the owner's iPhone — but “iOS ignores media-element volume” was **contradicted** (a set volume reads back). Treat old forum/doc claims as hypotheses until the Playback check has seen them, and keep designs from resting on a single stale claim.

### L-051 — Never make the picture wait on sound   (2026-11-01 · playback · verified)
The first transport design held the playhead until the audio context was running and the sound decoded — several animation frames. On a healthy machine that is invisible; on a starved runner (frames 300 ms apart) the playhead had not moved after 700 ms and the existing "> 20 frames in 0.7 s" e2e threshold would fail. The fix is structural: **start on the time clock at once and let sound join** when ready, re-anchored to the playhead. Only a *video* start waits (≤ 1.5 s), because that is where exact alignment matters.

### L-052 — Control every suspicious number against the old code   (2026-11-01 · testing · verified)
In the real-app run the desktop layout showed "frame 175 in 0.7 s" and "31 frames in 1.5 s". Running the **same script against the previous version's build** showed the same oddities (111 and 60), and a timeline of timecode updates showed 59–60 fps whenever the playhead moved in both: the single-core, software-rendered sandbox starves the page, so Playwright's wall-clock waits mean little. Without the control I would have either "fixed" a non-bug or missed that the phone layout (normal numbers) was the reliable signal. Also: run flaky-looking checks several times (4 of 4 passed after the redesign; the first two runs had failed differently each time — the signature of timing sensitivity, which here *was* a real design weakness, L-051).

### L-053 — Four small playback bugs found only by running it for real   (2026-11-01 · playback · verified)
(1) the animation-frame timestamp is not `performance.now()`, so the first frame could compute a negative offset (now one clock throughout); (2) the stall watchdog caught a clock that *never* started but not one that started and froze (now: any audio time that stops changing); (3) a clip starting at source time 0 never triggers a seek, so its video never revealed itself while playing (now: reveal when really moving); (4) a different video mounting mid-play could flash a wrong frame because its initial seek looked like movement (now: not while seeking). None of these shows in a type check or a unit test of the parts.

### L-054 — Background work must yield to playback: one phone decoder, one main thread   (2026-11-09 · playback · verified before/after in Chromium; iPhone retest pending)
First phone test of 1.4.0: sound smooth, **picture not smooth or in step, for every video**. Sound runs on its own thread; everything visual shares the main thread and the decoder. Cause found by measuring: the app builds a clip's **filmstrip** the moment the clip is first drawn in the timeline — with a *second hidden video* (24 seeks + decodes, then one large `toBlob`) — which is exactly when you press Play. On the delivered 1.4.0 the strip **finished during 11 s of playback with two videos alive**. Fix: a tiny shared "busy" gate (`engine/busy.ts`): playback *holds* it, scrolls/zooms *pulse* it; the queue and the builder wait before each step (the builder's wall-clock deadline is extended by the time waited, or a pause would leave half-empty strips), and after a long wait it lets go of its hidden video. After: the strip waits, and finishes ~5 s after pausing. Rule: **anything heavy and optional must check "is the person busy?" first.**

### L-055 — A feedback controller must not act on every sample   (2026-11-09 · playback · verified)
My picture-sync controller compared the video to the playhead every frame and set `playbackRate` each time: **177 speed changes in 5 s**, hunting between 1.00× and 1.09× (and chasing a *stale* React value). Phones can stutter on each rate change. Replaced by `engine/drift.ts`: a **dead zone** (±80 ms: touch nothing — a steady small offset is invisible), **one** held correction (±6 %) with **hysteresis** (stop within 20 ms), a minimum gap between changes, a jump only for big drift, and comparison against the **live clock** (`transport.peek`) rather than the 30 Hz screen state. Measured: **0 rate changes**, picture within **0.018 s** of the clock (was 0.057 s measured against the lagging screen value). The unit tests include a wobbling-drift case that must produce fewer than 12 decisions in 5 s of 30 fps samples.

### L-056 — Attribute the cost before optimising: zoom was style recalculation of SVG shadow trees   (2026-11-09 · performance · verified)
"Zoom is choppy" had several plausible causes (React, layout, images). The browser's own counters (`Performance.getMetrics`: Script / Layout / RecalcStyle / Task, and the `Nodes` count) settled it: per zoom step **script ≈ 5 ms, layout ≈ 2 ms, style recalculation 20–47 ms**, and `Nodes` grew **13,600 → 22,000** on a page with only ~1,300 real elements — each demo-scene filmstrip cell is `<svg><use/></svg>` and every `<use>` instantiates a whole copy of a ~500-shape drawing; zooming in creates more cells. Capping demo cells at 10 per clip: **8,200 nodes, style 1 ms, ~24 ms per step** (was 60–140). Imported video/photo cells are cheap bitmaps and were never the problem. Lesson: a *demo* feature can dominate real performance, and "the framework re-renders too much" is often the wrong first guess — measure first (my first theory, per-frame React renders, was wrong: the main thread was only 17 % busy).

### L-057 — A test that sets state and reads it back at once is a race — measure the latency to find out who is at fault   (2026-11-09 · testing · verified)
The e2e "add to timeline" test sets `scrollLeft` and *immediately* reads the timecode. On the starved sandbox it failed sometimes on **both** the delivered and the new build (2/3 vs 0/3 passes looked like a regression). Timing the real thing — `scrollLeft` set → timecode updated — gave **median 11–13 ms on both builds**, with the same slow first scroll (570–980 ms) while the page was still finishing its first render; with a settled page the first scroll cost 21 ms. So: no regression, a racy test. Before blaming a change, measure the quantity the test depends on on both builds.

### L-059 — Heavy-clip Playback check on the owner's iPhone: hidden path perfect, visible/canvas path drops 5–9 % of frames   (2026-11-12 · playback · device-verified)
The owner's **Playback check** report for v1.4.5 (same iPhone X, iOS 16.7, Home Screen app, 375×812 @3×, 4 cores; test clip 576×576 · 68.7 s · 8.7 MB HEVC). **Environment:** WebGL 2 + 16384 px texture ✔; Web Audio unlock at 48 kHz ✔; `navigator.audioSession` reads back "playback" ✔; `canPlayType` H.264/HEVC/AAC ✔, VP9/AV1/Opus ✘; `VideoDecoder`/`VideoEncoder` exist but **HEVC 1080p and 4K both still reject with "Config is not valid"** (so no WebCodecs HEVC — `<video>` remains the picture path); `requestVideoFrameCallback` ✔; audio decode **59 ms**. **Playback numbers:** hidden video — **86 frames, 0 skipped, clock 0.97×** (the decoder and the audio clock can keep up); visible video — **6/88 (7 %) skipped**; hidden again — **8/86 (9 %) skipped**; visible + canvas copy — **4/87 (5 %) skipped**. Canvas copy per frame median **16 ms / slowest 47 ms**. Scrubbing (seek-to-`seeked`) median **71 ms**, **slowest 452 ms**. WebGL upload median 1 ms. **Reading:** the skipped frames happen **only on the visible / canvas-painting path** — which is exactly the path the editor uses — not on the hidden decode path and not in the audio. The 452 ms scrubbing outlier is the same order of magnitude as the `toBlob` freeze 1.4.1 measured (L-054). **Impact:** the L-055 picture-sync claim ("0 rate changes, picture within 0.018 s") was measured on a 30 fps clip and does **not** carry to heavy / high-fps clips — see L-060. The hidden-video "0.93× → 1.01× warm-up" finding from the 1.3.1 A/B/A re-run still holds for hidden playback. *Confidence: device-verified.*

### L-060 — High-fps A/V desync + heavy-clip stutter: 1b.2's actual scope (from the same device report)   (2026-11-12 · playback · device-reported; causes to be measured in 1b.2)
Two bugs the owner reported alongside the L-059 numbers, which together replace 1b.2's "three candidates" with a real, scoped list:

**(a) High-frame-rate video: picture too smooth, sound runs ahead.** *(Update 1.4.9 — the quantisation hypothesis below was tested and is **not** supported; see L-062 for what was measured and what the real cause is.)* On a high-fps clip the audio-clock master keeps the sound right but the picture over-runs and **audio gets ahead of video**. Stated hypothesis (to confirm by measurement, not yet verified): `engine/drift.ts` (L-055) was tuned against ~30 fps clips. The dead zone is ±80 ms and the held correction is ±6 %; at 60 fps the per-frame step is half as large (≈ 16.7 ms vs ≈ 33.3 ms), the picture crosses the dead zone more often, and a ±6 % rate nudge is twice as aggressive in frame-count terms. The "0 rate changes / ±0.018 s" claim from L-055 was measured on a 30 fps clip and does **not** carry. Investigation: replay a 60 fps clip in the same Chromium harness that produced the L-055 numbers, log every drift sample and every `playbackRate` decision, then re-tune the dead zone and correction magnitude against the new data (likely a narrower correction, possibly a frame-rate-aware dead zone).

**(b) Heavy / high-quality video not handled.** High-resolution and high-bitrate clips stutter — the 5–9 % visible-path frame drops from L-059 are not just a measurement, they are the editing experience on heavy footage. The fix is the same shape as Phase 1c's planned **proxy** work (a low-res preview copy generated on import for clips above a resolution/bitrate threshold; export still uses the original), so 1b.2 now **pulls the proxy investigation forward** from 1c rather than waiting. Where the threshold sits and how the proxy is generated on-device without blocking import are open — likely an `OffscreenCanvas`/Web Worker downscale at import time, gated on a `MediaInfo`-style probe of width × height × bitrate. *Confidence: device-reported; root causes still to be measured.*

### L-061 — `boundingBox() + mouse.click(x, y)` is a layout race — use `locator.click({ position })` instead   (2026-11-12 · testing · verified)
The N40 mystery (the always-red End-to-end CI jobs since v1.4.0) turned out to be a brittle test pattern, not an app bug. The desktop-timeline test parked the playhead at ~2.75 s by clicking the player's scrub bar:

```ts
const bar = (await page.locator(".ve-scrub").boundingBox())!;
await page.mouse.click(bar.x + bar.width * (2.75 / 27.97), bar.y + bar.height / 2);
```

`boundingBox()` was measured before the editor layout had settled (the player panel's position shifts after `openEditor` while lazy chunks and the sample project finish loading). By the time `page.mouse.click(pageX, pageY)` ran, the bar was no longer at the measured page coordinates — `document.elementFromPoint(399, 434)` returned `<body>`, not `.ve-scrub`. The click missed; the seek never happened; the timecode stayed at `00:00:00:00`; the `expect.poll(...).toBeGreaterThan(100)` assertion timed out at 20 s. Reproduced locally on chromium-desktop; the same pattern was in two more places in `media.spec.ts` (latent bugs of the same shape). Fix: a `clickScrub(page, ratio)` helper that uses `page.locator(".ve-scrub").click({ position })` — element-relative, actionability-checked, re-resolved at click time. Only the bar's *width* needs to be known up front, and the width does not change after open. **Rule:** never measure an element's absolute position with `boundingBox()` and then click at those page coordinates with `mouse.click(x, y)` — measure the element's *size* and click with `locator.click({ position })` so Playwright re-resolves the top-left at click time. This is the same family of race as L-057 (a test that sets state and reads it back at once) — attribute the cost before blaming the app: a `document.elementFromPoint(x, y)` call in a diagnostic test revealed the click was missing the element entirely, which no amount of app-code reading would have shown. *Confidence: verified (reproduced + fixed + 22 chromium e2e tests green locally).*

### L-062 — The 60 fps desync was not about 60 fps: it was a dead zone too wide for lip-sync and a correction too weak for a slow decoder   (2026-12-06 · playback · measured in a browser, emulated decoder — **device-unverified**)
L-060(a) guessed that `engine/drift.ts` (tuned at 30 fps) breaks at 60 fps because the per-frame step is smaller. I rebuilt the loop from `Stage.tsx` (rVFC callback → `decideDrift` → seek / `playbackRate`) in headless Chromium against generated 30 and 60 fps VP9 clips and measured, per frame, where the video really was (`mediaTime`) against a steady stand-in for the audio clock. **Findings:** (1) on a healthy decoder the old controller is already fine at both rates — **0 rate changes, drift ≤ 18 ms** — so L-055 *does* carry to 60 fps there; (2) main-thread stalls (40 ms / 250 ms, 120 ms / 500 ms) do **not** move the picture in Chromium, because decode and the media clock run off the main thread; (3) the failure appears when the decoder itself runs below real time, which the 1.4.5 device report shows (clock 0.97×, 5–9 % of visible-path frames skipped). Emulating that (the video advances at `slow` × the speed it is asked for): at 0.97× the old controller left the picture **more than 45 ms behind the sound for 53–56 % of frames**, at 0.94× for **100 %** — identical at 30 and 60 fps — because (a) the ±80 ms dead zone sits well above the ~45 ms at which sound-ahead-of-picture is noticeable, and (b) a ±6 % nudge cannot beat a decoder 6 % slow (0.94 × 1.06 < 1). 60 fps clips simply push a phone harder, so they hit this first. **Fix (1.4.9):** asymmetric dead zone (−45 ms when the picture is behind, +80 ms when ahead), hysteresis release at 15 ms, +10 % authority when behind / −6 % when ahead. Result: **1–4 % of frames** over 45 ms behind at 0.97× and 0.94×, at 30 and 60 fps; still **0 rate changes** on a healthy decoder; about 1.8 rate changes per second while a slow decoder is being chased (was 35 / s in L-054). Encoded as deterministic unit tests (`drift.test.ts`, 24 / 30 / 60 fps; the tests fail with the old constants). **Limits, stated plainly:** a decoder slower than ~0.91× cannot be rescued by any speed nudge (0.90× × 1.10 < 1) — that is what preview proxies (1b.2 item 2) are for; rate changes may stutter iOS's pipeline in ways headless Chromium cannot show, so **the real test is your phone** (Handover §10, P4/P11); and the controller still reads `video.currentTime` inside the frame callback, which sits a steady 14–18 ms from the presented frame (`mediaTime`) — a possible later refinement. *Confidence: measured in Chromium with an emulated slow decoder; the mechanism matches the device report but the fix is unproven on the iPhone.*

### L-063 — Phone report after 1.4.9: silent clips, un-importable iPhone videos, a toast floating too high, and a CI test that was still a race   (2026-12-06 · playback · import · ui · testing · mixed: some fixed, some made diagnosable, some still open)
Five things came from one device session + CI #21. **Stated plainly, by confidence:**
**(1) CI — fixed in code, to be confirmed by CI.** The failing assertion (`media.spec.ts:113`) was the *phone* branch of "add to timeline": it set `.ve-mob-scroll`'s `scrollLeft` and read the timecode **at once**, but the scroll event reaches the player a frame later and the timecode follows the throttled screen state — the same set-then-read race as L-057 (the sibling test in `editor.spec.ts` already polled; this one didn't). It does **not** fail in my sandbox (6/6 and 9/9 repeats on chromium-phone, even with 3 parallel workers; 8 workers on one core starve the whole page and prove nothing), so I could not watch it fail — the fix is the principled one (`expect.poll`), not a confirmed reproduction. If CI is still red, send the line that says `Expected … Received …` (just above the stack in the failed step) — that single number decides it. The webkit job's visible tail only showed the pass/skip counts (24 passed, 5 skipped, exit 1); its failure lines were above the part captured.
**(2) iPhone `.mov` files (4K and 1080p, 30 and 60 fps) all fail to import with the generic message — cause NOT yet known.** What is certain from the code: probe failures all produce specific messages (e.g. "can't play this video format"), so the generic text can only come from **storing the file** (`putMedia` → IndexedDB). **Hypothesis (unverified):** WebKit's well-known failure when a large `File` handed straight over by the picker is put into IndexedDB (`UnknownError: Error preparing Blob/File data to be stored in object store`, or `NotReadableError`) — it still points at the picker's temporary copy. **Changes:** `putMedia` now retries once from a memory copy (`new Blob([await blob.arrayBuffer()])`) unless the disk is full (that is reported as such); and the import message now appends the browser's own words — "Something went wrong while importing this file. (UnknownError: …)" — so the next failure identifies itself in a screenshot. A 4K 60 fps clip can be ~100–200 MB, so the memory retry may itself fail on an iPhone X; if so the message will say both causes and the real fix is a chunked write (a storage-format change, deliberately not guessed at blind). The earlier 576×576 test clip (8.7 MB) imported fine, so size is the leading suspect.
**(3) TikTok clip: picture plays smoothly, no sound — cause not yet known, but it is no longer silent.** Sound is made by decoding the whole file with `decodeAudioData` (files over 60 MB are skipped on purpose); if the decode **throws, the clip simply plays silent and nothing tells you** — and `AudioEngine.skipped` was never shown anywhere. Either the file has no audio track, or its audio is in a form iOS Safari's decoder rejects. **Change:** the engine records why a clip is silent (`silent` map, `onSilent` callback), and the toast now says "<name> — this browser couldn't read its sound (…EncodingError: …), so it plays without sound" or "its sound is too big…". **Not done:** a fallback that plays the sound through the `<video>` element's own audio when decoding fails (needs a different scheduling path; unverifiable without a device) — queued behind seeing the real error text. Consequence for the 1.4.9 test: **no verdict on 60 fps lip-sync yet** (a clip without sound can't show A/V drift).
**(4) Toast too high on iPhone — fixed (device-unverified).** Two rules used `var(--safe-bottom)` but **nothing ever defined it**, so it silently counted as 0 and the toast sat a flat 74 px up. Now `:root { --safe-bottom: env(safe-area-inset-bottom, 0px) }` exists (this also gives phone dialogs their intended bottom padding), the phone toast sits 12 px + safe-area above the bottom while the media sheet is open (the sheet covers the whole screen, so no tool strip), and 72 px + safe-area when the sheet is closed so it never covers the strip (`:has()`, Safari 15.4+). One oddity I cannot explain from the CSS alone: in your screenshot the card's bottom edge was ~109 pt from the screen bottom, i.e. 74 + ~35 — about one home-indicator inset *more* than the CSS asks for, which hints that iOS's fixed-position box may already exclude the inset in standalone mode. If the toast now looks too **low or double-spaced**, say so — the fix is then to drop the `+ var(--safe-bottom)` term on the phone rule; a screenshot with the media sheet open decides it.
**(5) What the screenshots confirmed:** the stray word "device." under the card is the library's empty-state text showing behind the toast, not clipping.

### L-064 — iPhone-recorded `.mov` sound: the browser's decoder rejects the file, so we take the AAC out ourselves; and a correction about what the WebKit CI log shows   (2026-12-06 · playback · ci · measured here, **iPhone-unverified**)
**Device evidence (after 1.4.10):** both iPhone `.mov` files now **import** (thumbnails and all) — so the memory-copy retry, or something it changed, cured the import failure (I cannot tell which; there is no telemetry on whether the retry fired). The toast position looks right. Both clips show the new notice with the browser's own words: **`EncodingError: Decoding failed`** — i.e. Safari's `decodeAudioData` refuses the *whole file* (HEVC video + AAC audio in a QuickTime container, probably with extra phone metadata tracks), even though the audio is ordinary AAC. The TikTok `.mp4` plays smoothly at 60 fps; whether it had sound this time is not stated (its screenshot is not among those sent).
**Fix (1.4.11): take the AAC frames out of the MP4/MOV by hand and re-wrap them** (`src/media/mp4Audio.ts`): read only the `moov` box (small reads, the video is never loaded), find the first `soun` track, read its `esds` (AudioSpecificConfig), `stsz` / `stsc` / `stco`/`co64` tables and edit list, read just the audio bytes chunk by chunk, then offer two re-wraps in order — a bare **ADTS** stream (what Safari's decoder is built for) and a minimal audio-only **M4A**. The engine tries the browser's own decode first (so every file that works today behaves exactly as before) and only if that fails — or the file is over the 60 MB read-whole limit — uses the rescue. Side effect: **MP4/MOV over 60 MB now get sound too**, because only the audio is read (a few hundred KB per minute). The decoder delay from the edit list (1024 samples ≈ 21–23 ms for these encoders) is skipped at playback (`source.start(offset + lead)`), otherwise the sound would trail the picture. If both re-wraps are refused, the toast says so with both reasons ("…; rescue: …").
**Verified here (real tools, not reasoning):** parser output matches `ffprobe` (frames, rate, channels, profile); decoding the ADTS and M4A re-wraps with ffmpeg gives audio **sample-for-sample identical (max difference 0)** to ffmpeg decoding the original, after trimming the container's lead — on 0.5 s stereo and mono fixtures and on a **20 s HEVC + AAC `.mov`** (939 frames, extracted in 18 ms); real Chromium's `decodeAudioData` accepts both re-wraps (durations = original + the 1024-sample lead, as expected); video-only, WebM, empty and truncated files return nothing. 15 new unit tests (extractor, ADTS headers, M4A round trip, rescue order/lead/limits in the engine). **Not verified: Safari's `decodeAudioData` on these two re-wraps on a real iPhone** — I expect ADTS and M4A to be accepted (both are native Apple formats) but only your phone can say; that is why two options are tried.
**Limits:** AAC object types 1–4 (LC is what phones record) in non-fragmented MP4/MOV only; HE-AAC, ALAC, raw PCM, AC-3, fragmented MP4 and anything else still end in "no sound" with a reason. The decoded sound must fit the 200 MB cache (≈ 19 min of stereo 44.1 kHz), else the toast says "too big". This fixes the *sound*; very heavy *pictures* (4K 60 fps) remain the preview-proxy item.
**Regenerate the fixtures:** `ffmpeg -f lavfi -i testsrc2=size=32x32:rate=10:duration=0.5 -f lavfi -i sine=frequency=440:sample_rate=44100:duration=0.5 -c:v libx264 -preset ultrafast -crf 40 -pix_fmt yuv420p -c:a aac -b:a 32k -ac 2 -f mov stereo.mov` (mono 48 kHz `-movflags +faststart -f mp4` and a video-only `-an` variant for the other two).
**Correction — what the WebKit CI log shows.** I (and an earlier note in this Handover, N40 follow-up) read the tail of the webkit job as "24 passed, 5 skipped = webkit-phone green, the failure is webkit-desktop". That was wrong. Playwright prints the **list of failed tests directly above** the "skipped / passed" counts, so the nine `[webkit-phone] › media.spec.ts …` lines in your screenshots are *failures*, and the top of that list is scrolled off. Arithmetic: 25 specs × 2 projects = 50 tests per browser; CI #21 had 24 passed + 5 skipped ⇒ **~21 failed**, CI #22 had 25 passed + 6 skipped ⇒ **~19 failed**. The same tests fail on 1.4.9 and 1.4.10 and chromium is green, so this is a **WebKit-only, pre-existing, broad failure** (every media test that imports a file, plus the "database v1 upgrade" one), not caused by the recent changes. I cannot run WebKit here and the log never shows the errors, so I do not yet know why. **CI now prints a digest** (`scripts/ci-failures.mjs`, run on failure, also written to the run's *Summary* page): per failed test, project, file:line and the first lines of its error. One screenshot of the webkit job's Summary page will name the cause.

### L-065 — Phone report after 1.4.11: "nothing plays until I reopen the app" and "choppy until I pause and play" on a 2-minute video   (2026-12-07 · playback · mixed: one cause modelled and fixed, one still unexplained and now observable; both iPhone-unverified)
**Reported:** after importing a 2-minute music video, tapping Play did nothing "(any size)" until the app was reopened; after reopening, the sound was right but the picture was choppy until Pause → Play. The `.mov` sound fix (L-064) is confirmed working on the phone.
**(a) "Nothing plays until I reopen" — cause NOT known.** Not reproducible: in Chromium, Play straight after Add-to-timeline starts at once on both the phone and desktop projects (timecode 17 f at +300 ms, 106 f at +2 s). The transport's start has a 1.5 s cap on waiting for the picture, so the *timecode* should always move; "nothing" is therefore probably the picture and/or sound not starting. Leading suspect, unproven: heavy background work right after import — the filmstrip builder decodes the same big file in a second hidden `<video>`, and a phone has very few hardware video decoders; a reopened app has the filmstrip already stored, so nothing competes. **Change:** a live diagnostics panel (below) so the next occurrence is visible instead of guessed at.
**(b) "Choppy until Pause → Play" — a plausible mechanism, modelled and fixed.** On a heavy clip a hard jump (`v.currentTime = want`) takes time to land, and the picture then needs more time before it presents a frame; the clock keeps running, so the picture lands *already late again*. If that combined delay exceeds the 0.45 s jump threshold, the controller jumps again, and again — **a livelock**: sound is fine (it is the master clock), the picture is permanently choppy, and Pause → Play cures it because the decoder is then warm and the start is aligned. **Simulation** (frame-driven like `Stage.tsx`; the picture starts 1 s late; "lands" = time for a jump to land, "starts" = further time before it presents frames): the 1.4.9 controller made **24–25 jumps in 20 s with the picture late 100 % of the time already at 0.5 s + 0.3 s**; backoff alone (doubling the wait between jumps) did not help (7 jumps, still 100 % late); **aiming each jump ahead by the measured delay** (`SeekLead`: time from asking for a jump to the first frame presented after it, smoothed, starting at 0.25 s, capped at 2 s) plus the backoff gave **1–3 jumps and 0–8 % late up to 1.3 s of delay, 15–22 % late at 1.8–2.2 s**. **Change:** `SeekLead` + jump backoff in `engine/drift.ts`, used by `Stage.tsx`; 10 new tests, including one showing the livelock without the lead. **Limit:** this is a model; that the phone's picture does this is a hypothesis. The panel's "jumps N" and "recent" lines will confirm or refute it.
**The diagnostics panel (new, off by default).** Tap the editor's **Menu** (≡) button: a small translucent panel shows, live — whether it is playing and which clock is in charge (`audio` / `perf`), the frame, the video element's state (ready, network, paused, seeking, time, speed, size, dropped frames, error), the sound side (context state, decoded / rescued / silent clips), drift now and worst, jumps, speed changes, restarts, time to first picture, whether background work holds the "busy" flag, how many filmstrips are being made or waiting, and the last ten events with timestamps relative to Play. Tap Menu again to hide; the setting is remembered. Costs one boolean check per call while off. **When something odd happens, a screenshot with this panel on is the most useful thing you can send.**

### L-066 — WebKit CI: every failing test is one that *successfully imports a file* — the signature of IndexedDB refusing Blobs, so bytes are now stored raw as a last resort   (2026-12-07 · ci · storage · hypothesis, **not yet confirmed by a run**)
**Evidence (CI #22 / #23, both red in WebKit only):** the failing tests include imports of a video, audio and photo (`media.spec.ts:30`), "add to timeline" (110), "survives closing and reopening" (147), rename/delete/undo (167), Home → Import (199), the Phase 0 upgrade test (212 — it also imports a photo), no-thumbnail (290), filmstrip (342), original photo (436), full-res frame (460) — on **both** webkit-desktop and webkit-phone. The tests where an import *fails early by design* (a broken video, a text file) pass. So: whatever happens after a file is accepted, up to and including **storing it**, fails in WebKit; Chromium and the real iPhone (with the 1.4.10 retry) do not. **Hypothesis:** Playwright's WebKit runs in an ephemeral (private-like) session, where WebKit cannot write IndexedDB's blob files, so *any* Blob put fails (`UnknownError: Error preparing Blob/File data…`) — the same message family as the iPhone's original failure. The 1.4.10 retry from a memory copy is *still a Blob*, so it fails too. **Change (1.4.12):** `putMedia` has a third and last attempt that stores the **raw bytes as an `ArrayBuffer`** (structured-clone data, no blob file), and `getMedia` rebuilds a `Blob` from them, so nothing downstream changes; a disk-full error at any step is still reported as such; if all three fail, the message carries all three causes. 4 new unit tests. **If CI is still red,** open the webkit job's step *Digest of what failed and why* (it is green even when tests fail): it lists each failed test with the start of its error — one screenshot of that names the cause. **Side benefit if the hypothesis is right:** Safari Private Browsing, where Blob storage is also unreliable, would now work.

### L-067 — Split and Delete are real (Phase 2, first slice): decisions, limits, and what is verified   (2026-12-07 · editing · verified in Chromium and unit tests; **phone-unverified**)
**What it does.** The timeline's Split and Delete buttons (phone and desktop; they were mock) now edit the project, and so do the keys **S** and **Delete / Backspace** (ignored while typing in a field; Ctrl/Cmd+S is left alone). Both are ordinary commands, so each is **one undo step** however many clips it touches (`batch`), both **pause playback first** (the sound plan is made when Play starts, so editing under a running plan would drift), and both **grey themselves out** when there is nothing to do.
**Split** cuts at the exact playhead frame (`liveFrame()`, read before pausing). Targets (`splitTargets`): if clips are selected, only the selected ones the playhead is *strictly inside*; with nothing selected, the main-track clip under the playhead; never any other clip as a fallback. The first piece keeps the clip's id (and the selection); the second is an independent deep copy of every setting (transform, filter, effects, sections), starting at the cut, with `sourceIn` advanced by the first piece's length × speed, rounded to a whole frame (the model and its schema are whole-frame, no overlap on a track). The two pieces together show exactly what the clip showed; cutting at a clip's first/last frame, outside it, at a fractional frame, an unknown id or a taken new id returns the project unchanged.
**Delete** removes the selected clips and clears the selection. **Decision to confirm:** it honours the existing **Main track magnet** toggle — on: later main-track clips move left to close the gap (other tracks are never shifted); off (the app's default): the gap stays. CapCut-style editors close the gap by default; I kept the toggle's meaning rather than invent a rule. If you want ripple-by-default, it is a one-line change to the default preference.
**Verified:** 16 pure tests (cut maths at 1× and 2×, independence of the copy, every no-op, repeated cuts, undo/redo, ripple with gaps and several deletions, batch undo, `splitTargets` rules) — all results also pass `validateProject` — and mutation checks (breaking the speed handling or the ripple makes 1 and 4 tests fail); 9 component tests on both layouts (including magnet on/off and the keys); and a real-browser test on desktop and phone: import a clip, add it twice, cut the first copy, **play across the cut** (the clock passes it and the video element keeps advancing), delete the piece after it, undo. **Not verified:** on the iPhone. In particular a cut between two pieces of a *heavy* clip may stutter at the join — the picture's decoder has to re-seek or continue across two clips of the same file — which is exactly the "pre-warm the next clip" item in 1b.2.
**Not in this slice (still Phase 2):** trim by dragging, move/reorder, ripple-delete as a separate action, multi-select UI, duplicate, copy/paste, snapping, tracks.

### L-068 — "Magnet on, nothing slid left": the logic works, the likely trap was two look-alike magnet icons and a saved old default; gap-closing is now the default   (2026-12-07 · editing · verified in Chromium; phone-unverified)
**Report:** with the magnet turned on, deleting a middle piece did not slide the later ones left. **Reproduced with real taps on the real toggle** (aria-label *Main track magnet*): import a clip, add it twice, tap the toggle (`aria-pressed` false → true), select the first copy, Delete — the project shrinks by that clip's length (1918 → 1798 frames) on **both the phone and desktop layouts**, i.e. the later clip did slide left; with the toggle off nothing moves (1918 → 1918). So the delete logic is right when *that* toggle is on. **Most likely cause (not provable from here):** the toolbar has two magnet-looking icons — the two-blocks-joined glyph is **Main track magnet** (what Delete uses), the horseshoe is **Auto snapping** (no effect on Delete yet) — and the horseshoe is the one people tap for "the magnet". A second thing that would have bitten regardless: the old default was *off*, and any previously saved value would have survived a plain change of default.
**Changes (1.5.1):** (1) **closing the gap is now the default** — `DEFAULT_PREFS.magnet = true`, as in CapCut — with a one-time migration: preferences are saved with a version marker (`v: 2`); a saved value without it (everything saved before today) has its *magnet* setting reset to the new default, while the other toggles keep what was saved (before today magnet-off did nothing, so a saved "off" never meant a choice). A choice made from now on is remembered. (2) **Every toggle now says what it is and what it did**, for a moment, in a small pill above the tool strip — "Main track magnet on: deleting a clip closes the gap", "Main track magnet off: deleting a clip leaves a gap", "Auto snapping on/off", "Linkage on/off", "Preview axis on/off" — so tapping the wrong look-alike is visible straight away. Tests: 4 for the preferences (default, the one-time migration — mutation-checked — remembered choice, corrupt storage), 3 for the pill and the toggle messages, the e2e now asserts the default (gap closes), the pill, and the magnet-off path (gap stays).
**If it still does not slide on the phone:** tap the block-shaped icon and tell me the exact words that appear; and turn the diagnostics panel on (Menu ≡) is not needed for this one — a screenshot of the toolbar with the pill showing is enough.

### L-069 — Trim by dragging a clip's ends (Phase 2): the rules, how it behaves, what is verified   (2026-12-08 · editing · verified in Chromium with real mouse drags; **touch on a real phone unverified**)
**Report that led here:** the P19 question was answered — playback across a cut is smooth on the phone, so "pre-warm the next clip" stays off the list. Trim was the next editing action.
**What it does.** A **selected** clip shows a white grip at each end. Drag the **left** grip to cut from the front, the **right** grip to move where the clip ends — shorter or (if the file has more) longer. While dragging, only that clip redraws live (box, length chip, filmstrip); the project changes **once, on release** (`trimClip`: one undo step); playback is paused when a drag starts; a cancelled drag (`pointercancel`) changes nothing. Grips are 14 px wide with 10 px of invisible extra reach on each side; `touch-action: none` on a grip so a finger on it trims instead of scrolling the phone timeline.
**The rules** (`model/trim.ts` — one place, used by both the live drag and the command, so they cannot disagree): a clip keeps ≥ 1 frame; it can never show more of the file than the file has (stills have no limit; a 2× clip uses two source frames per timeline frame, rounded to whole frames); normally it cannot run into the neighbouring clip on its track (clips on a track never overlap); **on the main track with the Main track magnet on (the default) it ripples**: shortening or lengthening the end pulls or pushes the later *main-track* clips by the same amount, and cutting the front **keeps the clip where it is** and moves what follows (the gap closes), exactly like delete. With the magnet off, the front cut moves the clip's start (the end stays put) and neighbours are barriers. Other tracks (overlay, audio) never ripple. **Decision to confirm:** ripple-trim follows the magnet, as delete does — say if you would rather trimming never pushes other clips.
**Verified:** 26 pure tests on the rules (limits at both ends, file and neighbour limits, ripple on/off, other tracks never ripple, 2× speed, still images, no-op/clamp cases, results valid against the project schema; an untidy `-0` bound found and fixed), 3 command tests (undo/redo, ripple, clamping), 14 component tests on both layouts (live preview follows the finger, ONE commit on release, one undo, clamped preview — mutation-checked — cancel, grips only on the selected clip, a press on a grip does not toggle selection — mutation-checked), and a real-browser test on desktop and phone with **real mouse drags** of both grips on an 8 s clip: the length changes by about the dragged amount, **the picture after a front-trim really comes from ~2 s into the file**, two drags undo in two steps. **Not verified:** a real finger on an iPhone (the browser test uses a mouse; pointer events and `touch-action` are standard but the grip size/feel needs your thumb).
**Not in this slice:** snapping to the playhead or other clips' edges, a frame preview of the edge while dragging, keyboard trimming, trimming several selected clips at once, and the clip's own on-clip duration label tracking sub-second precision.

### L-070 — Move and re-order clips by dragging (Phase 2), and a bug in the trim grips that the new test found   (2026-12-08 · editing · verified in Chromium with real mouse drags; **touch press-and-hold on a real iPhone unverified**)
**Report that led here:** trim works and the grips are fine on the phone; next Phase 2 item.
**What it does.** Drag a clip along its track. **Mouse:** press and drag (a few pixels make it a drag; a plain click still selects). **Touch:** **press and hold ≈ 0.4 s** (the clip is selected and a short buzz is given where the device allows), then drag; a quicker swipe is left alone so the phone timeline still scrolls. While dragging only a preview changes (the clip follows the finger, lifted look); **releasing commits ONE `moveClip` = one undo step**; playback is paused; the click that ends a real drag is swallowed so it does not toggle the selection.
**The rules** (`model/move.ts`, one function used by the drag preview and the command): **free** (magnet off, or any track other than the main track): the clip goes where it fits and can **never overlap**, so it lands in the **nearest gap big enough** — which may be across a neighbour (it hops over it); the preview shows exactly where it will land. **Re-order** (main track with the magnet on, the default): moving is re-ordering — the clip is taken out (later clips close the gap, as a ripple delete), then dropped right after the previous clip, pushing the rest later only as far as needed (all by the same amount, so their spacing is kept); before/after a neighbour is decided by which side of its *middle* the dragged clip's middle is on; the preview follows the finger and a **blue marker line** shows the gap it will drop into; dropping it back where it was changes nothing. Other tracks are never touched by a re-order.
**A bug found along the way (introduced in 1.6.0, fixed here).** The trim grips had 10 px of invisible extra reach on each side *and inward*; on a short selected clip (≈ 45 px on desktop) the two grips' reach covered the whole clip, so pressing its middle started a trim instead of a move — the new real-mouse test failed on desktop for exactly this reason (the phone clip is slightly wider, which is why it passed there). The extra reach is now **outward only**.
**Verified:** 20 pure tests on the move rules (free: gap, neighbour limit, hop, frame 0, no-op, other tracks, magnet off; re-order: swap, front, end, no-op, existing gaps kept, drop into a gap without pushing, push by the minimum, other tracks untouched, drag/command agreement) — results valid against the schema — and mutation checks (no push → 4 failures; wrong middle rule → 3); 18 component tests on both layouts (mouse drag live + one commit + one undo, select-on-drag, plain click, swallowed click, cancel, re-order with marker, and **touch with fake timers: a swipe before the hold moves nothing, a hold then a drag moves, an early lift is a tap and the timer is cancelled**) with mutation checks on the swipe rule and the click swallowing; and a real-browser test on desktop and phone with **real mouse drags of real clips**: re-order two copies with the magnet on (the project's length is unchanged), undo, then with the magnet off a free move into empty space lengthens the project, undo.
**Not verified (needs your thumb):** the touch path on iOS. It relies on (a) the hold timer, (b) `touchmove` being cancelable after the hold so the timeline does not scroll — standard but iOS-specific in detail, and (c) no `pointercancel` from iOS starting a scroll. If it misbehaves the likely symptoms are "the timeline scrolls instead of the clip moving" or "the clip jumps back". Also: no auto-scroll when dragging toward the edge of the screen (zoom out to move far), no snapping to the playhead or other clips' edges, one clip at a time, horizontal only — **dragging between tracks is the next slice**.

### L-071 — Sound-level meter on the phone, and dragging clips between tracks (Phase 2)   (2026-12-09 · editing · player · verified in Chromium with real mouse drags; **touch and a moving meter on a real iPhone unverified**)
**Report:** move/re-order all worked on the phone (P22 confirmed). Asked for: the audio/sound level on the phone too, placed before Undo/Redo; and on with the next item.
**Sound-level meter on the phone.** The desktop player already had a real two-channel meter (read from the sound engine's analysers while playing, flat when paused or silent). It is now one shared component (`LevelMeter` / `LevelBars`) used by both layouts; on the phone it is the first item in the right-hand group of the player bar, **just before Undo**, a little larger (18 px high, 4 px bars). Verified in a real browser on both layouts: two bars are shown, and on the phone it sits to the right of Play and immediately before Undo (nothing in between). **Not verified:** that the bars *move* with real sound on an iPhone — same data source as desktop, so it should; please look while a clip with sound plays.
**Dragging a clip to another track** (same gesture as moving: mouse drag; touch press-and-hold, then drag — now also up and down). **What may go where** (`trackAccepts`): pictures (video, photos) on the main and overlay tracks; sound only on audio tracks. A track that cannot hold the clip refuses it: the clip stays in its own row. **Rules:** onto a track with the magnet **off** (or onto an overlay/audio track): the clip lands in the nearest gap that fits, never overlapping. **Leaving the main track with the magnet on** closes the gap behind it (like Delete). **Arriving on the main track with the magnet on** is dropped between its clips, which make room (the marker line shows where). While dragging, the clip is drawn in the destination row. One undo step.
**Phone detail:** the phone hides an empty overlay track, so a picture clip would have had nowhere to go. A hidden overlay track now counts as a virtual row just above the top one: drag up into that space and the clip goes there; the row appears for real once it holds a clip. (I avoided inserting the row mid-drag — it would push everything down and put the new row under your finger at once.)
**What an overlay clip does today (honest limits):** the player shows **one picture at a time** — the top-most track's clip at that frame — so while a clip is on the overlay track it **replaces** the main clip's picture entirely (no picture-in-picture, no size/position yet); the sound of both clips **plays and mixes**. Real compositing is a later feature. Also: no new tracks are created by dragging, and there is no auto-scroll while dragging toward an edge.
**Verified:** 10 new model tests (what each track accepts; main → overlay with the magnet off and on; overlay → main into a gap, between clips with push, and free; never overlapping; refused tracks; unknown tracks; drag/command agreement; schema validity) with mutation checks (no gap-closing → 1 failure; no making room → 1 failure); 8 new component tests on both layouts (drawn in the destination row, one undo step, refusal of sound on a picture track, magnet closing the gap, arriving on the main track with the marker); 4 meter tests; real-browser tests on desktop and phone: the meter's placement, and a real vertical mouse drag sending a clip to the overlay row and undoing it.

### L-072 — Auto snapping is real (Phase 2): dragged edges catch on the playhead and on other clips   (2026-12-09 · editing · verified in Chromium with real mouse drags; **the feel with a thumb, and the touch tick, unverified**)
**Report:** P23 confirmed (meter on the phone, drag between tracks). On with the next item; the "Auto snapping" toggle (horseshoe) was a placeholder.
**What it does.** While dragging a clip (move) or one of its ends (trim), an edge that comes within **9 pixels** (a screen distance, so it feels the same zoomed in or out) of a **snap point** jumps exactly onto it, and a **thin yellow line** is drawn through all the tracks at that frame. Snap points: **frame 0, the playhead, and the start and end of every other clip on any track** (never the clip being dragged). A moved clip offers **both** its edges (start and end) — the nearer one wins; a trim offers just the edge being held. A finger gets a **tiny tick** (`vibrate(4)`, where the device allows) each time it catches a NEW point. Respects the toggle: with **Auto snapping off nothing snaps**; the toggle's on-screen message now says "Auto snapping on: dragged edges catch on the playhead and other clips".
**Where it deliberately does NOT apply:** (1) a **re-order on the magnet main track** — its positions are fixed slots, there is nothing to snap; (2) a **ripple trim on the main track** (magnet on) only snaps to the **playhead** — everything after the edge moves, so other clips' edges are not meaningful targets; (3) a snap is only taken if the clip can really land there (a free move that would have been pushed elsewhere by the no-overlap rule is not snapped). The playhead used is where it was when the drag began (dragging pauses playback).
**Implementation.** Pure rules in `model/snap.ts` (`snapPoints`, `snapDelta`: sorted unique points; smallest adjustment within the threshold wins; ties to the earlier point; a threshold under half a frame snaps nothing). UI glue in `editor/timeline/snapping.ts` (one `makeSnapper` per drag, the `snapStore` that the line is drawn from) used by `TrimHandles` and `useMoveController`; the line is drawn by `TrackClips`.
**Verified:** 11 pure tests (points: frame 0, playhead, every clip's edges on every track, exclusions, rounding; delta: nearest, none, already-exact, two edges, ties, tiny threshold, empty inputs); 18 component tests on both layouts (trim end catches a clip's edge with the line shown and cleared; catches the playhead; nothing near = no line; **off = no snapping** — mutation-checked; ripple trim only to the playhead; a moved clip's start catches the playhead and its end catches another clip's end; re-order has no line; a cancelled drag leaves no line); and a real-browser test on desktop and phone: with a **real mouse** the end of a clip is dropped 4 px beyond the playhead and lands **exactly on it** (confirmed to fail, by 11 frames, with snapping disabled). The older move/trim test suites now pin snapping off so their fixed-distance drags cannot be nudged by a coincidence.
**Not verified (needs your thumb):** whether 9 px feels right on a phone (too sticky, or too weak?), and the touch tick. Not included: snapping to markers or to ruler ticks, snapping while scrubbing the playhead, and a setting for the distance.

### L-058 — State that must look simultaneous has to change in ONE update   (2026-11-09 · React/playback · verified)
When I throttled the on-screen frame number to ~30×/s, I made Pause show the true last frame by committing it from the playing effect's *cleanup*. React runs cleanup after the render that flipped the Pause button, so for a moment the button said "Play" while the timecode still showed the older frame, then jumped 1–2 frames — and the existing e2e check ("stays put after Pause") failed 3 runs of 3. Fix: set the frame in the **same handler, in the same batched update** as `playing = false`. Rule: if two pieces of UI must never disagree, change them together in the event handler, not in a follow-up effect. Found only because the *existing* real test was rerun against the final code, once more, after "everything" was already green.

#### R-004/R-005 follow-up — the A/B/A re-run on the owner's iPhone   (2026-10-31 · device-verified, small clip)
iPhone, iOS 16.7, Home Screen app, a 2.8 MB 576×576 clip. Hidden / visible / hidden-again / visible-with-canvas playback: clock **0.93× / 1.01× / 1.01× / 1.01×** overall (1.00× in the second half every time), picture moving after **328 / 190 / 205 / 167 ms**, skipped frames **0–1 %**, `waiting`/`stalled` **0**, decoder drops **0–1**. So the earlier 0.42× was a **first-play warm-up** (the very first play is the slowest; later ones start in ~0.2 s), **not** hidden-video throttling and **not** a slow phone. The canvas-painting run kept 30 fps. A forced-to-finish copy cost a median of 30 ms — most likely dominated by the read-back used to force it rather than the copy itself (my inference; the painting run shows copies keep up at 30 fps). Decoding that clip's sound took 119 ms; scrubbing 55 ms median; WebGL upload 1.0 ms. *Heavy clips still untested.* **Consequence for the design:** the picture can stay a normal on-screen `<video>`; starting needs a short wait for it to be really moving, then sound and playhead start together (1b.1).

#### First phone test of 1.4.0 — the owner's feedback   (2026-11-09 · device-reported; causes measured in Chromium)
Reported on the iPhone: sound smooth (also with the silent switch on), a video with imported music: music smooth; **video picture not smooth and not staying in step, for all sizes and frame rates, same with silent mode on; scrubbing the timeline and zooming very choppy.** Interpretation: audio is on its own thread and was fine; everything visual competes for the main thread and decoder. Measured on the real app (phone layout, real imported video) — **before (1.4.0):** a filmstrip builder running a second video during playback; 177 playback-speed changes per 5 s; a forced layout per frame in `ScrollSync`; 13,600–22,000 DOM nodes per zoom step. **After (1.4.1), same machine and tests:** main thread busy 17 % → 6 % while playing; speed changes 177 → 0; decoder drops 0 of 151; picture within 0.018 s of the clock; no long tasks while scrubbing (was a 467 ms `toBlob` freeze); zoom busy time 788 → 180 ms with 5 → 0 long tasks. *Not measured:* an iPhone, and heavy (1080p/4K, 60 fps) clips — the next Playback check with a big clip imported would supply those.

#### 1.4.2 scrub-then-Play fix — verified on the owner's iPhone   (2026-11-12 · device-verified)
The 1.4.1 retest surfaced one iOS-specific bug the sandbox could only reason about: after **scrubbing the timeline, tapping Play produced sound with no picture**. The fix (1.4.2): never call `play()` until the in-flight seek has completed, start playback exactly at the playhead, and a 750 ms stall watchdog (max 2 restarts) for the cases observation can't reach. Owner's retest (2026-11-12): **scrub, then Play — the picture appears. ✔** The reasoning path that produced the fix (WebKit's seek/`play()` semantics + a watchdog net) held up on the real device; the fix is unchanged in 1.4.5/1.4.6, so the result carries. *Still open on the device:* heavy-clip (1080p/4K, 60 fps) Playback-check numbers, and the red End-to-end CI jobs' log (N40).

### L-073 — iPhone preview froze (sound kept playing) when Play followed a scrub on a freshly opened app   (2026-12-22 · player · iOS 16 · **confirmed fixed by the owner on iPhone X**)
- **Symptom:** only after scrubbing before the video had ever played; also at split / duplicate cuts. Not seen on the Android phones after 1.10.2.
- **Fix:** 1.10.3 plays and immediately pauses each muted video on load (iOS only), and skips the loading grace there. 1.10.1 (wait while loading) and 1.10.2 (restart a picture that stops mid-play) stay in.
- **Caveat:** the cause is inferred; it was never reproduced here and no test covers the iOS path.

### L-074 — Linked clips are followed in one place   (2026-12-22 · editing · confirmed by the owner)
- `execute` wraps each command in `linked()`, which carries timing changes and deletes to the partner, so commands need not know about links.
- **Gotcha:** split must give the right halves a new `linkId`, or all four pieces would move together; duplicate and paste drop it.

### L-075 — iPhone export recorded nothing (0 KB)   (2026-12-25 · export · iOS 16 · **confirmed working by the owner**)
- **Symptom:** MediaRecorder handed back only empty parts in every format, though frames were drawn and sound was "running".
- **What preceded the fix:** 1.43.6 feeds a near-silent oscillator into the sound track and changes pixels during the format test. Removing `pause()` and changing formats had not helped.
- **Caveat:** which of the two changes fixed it is not proven; keep both.

---

## B4. Glossary

| Term | Meaning in FreeCut |
|---|---|
| **Asset** | An imported media file (video/audio/image) plus its probed metadata. Lives in the library; clips reference it. |
| **Clip** | A placed segment on a track: which asset, where it starts on the timeline, which part of the source it uses, and its settings. |
| **Track** | A horizontal lane of clips (main video, overlay, audio, text…). |
| **Main track** | The primary video track; with the "magnet" on, gaps close automatically. |
| **Frame** | One image in time; the unit of the timeline (integer). |
| **Timecode** | `HH:MM:SS:FF` display of a frame position. |
| **FPS** | Frames per second; baseline is 60 (hard-coded); per-project later. |
| **pps** | Pixels per second on the timeline at the current zoom. |
| **Playhead** | The current-time marker; on phones it stays centred while content scrolls. |
| **Scrub** | Dragging to move through time. |
| **Ripple** | An edit that shifts later clips to close/open the gap. |
| **Trim (in/out)** | Changing which part of the source a clip uses by dragging its edges. |
| **Slip / slide** | Trim modes that move the source window within a clip / move a clip between neighbours. |
| **Snapping** | Edges/playhead/markers attracting dragged clips within a few pixels. |
| **Linkage** | Video and its detached-from audio moving/trimming together. |
| **Keyframe** | A stored value of a property at a time; values in between are interpolated. |
| **Easing** | The curve used between keyframes (linear, ease-in-out, bezier…). |
| **Blend mode** | How a layer combines with the layers below (multiply, screen, overlay…). |
| **Mask** | A shape that limits where a layer is visible. |
| **Chroma key** | Making a chosen colour (e.g. green) transparent. |
| **LUT** | Look-up table (`.cube`) that remaps colours for grading. |
| **Adjustment layer** | A layer whose effects apply to everything beneath it. |
| **Render graph** | The per-frame description of what to draw (layers, effects, transforms) shared by preview and export. |
| **Compositor** | The component that draws the render graph to a canvas (WebGL2). |
| **Demux / mux** | Splitting a media container into streams / combining streams into a container. |
| **Decode / encode** | Turning compressed video/audio into raw frames/samples / the reverse. |
| **WebCodecs** | Browser API for hardware-accelerated decode/encode (support varies — see R-001). |
| **OPFS** | Origin Private File System — fast per-site file storage in the browser. |
| **Proxy** | A low-resolution copy of a heavy file used for smooth editing; export uses the original. |
| **Master clock** | The timing source everything chases during playback (audio, from Phase 1). |
| **Command** | A pure, named project edit (`apply(project) → project`) executed through the store so it can be undone. |
| **Coalescing** | Merging rapid same-key edits (a slider drag) into one undo step. |
| **Transaction** | Several commands grouped into one undo step; rolls back if it throws. |
| **Schema version / migration** | The project file's format number, and the pure function that upgrades an older file to the next format. |
| **Quarantine** | Setting aside an unreadable saved project (never deleting it) before replacing it. |
| **TimeScale** | The single object that converts frames ⇄ pixels for the ruler, clips and playhead. |
| **Poster** | A small JPEG still of a photo/video, stored beside the file and used for tiles, the player and the timeline filmstrip. |
| **Filmstrip / sprite** | One image holding ~20 frames of a video; each timeline cell shows the frame for its own moment by offsetting into it. |
| **Peaks** | A ≤120-number summary of an audio file's loudness over time, used to draw its waveform. |
| **Stored asset** | An imported file kept in the app's media store (`source.type === "stored"`). |
| **Orphan** | A stored file that no project (including quarantined ones) references any more. |
| **Golden frame** | A reference image used by tests to prove rendering didn't change. |
| **PWA** | Progressive Web App — installable, works offline via a service worker. |
| **Rail / Sheet / Layer / Scene** | UI terms from `how_it_works.md §11`. |

---

## B5. Open questions log

Mirror of `Roadmap.md §5`.

| # | Question | Raised | Answer |
|---|---|---|---|
| Q1 | Pull a thin export forward for an early end-to-end milestone? | 2026-10-16 | **Yes** → Phase E1 |
| Q2 | Priority device/browser? | 2026-10-16 | **Safari and Chrome** (D-007) |
| Q3 | Migrate to TypeScript in Phase 0? | 2026-10-16 | **Yes** — done |
| Q4 | On-device-only AI acceptable? | 2026-10-16 | _Question was unclear; re-explained in `Roadmap.md §5`. On-device applied provisionally (D-011); confirm before Phase 5._ |
| Q5 | Keep name FreeCut + original mark? | 2026-10-16 | **Yes** |
| Q6 | English-only first, or multilingual? | 2026-10-16 | **English only** first |
