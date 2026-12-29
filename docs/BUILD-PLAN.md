# Build plan · Forms

Public steps from the owner's Stage 2 ledger. One step is one session and one PR into `main`. Status: `[ ]` to do, `[x]` done, `[~]` ongoing. Steps before this repo (S1 to S11, golden-section PRs 40 to 47) built the Platonic Solids page in golden-section.

## Platonic Solids (`ps`)
- [x] S4 Port Platonic Solids and build the shared 3D viewer: the page moves to `platonic-solids/` here, split into `js/viewer3d.js`, `css/viewer3d.css`, `js/polyhedra.js`, `js/platonic-solids.js`, `css/platonic-solids.css` and `data/platonic-solids.json`; unit switch gains cube, tetrahedron and octahedron edges; exact spheres; nets fit a page; checker sections; no-WebGL fallback.
- [x] S15 Browser smoke test: `tools/smoke.mjs` loads each live page at 1280 and 375 px, fails on console errors, steps the tour, switches nest and unit, opens Numbers and Make it. Run by hand, not in CI.
- [x] S16 Golden tab: golden cuts, lines, planes and size chains found in the nest, each drawn and checked in SymPy; the Nine Square sphere on every cube and star fill that holds the grid; star tetrahedron edge 14.
- [x] S14 Shareable links for unit, look, stellation depth and the picked fill (`#route&unit=…&look=…&out=…&in=1&tet=…&opt=…`, old links unchanged); accessibility pass on the side panel (focus in and out, announced tab changes, arrow-key tabs, Esc), shared viewer ?v= raised.
- [x] S17 Golden aspects in the other nests and fills: `tools/find-golden.py` (search) on `tools/nestmodels.py`; seven new aspects (five cubes, ten tetrahedra, dodecahedra and icosahedra fills, diameters of the nest and its cycle in), each opened in its nest and checked in SymPy; the short part of a cut in red dashes.
- [x] S18 Contrast (I30): line colors darkened (light) or lightened (dark) to at least 4 : 1, dimmed layers thinner and grayer at 3.6 : 1 or more, instead of faint alpha.
- [x] S13 Lighter first view (Layers, Sphere checker and Fill space start closed; a "Start here" line), a Terms block in Numbers, tap targets of at least 44 px on touch screens (tour step buttons, title links, Replay, hint buttons).
- [x] S12 Golden ruler in 3D: the Nine Square ruler (marks ±1, ±√5, ±3 at g/2 edges, steps φ² teal, φ gold, 1 blue, the Φ : 1 cuts on the center lines, diagonals and inner grid lines) on each 3 × 3 grid of the cubes and star tetrahedra of the sphere checker; every grid of each model listed; checked in `tools/check-solids.py` and `tools/validate.mjs`.
- [x] 15 Dec owner notes: color picker for layers and highlights, Clear the highlight on the title card, title and info cards that close on their own (outside the numbered steps).
- [x] 17 Dec audit and housekeeping (outside the numbered steps): outside readings checked and dismissed, share card kicker, Nine Square wording, no-WebGL table (I33), deployed-site check `tools/check-live.mjs` (I35), the tour's nine-step line (I34, already built).
- [x] 22 Dec audit (outside the numbered steps): keyboard control of the model, wording of the golden fits, hub text, phone tabs, labels.
- [~] S9 Ongoing: outside audit calls (NVIDIA · OpenRouter free); last run 17 Dec.
- [ ] S8 Release the next 3D pages (each on its own, D3).

## Torus (`to`)
- [x] Built, audited and live on the hub (19 Dec 2026); details in `docs/stage2/to-HANDOFF.md`.

## Archimedean Solids (`as`)
- [~] Built, waiting for the owner's review before release; steps in `docs/stage2/as-PLAN.md`.

## Human Body (`hb`), Cosmic Planes (`cp`)
- [ ] Each: settle the artifact in chat, then port it onto the shared viewer here.
