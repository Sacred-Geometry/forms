# Handoff · Torus (Stage 2)
Updated 17 Dec 2026, after the Knots tab and hub card prep (owner allowed pushes to `main` for Torus work).

## State
Torus page on `main`: `torus/index.html`, `js/torus.js`, `js/torus-math.js` (new: pure math, Node imports it), `css/torus.css`, `data/torus.json`. Live at https://sacred-geometry.github.io/forms/torus/. Hub entry is in `data/pages.json` with `"status": "draft"`: the card renders (checked with the entry forced live in the browser). Going live is one word in that file, after the owner signs off (S7).

## Changed
- Bug: chips on the Golden tab (and any tab) now follow the state (`syncChips()`); before, only the tour and Explore refreshed.
- Knots tab: 17 listed knots and links in groups (Fibonacci, Lucas, balanced, Winter's 5 and 7, links); your own p and q (number box, slider, arrow keys, swap, mirror); readout of crossings, genus, rings and linking; inside/outside coloring; crossing counts on the rim and cross-section. Hash `#knot-<p>-<q>[m]`.
- "Some tori, not all" boxes (Golden tab, Knots tab); typed R : r under the sliders (`Φ`, `√5`, `2Φ` accepted).
- Winter's recipe is shown as a (5, 7) knot, said as one reading of his page, not his definition; 7π/(5e) is shown as a near match to Φ, not equal.
- Fixed: link rings drawn twice (ring offset 2π·part/p); I6 (info card empty after a hash route); I9 (math module); I5 (flow claim now checked).
- Dual views: the Shape slider now moves the stacked pair (starts at R : r = 1, horn tori) and the double torus (starts at Φ; marching cubes redrawn on change, normals from the distance field). The axis switch no longer stays on while the sweeping circle is on; each torus gets its own axis and ring.
- Share card and Open Graph image redrawn with the (5, 7) knot.
- Checks pass: `validate`, `check-torus-draw` (518), `check-torus.py`, `smoke torus`.

## Known problems
- Shared viewer: no keyboard orbit help (the viewer toasts on WebGL context loss).
- Outside audit calls (NVIDIA, OpenRouter) returned 401 last time; not retried.

## Next
S7 owner sign-off, then `"status": "live"` in `data/pages.json` for `torus`.
