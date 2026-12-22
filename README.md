<div align="center">

<img src="public/favicon.svg" width="76" alt="FreeCut logo" />

# FreeCut

**A free video editor that lives in your browser.**<br />
Built phone-first. Works offline. Your footage never leaves your device.

![Version](https://img.shields.io/badge/version-1.9.1-12c6d8?style=flat-square)
![Tests](https://img.shields.io/badge/unit%20tests-677%20passing-2ea44f?style=flat-square)
![PWA](https://img.shields.io/badge/PWA-installable%20%26%20offline-5a4fcf?style=flat-square)
![Status](https://img.shields.io/badge/status-in%20active%20development-f5a524?style=flat-square)

<br />

<img src="docs/screenshots/desktop-editor.png" width="900" alt="FreeCut editing a demo project on desktop: media library on the left, player in the middle, properties on the right, multi-track timeline below" />

<br /><br />

<img src="docs/screenshots/phone-home.png" width="260" alt="FreeCut home screen on a phone" />
&nbsp;&nbsp;&nbsp;&nbsp;
<img src="docs/screenshots/phone-editor.png" width="260" alt="FreeCut editor on a phone: player, a toolbar with split, delete, magnet and snapping, and a timeline with a selected clip" />

<sub>Screenshots show the built-in demo project (generated artwork, not real footage).</sub>

</div>

---

## What is FreeCut?

FreeCut is a video editor in the spirit of CapCut, built with plain web technology so it runs **anywhere a modern
browser does** — and installs to a phone's Home Screen like an app.

- **Phone-first.** The phone layout is the primary design, not a squeezed desktop: a fixed centre playhead over a
  scrolling timeline, big touch targets, press-and-hold to move clips. The desktop layout has the familiar
  media / player / properties / timeline panels.
- **Private by design.** There is no server. Projects and media are stored **on your device** (IndexedDB) and nothing is
  uploaded.
- **Works offline.** Once opened, it is a Progressive Web App with a service worker.
- **Honest.** Every feature in this README is either marked as working or clearly marked as not there yet.

---

## What works today

> ✅ working and tested &nbsp;·&nbsp; 🎨 interface only (shown, not applied yet) &nbsp;·&nbsp; ⬜ not built yet

| Area | Status | Details |
|---|:---:|---|
| **Import media** | ✅ | Video, photos and audio from your device (picker, or drag-and-drop on desktop). Real thumbnails, durations and audio waveforms. Clear per-file errors; one bad file never blocks the rest. iPhone-recorded `.mov` files (HEVC video + AAC sound) are supported, including their sound. |
| **Media library** | ✅ | Filter by type, rename, delete (with its clips), undo. Files survive closing the app. |
| **Playback** | ✅ | Real picture and sound. Sound is the master clock and the picture follows it, kept in step by a drift controller tuned from real-device measurements. Live **sound-level meter**. |
| **Timeline** | ✅ | Multiple tracks (overlay, main, audio), zoom, ruler, filmstrips, waveforms, centre playhead on the phone. |
| **Split · Delete** | ✅ | Split the selected clip at the playhead (or the main-track clip under it); delete the selected clip. |
| **Trim** | ✅ | Drag the grips at a clip's ends; live preview; respects the length of the source file. |
| **Move · Re-order** | ✅ | Drag a clip along its track; on the main track the others make room. Drag **between tracks** (pictures → main/overlay, sound → audio). |
| **Main track magnet** | ✅ | Delete, trim and re-order close or open gaps on the main track automatically (can be turned off). |
| **Auto snapping** | ✅ | Dragged edges catch on the playhead, the start of the timeline and other clips' edges, with a guide line. |
| **Undo / redo** | ✅ | Every edit is one undoable step. |
| **Autosave** | ✅ | Saved continuously on the device, with a truthful save indicator. |
| **Installable & offline** | ✅ | Add to Home Screen; iOS-specific fixes included. |
| **Detach audio · Linkage** | ✅ | A video and its detached sound move, trim, split and delete together. |
| **Duplicate · Multi-select · Copy / paste** | ✅ | Ctrl/Cmd+D, C, V; Shift/Ctrl/Cmd-click, or the Select button on a phone. |
| Overlay as a real overlay (size, position) | ⬜ | A clip on the overlay track currently *replaces* the main picture; the player shows one picture at a time. |
| Properties panel (filters, zoom, opacity, blend…) | 🎨 | Values are stored in the project but not applied to the picture yet. |
| Text · Stickers · Effects · Transitions · Filters | 🎨 | Designed screens, no engine yet. |
| **Export to a video file** | ⬜ | Planned right after the timeline work (see roadmap). |
| Several projects | ⬜ | One project per device for now. |

---

## Using the editor

<table>
<tr><th></th><th>📱 Phone</th><th>🖥️ Desktop</th></tr>
<tr><td><b>Select a clip</b></td><td>Tap it</td><td>Click it</td></tr>
<tr><td><b>Move a clip</b></td><td>Press and <b>hold</b> (about ½ s, with a small buzz), then drag — sideways to move, up/down to change track. A quick swipe still scrolls the timeline.</td><td>Drag it</td></tr>
<tr><td><b>Trim</b></td><td>Select the clip, drag the white grips at its ends</td><td>Same</td></tr>
<tr><td><b>Split</b></td><td>Put the playhead inside a clip, tap ✂️</td><td>Playhead inside a clip, click ✂️ or press <kbd>S</kbd></td></tr>
<tr><td><b>Delete</b></td><td>Select, tap 🗑</td><td>Select, click 🗑 or press <kbd>Delete</kbd> / <kbd>Backspace</kbd></td></tr>
<tr><td><b>Undo / redo</b></td><td>Buttons in the player bar</td><td>Buttons, <kbd>Ctrl/⌘</kbd>+<kbd>Z</kbd>, <kbd>Ctrl/⌘</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> or <kbd>Ctrl</kbd>+<kbd>Y</kbd></td></tr>
<tr><td><b>Move through time</b></td><td>Drag the timeline (the playhead stays in the centre); pinch or ± to zoom</td><td>Click the ruler, drag the playhead; zoom slider</td></tr>
</table>

**Two toggles on the timeline toolbar** (each tap shows a short message saying what it did):

- **Main track magnet** (the two-blocks icon) — on by default. Deleting, trimming or re-ordering closes or opens gaps
  on the main track for you.
- **Auto snapping** (the horseshoe) — dragged edges catch on the playhead and other clips.

---

## Getting started

**You need:** [Node.js](https://nodejs.org) 18.18 or newer (CI uses 22) and npm.

```bash
git clone <repository-url> freecut
cd freecut
npm ci            # install exactly what package-lock.json says
npm run dev       # → http://localhost:5173
```

### Try it on your phone

```bash
npm run dev -- --host      # then open http://<your-computer's-ip>:5173 on the phone (same Wi-Fi)
```

Some things only behave like the real app over HTTPS (service worker, "Add to Home Screen"). Deploy a preview — the
project includes a ready-made [`vercel.json`](vercel.json) — and open that on the phone.

### Install it like an app

- **iPhone / iPad (Safari):** Share → **Add to Home Screen**.
- **Android / desktop Chrome:** use the browser's **Install** option.

### Everyday commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type-check, then a production build in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run verify` | **Run this before you commit:** typecheck → lint → unit tests → build |
| `npm test` / `npm run test:watch` | Unit tests (Vitest) |
| `npm run e2e` | End-to-end tests (Playwright; browsers: `npx playwright install`) |
| `npm run typecheck` · `npm run lint` · `npm run format` | The individual checks / auto-format |

---

## How it is built

**Stack:** React 18 · TypeScript (strict) · Vite · Web Audio API · IndexedDB · Vitest · Playwright. No UI framework and
no runtime dependencies beyond React and an icon set. No remote assets.

```mermaid
flowchart LR
  UI["UI<br/>React components"] -- "store.execute(command)" --> S["Project store<br/>commands · undo / redo"]
  S -- "new project" --> UI
  S -- "autosave" --> DB[("IndexedDB<br/>projects + media")]
  M["Media pipeline<br/>import · probe · thumbnails"] --> DB
  S --> E["Playback engine<br/>sound = master clock"]
  E --> A["Web Audio"]
  E --> V["Picture (video element)<br/>kept in step"]
```

A few rules the code follows (and the tests defend):

- **The project is data; edits are commands.** The UI never changes the project directly. Every edit is a small pure
  function (`store/commands.ts`) that returns the new project — or the *same* project when nothing changes — and each
  is one undo step.
- **Time is whole frames.** Seconds and pixels only appear at the edges.
- **Rules live in pure modules** (`model/trim.ts`, `model/move.ts`, `model/snap.ts`, …) with no React or DOM, so the
  on-screen drag and the command that finally applies it share the same code and cannot disagree.
- **Sound leads, the picture follows.** The audio clock is the master; a small controller nudges or jumps the video
  to keep it in step, with measured limits.

<details>
<summary><b>Where things are</b></summary>

```
src/
  app/          startup, navigation between Home and the editor, error boundary, brand
  home/         the Home screen (project card, actions, Playback check)
  editor/       the editor: player, media panel, properties, toolbar, diagnostics panel
    timeline/   desktop + phone timelines, clips, trim grips, move & snapping controllers
  model/        the project data model, schema, migrations — and the pure editing rules
  store/        stores, commands, undo/redo history, selection, preferences
  engine/       playback: transport clock, audio engine, A/V sync (drift), live diagnostics
  diagnostics/  the "Playback check" that measures sound, codecs and frame timing on your device
  media/        import, probing, thumbnails, filmstrips, storage of media, MP4/MOV sound extraction
  storage/      IndexedDB wrapper, project repository, autosave
  ui/ util/     small shared pieces
  styles/       plain CSS files with design tokens as CSS variables
test/           shared test helpers
e2e/            Playwright end-to-end tests (desktop and phone, Chromium and WebKit)
scripts/        helper scripts (CI failure digest, README screenshots)
docs/           screenshots
```

</details>

---

## Quality

- **677 unit tests** cover the model, commands, media pipeline, playback engine and the timeline interactions
  (drags are tested with simulated pointer events on both layouts).
- **End-to-end tests** drive the real app in a browser with real mouse drags: import, add to timeline, split, trim,
  move, snapping, undo, and more — on a desktop and a phone-sized screen.
- **Continuous integration** runs the checks above and the end-to-end suites in Chromium and WebKit.
  *Current status:* the verify and Chromium jobs pass; the **WebKit end-to-end job is failing and parked** (a failure
  digest step is already wired up for when it is picked up again).
- **Device-tested on a real iPhone** throughout development; the project notes record exactly what has and has not
  been verified on a device.

### When something looks wrong

- **Home → Me → Playback check** measures sound, codecs and frame timing on *your* device and produces a report you can
  copy.
- **Editor → Menu (☰)** switches on a small live **diagnostics panel** (play state, video state, sound state, drift,
  recent events) — a screenshot of it is the most useful thing to attach to a bug report.

---

## Roadmap

| Phase | What | Status |
|---|---|:---:|
| 0 | Foundations: data model, commands, undo/redo, autosave, tests | ✅ |
| 1a | Real media: import, library, thumbnails, persistence | ✅ |
| 1b | Real playback with sound; keeping picture and sound in step | ✅ |
| 1c | Several projects, proxies for very heavy clips, storage manager | ⬜ |
| **2** | **Timeline editing core** — split, delete, trim, move, between tracks, magnet, snapping, multi-select, duplicate, copy/paste, detach audio, linkage | 🟡 **in progress** |
| | *Still to do in 2:* linkage (a video and its sound move together) | |
| E1 | A first, simple **export to a playable video file** | ⬜ |
| 3 | Properties and animation: transform, speed, keyframes, masks | ⬜ |
| 4 | Effects engine: filters, adjustments, effects, transitions | ⬜ |
| 5 | Text, captions, stickers | ⬜ |
| 6 | Audio: mixer, fades, voice-over | ⬜ |
| 7–11 | Full export, AI tools, templates and capture, hardening, stretch goals | ⬜ |

The full plan, with scope and acceptance criteria for every phase, is in [`Roadmap.md`](Roadmap.md).

---

## Project documents

| File | What it is |
|---|---|
| [`Roadmap.md`](Roadmap.md) | The plan: every phase, its scope, and a status tracker |
| [`Handover.md`](Handover.md) | The living status: what exists, conventions, and the step-by-step **device test script** |
| [`Knowledge_Contribution.md`](Knowledge_Contribution.md) | Numbered engineering notes (`L-0xx`): what was measured, decided and learned — including what turned out to be wrong |
| [`CHANGES.md`](CHANGES.md) | What changed in the latest version, and how to test it |
| [`how_it_works.md`](how_it_works.md) | A guided tour of the architecture *(tour written at v1.4.1, with a section on the editing work since)* |

---

## Contributing

1. `npm ci`, then work on a branch.
2. Add or change behaviour **as a command or a pure function first**, with a test; then connect the UI.
3. Run **`npm run verify`** and, for anything interactive, the relevant end-to-end test. Interaction bugs have a way of
   hiding on one layout only — test both the phone and the desktop layout.
4. Keep the rules above: no direct project mutation from the UI, whole frames, no remote assets, reduced motion honoured.

### Regenerating the screenshots

```bash
npm run build && npx vite preview --port 4173 &
node scripts/readme-screenshots.mjs        # writes docs/screenshots/*.png
```

### License

No licence has been chosen yet, so by default **all rights are reserved**. If you want others to be able to use, fork or
contribute, add a `LICENSE` file (MIT and Apache-2.0 are the common choices for projects like this).
