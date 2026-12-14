# Handoff · Forms

Updated 14 Dec 2026, after S15 (browser smoke test).

## State
- The hub (`index.html`, `data/pages.json`) and Platonic Solids at `platonic-solids/`, on the shared viewer (`js/viewer3d.js`, `css/viewer3d.css`) and pure geometry (`js/polyhedra.js`).
- Exact unit switch, sphere checker with exact radii, nets and STL, Nine Square sphere on the cube and star fills: unchanged since S16.
- Golden tab: 22 rows. Golden-nest groups (edges carried on, lines, planes, edges and spheres, one cycle further in), then "The other nests and fills": five cubes, ten tetrahedra, dodecahedra, icosahedra, duals, golden rectangles. A row opens its nest, option or cycle, dims the shells and draws the cut: long gold, short in red dashes (owner's pick, S17). A closing line names where the search found nothing beyond the golden nest.
- Search: `tools/find-golden.py <nest>[:<option>]|all` on `tools/nestmodels.py` (exact corners of every nest and fill, keyed like the page's layers). It prints lines with golden cuts (marked shown, nest or new), planes and Φ chains.
- Checks: `tools/check-solids.py` (about 45 s) also checks each aspect's layers and edge crossings and reruns the search for the `searched` claim. `check-nets.mjs` and `validate.mjs` are unchanged. All three run in CI.

## S15 in short
- `tools/smoke.mjs` (see AGENTS.md): passes on `platonic-solids/` at 1280 and 375 px in about 20 s. Left out of CI. No page change, so the contrast problem below (I30) is still open: it needs the owner's choice of look.

## S17 in short
Seven new aspects: icosahedra on one diameter; three dodecahedra on one diameter (cycle in); the five cubes' pentagram; a tetrahedron's edge crossed five times; a golden line in the dodecahedra fill and one in the icosahedra fill. None were found in Two paths, the golden rectangles, the cube and tetrahedron dual pairs, or Kepler's nest. The grid fills cannot have any.

## Known problems
- Dimmed layers are very faint by design: stroke opacity 0.26 (0.13 while a golden aspect is drawn) gives about 1.05 to 1.2 to 1 against the page background, light and dark; full-strength gold on the light background is only about 1.4 to 1 (gold #e6b84a). Neither meets 3 to 1 for graphics. Not changed (owner's look); the same facts are in text and labels. Decide whether to raise them.
- The share card (`og-image.png`, `card.png`) still carries the old "Golden Section" label.
- The search lists more than the tab shows: the planes of the fills (no golden cut on their lines), the second ten-tetrahedra line through a cube face center, and the longer cycle-out diameters. Pick these up only if wanted.
- The tetrahedron in the icosahedron is not in `nestmodels.py` (its apex is not in Q(√5)), so the search has not covered it.

## S14 in short
- Hash: route plus `&unit=`, `look=`, `out=`, `in=1`, `tet=`, `opt=` (format in CONTRIBUTING.md); `setHash(route)` adds the current settings, `fromHash()` applies them (invalid ones ignored; `opt` only if its chip exists). Old `#step-n`, `#make`, nest and `#golden-<id>` links open as before.
- Shell (`bindShell`): opening the sheet from its button moves focus to the selected tab; Esc, the close button and a row that closes it on a phone return focus to the Explore button; tabs are one Tab stop with arrow, Home and End keys (roving tabindex); a polite `#srStatus` line announces "Side panel open, <tab> tab", "<tab> tab", "Side panel closed". Tested by keyboard in headless Chromium. Dock order (Free, Pentagon, Triangle, Square, Fit, style, Spin, direction, Spheres, ×) is already logical; `#tour` keeps its `aria-live="polite"`. Passes: sheet hidden with `visibility` when closed (not tabbable), visible focus ring.

## Next
Golden ruler ticks in 3D (ledger S12). Torus: settle the artifact in chat, then port it onto `js/viewer3d.js`.