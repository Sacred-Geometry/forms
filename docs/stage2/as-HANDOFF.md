# Handoff · Archimedean Solids (Stage 2)

Updated 30 Dec 2026 (S17). The page is live at `archimedean-solids/` and on the hub. The plan's steps are done.

## What is there
- The 13 solids with sliders from the Platonic solids and a triangle map; spheres, duals, mirror images, compare; tabs Golden (21 rows), Space (11 fillings), Numbers, Make (paper nets, STL, screenshot); a 16-step tour. Shared names are in `AGENTS.md`, data formats in `CONTRIBUTING.md`.
- Data `data/archimedean-solids.json`, math `js/archimedean-math.js`; checks `tools/check-archimedean.py` (912, exact) and `tools/check-archimedean.mjs` (1316, drawn), both in CI; `node tools/smoke.mjs archimedean-solids` at 1280 and 375 px.

## S17
- The truncated icosidodecahedron's net at 1.5 cm: 4 pieces (29, 13, 12 and 8 faces), was 13 with 11 single faces. `repair()` runs only when a net has a loose face, so the other default nets are unchanged. Nets also build about ten times faster.
- Golden: two rows under "Between two solids", `td-id` (Φ) and `ti-co` (Φ²); a row may compare a different sphere of the other solid (`vs`).
- Outside audits (NVIDIA and OpenRouter free, two passes): no note held up.

## Good to know
- Each solid stands on the same axes as the Platonic solids in `js/polyhedra.js`, so a cut lands on its solid in place (checked).
- The same turn from the cube and from the octahedron gives opposite snubs, so the hand is named by the squares or pentagons (`turnOf`).
- The truncated icosidodecahedron's corners leave a 6° gap, too narrow for a tab, so a corner takes at most one fold and its net cannot come in one piece.
- What is held still does not jump on any slide (checked with ten times finer steps).

## Known problems
- None in the data. No net has been folded from a real print yet, and the page has not been tried on a real phone.

## Next
Nothing planned. Optional: fold a net from a real print and try the page on a real phone.
