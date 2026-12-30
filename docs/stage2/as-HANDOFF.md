# Handoff · Archimedean Solids (Stage 2)

Updated 30 Dec 2026, after the pre-release audit. The page is complete at `archimedean-solids/` and waits for the owner's go-ahead (S14); it is not on the hub.

## What is there
- `data/archimedean-solids.json`: the 13 solids, the five Platonic solids they come from and ten cuts, as exact text at edge 1 (format in `CONTRIBUTING.md`).
- `js/archimedean-math.js`: reads the text, builds a solid (`solidFor(entry, constantsOf(data), 'mirror')` for a snub's other hand), measures it (`measure`) and slides a Platonic solid through its whole family (`familyOf`, `shapeAt`, `factsAt`, `routeIn`, `toMap`).
- `tools/check-archimedean.py`: 910 checks in exact arithmetic, about 10 s. `tools/check-archimedean.mjs`: 1293 checks on the drawn solids, every slide, dual, filling, paper net and STL. Both in CI. Eight values broken on purpose made both fail.

- `archimedean-solids/index.html`, `js/archimedean-solids.js`, `css/archimedean-solids.css`: the 13 solids one at a time (dock list, grouped picker, card with Back and Next), glass, solid and struts, a color for each kind of face, center point, unit switch, views onto a face, a corner or an edge, Explore and Numbers tabs, links, Reset.
- The sliders on the info card (Explore → Slide between solids picks the start and the move): cut, expand, cut corners and edges, expand and twist, cut the midpoint solid (rectangles first, then squares), twist the expanded solid. Stops, Play, keys, what is left of volume and area, an outline of the start, both hands of the snubs, and four Hold still options on every move (the starting solid is the default, the owner's pick, ledger D7).
- The triangle map under the slider shows and sets the same position by tap, drag and arrow keys; off the sliders it is a free position.
- Explore: spheres and lengths, dual and mirror image, the near miss, where they turn up, history. Tabs: Golden (19 rows), Space (11 fillings), Numbers (with Compare), Make (nets with tabs over several pages, cut-off corners, print sheet, SVG, STL, screenshot). A 16-step tour starts from the title card.
- Share card, hub card, icon and a still image with a table of the 13 for browsers without WebGL.
- `node tools/smoke.mjs archimedean-solids` drives all of it at 1280 and 375 px.

## 30 Dec audit
- Every number of the 13 solids, the five Platonic solids and the ten cuts recomputed a second way (textbook corners and a convex hull, not this repo's code): 2,593 comparisons, no difference. The history and everyday claims were read against the pages they cite.
- Fixed: the tour's text stayed on after another solid or move was picked; links to a tour step, a Golden row or a filling dropped the unit, look or center point; an edge too long for a page broke the print sheet; Play showed beside the near miss; the info card's close button covered the Move list on phones; on a 320 px screen the title card hid the model.
- Wording: plainer slider readout, near-miss text, a few Golden rows and tour steps. The truncated tetrahedron (3.5 cm) and the truncated cube (2.25 cm) now fold from one piece.
- A tour step's link is `#tour-<n>` only while its own view stands (`linkNow()`, `tourLink`); once the visitor changes something the link is that view.
- New smoke step: "leaving the tour, links and an oversized net".

## Good to know
- Each solid stands on the same axes as the Platonic solids in `js/polyhedra.js`, so a cut lands on its solid in place (checked).
- With ξ = 1.71556, the snub dodecahedron's corner radius is √((4 − ξ²)/(3 − ξ²))/2; with t = 1.83929, the snub cube's is √((3 − t)/(2 − t))/2.
- `solidOf` searches every three corners: fine once per solid, too slow for each frame of a slider (ledger I5).

- The same turn from the cube and from the octahedron gives opposite snubs, so the hand is named by the squares or pentagons (`turnOf`). Books differ on which one they call left; the page says how it uses the word.
- The tetrahedron's twist passes the icosahedron where each corner cuts an octahedron edge at φ = 0.618. A plain cut of the icosidodecahedron leaves golden rectangles, 1 : Φ. Both are rows of the Golden tab.
- A net's narrow gaps decide whether glue tabs fit. `netOf` counts a cut edge without room as a failure and prefers more pieces to a missing tab, which is why the truncated icosidodecahedron comes in 13 pieces.
- What is held still does not jump on any slide: the size drawn is continuous, checked with ten times finer steps.

## Known problems
- None in the data. No net has been folded from a real print yet, and the page has not been tried on a real phone.
- The truncated icosidodecahedron's net has 11 loose single faces among its 13 pieces: fiddly to build.

## Next
S14 (owner): look the page over and confirm it is ready. Then S15: status live in `data/pages.json`, the hub's no-JavaScript card and description, links from Platonic Solids and Torus, merge, `tools/check-live.mjs`.
