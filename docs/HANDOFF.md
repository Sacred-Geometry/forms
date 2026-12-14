# Handoff · Forms

Updated 14 Dec 2026, after S18 (contrast, I30). PR [forms#11](https://github.com/Sacred-Geometry/forms/pull/11) is a draft into `main`, not merged.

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
