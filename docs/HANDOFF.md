# Handoff · Forms

Updated 15 Dec 2026, after the owner's color notes. S12 (golden ruler in 3D) was merged into `main` as [forms#15](https://github.com/Sacred-Geometry/forms/pull/15).

## What the site does now
- Hub plus Platonic Solids (`platonic-solids/`) on the shared viewer (`js/viewer3d.js`, `css/viewer3d.css`) and pure geometry (`js/polyhedra.js`).
- Unit switch, sphere checker, nets and STL, Golden tab (22 rows), nests and fills, cuboctahedron views, contrast tones (S18), lighter first view (S13).
- **Golden ruler (S12).** Sphere checker, on the cubes 3, 5, 6, 7 and star tetrahedra 6 to 14: switch "The golden ruler" (chips: center lines, diagonals, inner grid lines). Marks ±1, ±√5, ±3 at g/2 edges, bars colored φ² teal, φ gold, 1 blue, the Φ : 1 cuts, a readout, every 3 × 3 grid of the model listed, and the line that the √11/2 sphere carries no golden cut itself. Code: `rulerGeom`, `drawRuler`, `rulerReadout`, `rulerMark`. Data: `nineSquare.ruler`, `cases[].grids`. Kept in Forms, not a 3D view on the Nine Square page (reasons in AGENTS.md).

## Owner notes, 15 Dec (after S12, outside the numbered steps)
- Color picker ported from the Yin Yang Generator (`js/color-picker.js`): Layers → Customize colors, Look → Highlight colors (Φ, Φ², Φ³, 1, the ring; ruler steps 1, φ, φ²), kept in the browser, with contrast rules for picks. Clear the highlight sits on the title card and its closed bar; the title and info cards close and open on their own. Details in AGENTS.md. The closed info card leaves a bar with a Sphere checker button and, while it is on, a box that folds: Outside, Middle, Inside and a tick per layer drawn (or Follow the tour). Viewer js `?v=6`, css `?v=7`, page js `?v=18`, css `?v=10`, data `?v=6`.

## Last step (S12)
- ~40 new checks in `tools/check-solids.py` (positions from the lattice, sphere marks, no golden cut among the sphere's corners, `grids` lists) and a recompute in `tools/validate.mjs`. `check-solids`, `validate`, `check-nets`, `smoke` pass.
- Audit (milestone): NVIDIA nemotron-3-ultra stopped inside its reasoning with no verdict (its one worry was the grid-side 1 versus 2 scaling the note already explains); OpenRouter free was rate-limited (429) or ran out of tokens. No note to act on. `tools/audit.mjs` gets 401 from node here; curl with no Authorization header works.

## Known problems
- Labels on the center line can overlap when it points at the camera; the ruler is drawn only on the grid nearest the center.
- Share card (`og-image.png`, `card.png`) still says "Golden Section". The search lists more than the Golden tab shows.
- Open question: owner's "cube 6 × 6 (√38)": the 6×6×6 grids sit at layers 0 to 3 (spheres √10, √11, √14, √19); √38 is only a chord length.

## Next
Pick the grid to draw (outer face, other layers) if wanted; Torus: settle the artifact in chat, then port it onto `js/viewer3d.js`.
