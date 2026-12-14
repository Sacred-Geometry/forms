# Handoff · Forms

Updated 14 Dec 2026, after S17 (golden aspects in the other nests and fills).

## State
- The hub (`index.html`, `data/pages.json`) and Platonic Solids at `platonic-solids/`, on the shared viewer (`js/viewer3d.js`, `css/viewer3d.css`) and pure geometry (`js/polyhedra.js`).
- Exact unit switch, sphere checker with exact radii, nets and STL, Nine Square sphere on the cube and star fills: unchanged since S16.
- Golden tab: 22 rows. Golden-nest groups (edges carried on, lines, planes, edges and spheres, one cycle further in), then "The other nests and fills": five cubes, ten tetrahedra, dodecahedra, icosahedra, duals, golden rectangles. A row opens its nest, option or cycle, dims the shells and draws the cut: long gold, short in red dashes (owner's pick, S17). A closing line names where the search found nothing beyond the golden nest.
- Search: `tools/find-golden.py <nest>[:<option>]|all` on `tools/nestmodels.py` (exact corners of every nest and fill, keyed like the page's layers). It prints lines with golden cuts (marked shown, nest or new), planes and Φ chains.
- Checks: `tools/check-solids.py` (about 45 s) also checks each aspect's layers and edge crossings and reruns the search for the `searched` claim. `check-nets.mjs` and `validate.mjs` are unchanged. All three run in CI.

## S17 in short
Seven new aspects: icosahedra on one diameter; three dodecahedra on one diameter (cycle in); the five cubes' pentagram; a tetrahedron's edge crossed five times; a golden line in the dodecahedra fill and one in the icosahedra fill. None were found in Two paths, the golden rectangles, the cube and tetrahedron dual pairs, or Kepler's nest. The grid fills cannot have any.

## Known problems
- The hash restores only nest, step, #make and #golden-<id> (S14).
- The share card (`og-image.png`, `card.png`) still carries the old "Golden Section" label.
- The cube stacks run n = 1 to 7 in the data; n = 8 is not claimed.
- The search lists more than the tab shows: the planes of the fills (no golden cut on their lines), the second ten-tetrahedra line through a cube face center, and the longer cycle-out diameters. Pick these up only if wanted.
- The tetrahedron in the icosahedron is not in `nestmodels.py` (its apex is not in Q(√5)), so the search has not covered it.

## Next
S14 deep links and accessibility, S15 browser smoke test. Golden ruler ticks in 3D (ledger S12). Torus: settle the artifact in chat, then port it onto `js/viewer3d.js`.
