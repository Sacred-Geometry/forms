# Handoff · Archimedean Solids (Stage 2)

Updated 30 Dec 2026 (S17, then two outside audits). The page is live at `archimedean-solids/` and on the hub. The plan's steps are done.

## What is there
- The 13 solids with sliders from the Platonic solids and a triangle map; spheres, duals, mirror images, compare; tabs Golden (25 rows), Space (11 fillings), Numbers, Make (paper nets, STL, screenshot); a 16-step tour. Shared names are in `AGENTS.md`, data formats in `CONTRIBUTING.md`. The four tetrahedron rows of 30 Dec moved to Platonic Solids the same day (`tet-icosa`, option `inside`); their old links forward (`MOVED` in `js/archimedean-solids.js`). Every line and point the Golden tab draws takes its color from `BASE` (`gLong`, `gShort`, `gMid`, `gExtra`, `gPoint`) and has a picker under Explore, Colors; draw nothing there in a fixed color.
- Data `data/archimedean-solids.json`, math `js/archimedean-math.js`; checks `tools/check-archimedean.py` (977, exact) and `tools/check-archimedean.mjs` (1316, drawn), both in CI; `node tools/smoke.mjs archimedean-solids` at 1280 and 375 px.

## S17
- The truncated icosidodecahedron's net at 1.5 cm: 4 pieces (29, 13, 12 and 8 faces), was 13 with 11 single faces. `repair()` runs only when a net has a loose face, so the other default nets are unchanged. Nets also build about ten times faster.
- Golden: two rows under "Between two solids", `td-id` (Φ) and `ti-co` (Φ²); a row may compare a different sphere of the other solid (`vs`).
- Outside audits (NVIDIA and OpenRouter free, two passes): no note held up.

## 30 Dec: two outside audits (Grok, GPT)
Each note was treated as a lead and checked in the code, the data or SymPy.
- **Held up, fixed or added:** the still page on a data failure, with the reason and Try again (it also ran off the side of a phone and its table had no styles); `convex` and the symmetry rule in the still page's definition, kinds of face in its table; the angle gap at a corner and Descartes' 720°; the decagon's diagonals (Golden); the tetrahedron round each solid; 12 pentagons in any fullerene; roundness ranking; exact corner coordinates; other names; "measured inside the solid" for the angles; how sizes scale; more sources (MathWorld, Grünbaum, two Wikipedia articles); GitHub Actions on Node 24.
- **Found on the way:** the deployed-site check never started by itself and skipped this page's data file. Both fixed in the check.
- **Wrong or already there:** "the live viewer cannot load its data" (the file answers 200 and matched the commit; why it failed for the auditor is not known); a stale deploy (the last one was 30 Dec); no left and right snubs, no note on the near miss, no dual on its own, no shareable links, no keyboard list, no reduced motion, no Φ and φ key, no history, no angles in degrees, no Euler count (all on the page).
- **Not taken:** vertex for corner throughout (the page's plain word; the term is now explained once), the icosahedron's coordinates (belongs to Platonic Solids), a copy button, remembering the last solid (the link does it), a high-contrast palette (colors can be picked, and kinds of face differ by shape), *The Fifty-Nine Icosahedra* as a source (it is about stellations).

## 30 Dec: three rows on the twist
The owner measured the twist's icosahedron with the Phi Checker, and each match was worked out in 3D. Three held and are in the Golden tab under "On the way between solids": `twist-height` (the height of the tetrahedron's face is Φ³ times the part before the icosahedron's edge), `twist-rect` (the icosahedron's golden rectangle and a square reach the tetrahedron's corner) and `twist-side` (straight out from the rectangle's long side, an edge is met at its golden cut). Left out: matches that depend on where the eye is (the 137.5° angle through an edge's midpoint), and the line from a corner to the tetrahedron's corner, which leaves the icosahedron halfway, a ratio of 2.

Labels (owner, 30 Dec): in one drawing a label stands for one length. `twist-rect` and `twist-side` measure everything with the icosahedron’s edge as 1 (`unit`, `tags`), so their lengths read φ², φ, 1, Φ, Φ²; the checker enforces the rule on every row.

## 1 Jan 2027: Clear the highlight in place of Reset
The title card and its closed bar have the Platonic Solids page's **Clear the highlight** (`.clearHi`, `clearGold()`): it takes away the Golden row's drawing and keeps the solid, its hand and the view. Reset is gone (owner's ask); the solid picker leads back to the truncated tetrahedron. On a phone the title card shows the button only while something is lit.

## Good to know
- Each solid stands on the same axes as the Platonic solids in `js/polyhedra.js`, so a cut lands on its solid in place (checked).
- The same turn from the cube and from the octahedron gives opposite snubs, so the hand is named by the squares or pentagons (`turnOf`).
- The truncated icosidodecahedron's corners leave a 6° gap, too narrow for a tab, so a corner takes at most one fold and its net cannot come in one piece.
- What is held still does not jump on any slide (checked with ten times finer steps).

## Known problems
- None in the data. No net has been folded from a real print yet, and the page has not been tried on a real phone.

## Next
Nothing planned. Optional: fold a net from a real print and try the page on a real phone.

## 1 Jan 2027: spheres on the slides
- At a stop that is one of the 13, the spheres, lengths, dual, tetrahedron and compared solid were drawn too large by the slide's edge length (3 to 6 times from a tetrahedron). `unitR()` now gives the one unit for all of them, and `inEdges()` brings the drawn solid into it. The STL uses the same.
- Between stops, where two kinds of face have as many sides, the sphere touches the nearer kind and its row says "the nearest"; the dots sit only where a sphere touches.
- The truncated tetrahedron cut from the dual tetrahedron stands a quarter turn round, so its dual and tetrahedron turn with it (`turnedOver()`).
- The smoke test's step "spheres and layers on the slides" measures every stop of every slider under each Hold still setting.
