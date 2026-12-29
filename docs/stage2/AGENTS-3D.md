# AGENTS-3D.md · Stage 2

Notes for any coding agent on a Stage 2 step. Read with `AGENTS.md` (house style, ground rules, session loop). Keep this file short; `/end-session` changes it only when something durable changes.

## The pages

- **Platonic Solids** (key `ps`): The five Platonic solids nested by the golden ratio, from an icosahedron φ out to a dodecahedron Φ³, with a tour, sphere checker, other nests and nets to fold.
- **Torus** (key `to`): An exploration of tori: ring, horn and spindle tori, the golden torus, Fibonacci torus knots, Villarceau circles, flows and dual tori.
- **Archimedean Solids** (key `as`): The 13 Archimedean solids in 3D, with sliders that cut, expand and twist the Platonic solids into them, and the golden ratio where it appears. Built straight in this repo on draft PRs (ledger decision D1), not as a chat artifact first.
- **Human Body** (key `hb`): Male and female figures in 3D with the golden-ratio proportions claimed by Vitruvius, Leonardo, Zeising and Le Corbusier, set against measured averages.
- **Cosmic Planes** (key `cp`): The planes of the cosmos in 3D, with their true angles and golden links such as Venus' pentagram; scope set by D1.
- **Phi Checker** (key `pc`): Golden Calipers: an overlay for any page that measures in powers of φ, with a golden-rectangle frame, sliding scale, measuring clicks, golden circles, triangles and spirals, and a magnifier. Free, no signup, no tracking.

Each page is built and settled first as an artifact in the owner's chat. A Code step ports a settled artifact into the repo; it doesn't redesign it. Chat pushes the settled artifact's source to the `stage2` branch as `drafts/<page>.html`; the port step splits it into the files below and deletes the draft in the same PR.

## Where work lands

- Base branch `main` (ledger decision D4 in Torus: the `stage2` branch was never created, so 3D PRs go into `main`). Branch per step `<key>-s<n>-<slug>`, PR into `main`, title `<Page> S<n>: <step title>`. A page not yet released stays a draft PR until its release step.
- No 3D page is linked from the hub or listed in `data/pages.json` before its release step (ledger decision D3).

## Ground rules for 3D pages

- Everything in `AGENTS.md` holds: no build step, content in data files, exact values in the data, American spelling, system fonts, Φ and φ as written there.
- three.js only from jsDelivr, pinned to `three@0.170.0` (as the labyrinth pages), through one import map in each page shell.
- One shared viewer, built once in Platonic Solids and ported: `css/viewer3d.css` and `js/viewer3d.js` (renderer, camera, OrbitControls, views and fit, render on demand, tour card and player, switches, sheet tabs, toast, hash routes). It follows the labyrinth pages' shell (title block, bottom dock, side sheet) with the same element ids and class names. A page adds `js/<page>.js` and `data/<page>.json` only.
- Geometry is computed from the exact data. `tools/check-<page>.py` (SymPy) checks every claimed ratio in exact arithmetic and runs in CI; the page recomputes in floating point and says so ("recomputed", never "proved").
- Fast on a 375 px phone: instanced meshes, render only on change, pixel ratio at most 2. Every control works from the keyboard; dark mode reads well.
- Never read an STL, GLB or the labyrinth's `index.html` (590 KB) whole: search them and read only the ranges you need.

## Session loop for Stage 2

- The brief starts with the Stage 2 ledger's link and `/start-session S<n>` and names the project key. In the session commands, `docs/BUILD-PLAN.md` means `docs/stage2/<key>-PLAN.md` and `docs/HANDOFF.md` means `docs/stage2/<key>-HANDOFF.md`.
- `/end-session` rewrites the page's own handoff file and prints the ledger-sync block with `"project": "<key>"`.
- Private steps: read them in the Stage 2 ledger (`db_get` on `<key>-items/S<n>`). Nothing private, and nothing personal, goes into the repo.
