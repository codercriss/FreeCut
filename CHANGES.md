# CHANGES — v1.9.0 → v1.9.1 (documentation: a completely redesigned README)

**No app code changed** — this release is documentation only.

## What's new

- **`README.md` rewritten from scratch.** The old one still described v1.4.1. The new one has:
  - a proper header with **real screenshots** (desktop editor; phone Home and phone editor),
  - an honest **"What works today"** table (✅ working · 🎨 interface only · ⬜ not built yet),
  - a **"Using the editor"** guide for phone and desktop (gestures, keys, the two toolbar toggles),
  - **Getting started** (install, run, try it on a phone, install as an app, every `npm` command),
  - **How it is built** (stack, an architecture diagram, the rules the code follows, a map of the folders),
  - **Quality** (tests, CI — including that the WebKit job is failing and parked — and how to debug on a device),
  - the **Roadmap** at a glance, an index of the **project documents**, contributing notes and a licence note.
- **Screenshots** live in `docs/screenshots/` and can be regenerated with `scripts/readme-screenshots.mjs`.
- **`Roadmap.md`** status tracker and **`Handover.md`** feature table were out of date (they still said Phase 2 had not
  started and that Split / Delete were mock buttons); they now match the README.

## Things to know

- **There is no licence yet** (no `LICENSE` file, no `license` field). The README says so. If you want others to be able
  to use or contribute, tell me which one (MIT or Apache-2.0 are the usual choices) and I'll add it.
- **`how_it_works.md` is still the v1.4.1 tour.** The README links to it and says so. Say the word and I'll refresh it.
- The clone URL in the README is a placeholder (`<repository-url>`) — I couldn't find the address in the project files.

## Verification (run here)

typecheck · lint · format · 677 unit tests · build — green. Every link, image and `npm run` command in the README was
checked mechanically.

## Changed / new files

- `README.md` *(rewritten)*; `docs/screenshots/desktop-editor.png`, `phone-editor.png`, `phone-home.png` **(new)**;
  `scripts/readme-screenshots.mjs` **(new)**
- `Roadmap.md`, `Handover.md`, `CHANGES.md`, `package.json`, `package-lock.json`

## What's next

Back to Phase 2: multi-select, duplicate and copy / paste. (And your P24 result on snapping, when you have it.)
