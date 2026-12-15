# Handoff · Forms

Updated 14 Dec 2026, after S18 (contrast, I30). PR [forms#11](https://github.com/Sacred-Geometry/forms/pull/11) is a draft into `main`, not merged.

## Cuboctahedron struts and alone (15 Dec 2026)
- **Struts to the center** (layer `ctrStruts`, hash `cstruts=1`, state `S.cstruts`): twelve struts from the center to the vector equilibrium's corners, each as long as an edge (each corner is 1 from the center). Also a switch in the Layers list.
- **Cuboctahedron alone** (hash `calone=1`, state `S.calone`, `aloneOn()`): holds back every other layer and shows the cuboctahedron with its explanation (Archimedean, not Platonic or regular). Its layer switches are disabled while it is on. Both buttons sit in the Center point group, even edges only.
- Not written: "made from joining star tetrahedra". A star tetrahedron is 3 octahedra in volume and the cuboctahedron of the same edge is 5, so it cannot be built from whole stars; the text says eight tetrahedra and six half-octahedra meet at the center instead.
- Page script `?v=12`. `validate` and `check-nets` pass.

## Fixes after review (15 Dec 2026)
- **Blank model in the Golden tab (fixed).** A Golden row whose line runs through the center (`icosahedra-diameter`, `dodecahedra-diameter`, the sphere and face rows that look along a diameter) gave `goldView` a zero midpoint; `unit(0)` was NaN, the camera went to NaN and the model vanished until a refresh. `goldView` now leans toward the midpoint only when it is not at the center; the shared `fitTo` (`js/viewer3d.js`, `?v=4`) also refuses a NaN or zero direction. `tools/smoke.mjs` has a new "golden rows" step: every row and every cut must leave the camera finite (it fails on the old code).
- **Golden rectangles, "With the dodecahedron".** Kept, and now it says something: six of the dodecahedron's edges lie in the three rectangles' planes, parallel to a long side and the same length (layer `rectEdges`, gold, drawn thicker than the purple struts); the text says the icosahedron's corners are not the dodecahedron's.
- **Star tetrahedra, even edges (4, 8, 12): "Pull back to see the cuboctahedron"** (button in the Center point group, hash `pull=1`, state `S.pull`). Each of the eight points moves out along its corner direction, the shared octahedron shows only as its 12 edges, and the vector equilibrium inside it gets faces. It is named a cuboctahedron (8 triangles, 6 squares; Archimedean, not a Platonic solid) in the label, the center tag and the text. From an odd edge the button goes to edge 4.
- **Tour card:** one line says what the nine steps are (ledger I34).
- Page script `?v=11`, viewer `?v=4`. `validate`, `check-nets`, `smoke` pass. `check-solids.py` not rerun (no data change).

## S9: GPT audit (14 Dec 2026)
- Fixed: the 120-cell paragraph (spherical S³ dihedral 120°, flat 116.565°, 10.305° gap, not the 144° of the 4D polytope); data fields `cell120.sphericalDihedral` / `sphericalAngleDifference` and its check; the κ comment in `js/polyhedra.js`; fill cards say overlaps are floating-point estimates (1e-9); sphere checker names (circumsphere, midsphere, insphere). Page script `?v=10`.
- Dismissed: smoke test in CI (owner's rule: not in CI, slower and less steady); data fetch warning (no failure found); dimmed-layer contrast (done in S18, 3.6 : 1); Φ/φ key (box exists); self-hosting three.js (pinned, not needed now).
- New issues: static SVG fallback without WebGL; one-line guide to the nine tour steps; a deployed-site check.

## State
- The hub and Platonic Solids (`platonic-solids/`) on the shared viewer (`js/viewer3d.js`, `css/viewer3d.css`) and pure geometry (`js/polyhedra.js`). Unit switch, sphere checker, nets and STL, Nine Square spheres, Golden tab (22 rows, long piece gold, short piece red dashes) unchanged.
- Checks: `tools/check-solids.py` (about 45 s), `check-nets.mjs`, `validate.mjs` in CI; `tools/smoke.mjs` by hand.

## S18: contrast (I30)
- `tone(hex, min, gray)` in `js/platonic-solids.js` (above `SPHC`) colors every layer, golden-cut piece, ring and dot. Nominal colors (`COL`, data, swatches) are kept. Light mode darkens, dark mode lightens, only until `MIN_FULL = 4` : 1 against the worse end of the page gradient (`BG_ENDS`). A dimmed layer is the same hue pulled toward gray (30%; 60% while a golden aspect is drawn) down to `MIN_DIM = 3.6` : 1, opaque, thinner (x0.6; x0.45). `GC` colors are getters; a scheme change restyles. Targets sit above 3 because lit struts are shaded. `.gtag` border darkened.
- Ratios, worse end of the gradient, before → after: dim gold light 1.09 → 3.6, dark 1.69 → 8.3; dim aspect gold light 1.05 → 3.6; dim icosahedron blue 1.30–1.34 → 3.6; full gold light 1.40 → 4.0 (#e6b84a → #82682a); full octa light 1.84 → 4.0; short red dark 2.98 → 4.0; cube and dodeca dark 2.90 and 3.00 → 4.0.
- Rendered pixels (canvas against the same screen without it; rough, edge pixels and shading count): median 1.5 → 3.0 light, 4.5 → 7.0 dark at the nest tour step 7; aspect light 1.5 → 2.8.
- Checked by eye at 1280 and 375 px, light and dark: step 7, the octahedron-edge aspect, the duals nest. Gold and red stay distinct. `validate`, `check-nets`, `smoke` pass. No shared file changed, so no `?v=` raise there; page script `?v=9`, css `?v=6`.
- Limit: bright layers in dark mode (gold, orange, salmon) are far above 3 : 1, so dimmed there differs by thickness and grayness only.

## Known problems
- Not changed: sphere checker shells and lines, faces (fill 0.05–0.17), the `solid` look in dark mode (colors x 0.45).
- Share card (`og-image.png`, `card.png`) still carries the old "Golden Section" label.
- The search lists more than the Golden tab shows; the tetrahedron in the icosahedron is not in `nestmodels.py`.

## Next
Golden ruler ticks in 3D (ledger S12). Torus: settle the artifact in chat, then port it onto `js/viewer3d.js`.
