# Handoff · Forms

Updated 14 Dec 2026, after S18 (contrast, I30).

## State
- The hub (`index.html`, `data/pages.json`) and Platonic Solids at `platonic-solids/`, on the shared viewer (`js/viewer3d.js`, `css/viewer3d.css`) and pure geometry (`js/polyhedra.js`).
- Exact unit switch, sphere checker with exact radii, nets and STL, Nine Square sphere on the cube and star fills: unchanged since S16.
- Golden tab: 22 rows. Golden-nest groups (edges carried on, lines, planes, edges and spheres, one cycle further in), then "The other nests and fills": five cubes, ten tetrahedra, dodecahedra, icosahedra, duals, golden rectangles. A row opens its nest, option or cycle, dims the shells and draws the cut: long gold, short in red dashes (owner's pick, S17). A closing line names where the search found nothing beyond the golden nest.
- Search: `tools/find-golden.py <nest>[:<option>]|all` on `tools/nestmodels.py` (exact corners of every nest and fill, keyed like the page's layers). It prints lines with golden cuts (marked shown, nest or new), planes and Φ chains.
- Checks: `tools/check-solids.py` (about 45 s) also checks each aspect's layers and edge crossings and reruns the search for the `searched` claim. `check-nets.mjs` and `validate.mjs` are unchanged. All three run in CI.

## S15 in short
- `tools/smoke.mjs` (see AGENTS.md): passes on `platonic-solids/` at 1280 and 375 px in about 20 s. Left out of CI. No page change, so the contrast problem below (I30) is still open: it needs the owner's choice of look.

## S17 in short
Seven new Golden aspects (icosahedra and dodecahedra on one diameter, the cubes' pentagram, a tetrahedron edge crossed five times, two fill lines). None found in Two paths, golden rectangles, dual pairs or Kepler's nest.

## S18 in short (I30: 3 to 1 for lines)
- `tone(hex, min, gray)` in `js/platonic-solids.js` (above `SPHC`) draws every layer, golden-cut piece, ring and dot: the nominal colors (`COL`, data, swatches) are kept; in light mode a color is darkened, in dark mode lightened, only as far as `MIN_FULL = 4` : 1 against the worse end of the page gradient (`BG_ENDS`, the `--bg` ends in `css/viewer3d.css`). A dimmed layer (`styleLayer`) is the same hue pulled toward gray (30%, 60% while a golden aspect is drawn) down to `MIN_DIM = 3.6` : 1, opaque, with thinner struts (x0.6, x0.45 for an aspect). Targets sit above 3 because lit struts are shaded. `GC` colors are getters; a scheme change restyles (`matchMedia` listener). Gold label border `.gtag` darkened.
- Measured (nominal color against the worse end of the gradient; the old dim was an alpha blend):

| | light before | light after | dark before | dark after |
|---|---|---|---|---|
| dim, 0.26 (gold #e6b84a) | 1.09 | 3.6 (#847042) | 1.69 | 8.3 (#daba6d) |
| dim, 0.13 aspect (gold) | 1.05 | 3.6 | 1.23 | 8.2 |
| dim 0.26, icosahedron #2f78c4 | 1.34 | 3.6 | 1.30 | 3.6 |
| full gold #e6b84a | 1.40 | 4.0 (#82682a) | 8.38 | 8.38 |
| full octa #d99a2b | 1.84 | 4.0 | 6.37 | 6.37 |
| full short cut red #c43c2a | 3.93 | 4.0 | 2.98 | 4.0 (#cf5f50) |
| full cube #8c6239 / dodeca #7a58c8 (dark) | 4.04 / 3.90 | same | 2.90 / 3.00 | 4.0 |

- Screenshot check (canvas pixels against the same screen with the canvas hidden, rough because of edge pixels and shading): median contrast of drawn pixels, golden nest step 7 light 1.5 to 3.0, dark 4.5 to 7.0; aspect light 1.5 to 2.8, dark 5.6 to 8.4. Checked by eye at 1280 and 375 px, light and dark, on step 7, the octahedron-edge aspect and the duals nest. Long piece (dark gold) and short piece (red dashes) stay easy to tell apart on both backgrounds.
- Limit: in dark mode the bright layers (gold, orange, salmon) are well above 3 : 1 already, so dimmed there differs from normal by thickness and grayness, not by contrast. Not changed: sphere checker shells and lines (`sphereViz`, opacity 0.5), faces (0.05 to 0.17 fill), the `solid` look in dark mode (colors x 0.45).
- No shared file changed, so no `?v=` raise on `viewer3d` or `polyhedra`; `platonic-solids.js` is `?v=9`, its css `?v=6`.

## Known problems
- The share card (`og-image.png`, `card.png`) still carries the old "Golden Section" label.
- The search lists more than the tab shows: the planes of the fills (no golden cut on their lines), the second ten-tetrahedra line through a cube face center, and the longer cycle-out diameters. Pick these up only if wanted.
- The tetrahedron in the icosahedron is not in `nestmodels.py` (its apex is not in Q(√5)), so the search has not covered it.

## S14 in short
- Hash: route plus `&unit=`, `look=`, `out=`, `in=1`, `tet=`, `opt=` (CONTRIBUTING.md). Side panel: focus in and out, arrow-key tabs, `#srStatus` announcements; tested by keyboard.

## Next
Golden ruler ticks in 3D (ledger S12). Torus: settle the artifact in chat, then port it onto `js/viewer3d.js`.