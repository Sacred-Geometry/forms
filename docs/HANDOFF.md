# Handoff · Forms

Updated 14 Dec 2026, after S9 (GPT audit). PR [forms#12](https://github.com/Sacred-Geometry/forms/pull/12) merged into `main`.

## State
- The hub and Platonic Solids (`platonic-solids/`) on the shared viewer (`js/viewer3d.js`, `css/viewer3d.css`) and pure geometry (`js/polyhedra.js`). Unit switch, sphere checker, nets and STL, Nine Square spheres, Golden tab, contrast pass (S18: `tone()`, dimmed layers at 3.6 : 1) unchanged.
- Checks: `tools/check-solids.py` (SymPy, about 45 s), `check-nets.mjs`, `validate.mjs` in CI; `tools/smoke.mjs` by hand.

## S9: GPT audit (14 Dec 2026)
- Fixed: the 120-cell text on the dodecahedra fill card (spherical S³ dihedral 120°, flat 116.565°, gap 10.305°, not the 144° of the 4D polytope); data fields `dihedral.cell120.sphericalDihedral` and `sphericalAngleDifference` with their check; the κ comment in `js/polyhedra.js` (κ² = Φ√5); icosahedra fill note that overlaps are floating-point estimates (1e-9); circumsphere, midsphere and insphere beside the sphere checker labels. Page script `?v=10`.
- Dismissed: smoke test in CI (owner's rule: slower, less steady); data-fetch warning (no failure found); dimmed-layer contrast (S18 did it); Φ/φ key (box exists); self-hosting three.js (pinned, not needed now).

## Known problems
- Share card (`og-image.png`, `card.png`) still carries the old "Golden Section" label.
- The search lists more than the Golden tab shows; the tetrahedron in the icosahedron is not in `nestmodels.py`.
- Not changed: sphere checker shells and lines, faces, the `solid` look in dark mode.
- Open from the audit: static SVG fallback without WebGL; a line guiding the nine tour steps; a deployed-site check.

## Next
Golden ruler ticks in 3D (ledger S12). Torus: settle the artifact in chat, then port it onto `js/viewer3d.js`.
