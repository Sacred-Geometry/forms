# Handoff · Archimedean Solids (Stage 2)

Updated 29 Dec 2026, after S3. The page works at `archimedean-solids/`; it is not on the hub.

## What is there
- `data/archimedean-solids.json`: the 13 solids, the five Platonic solids they come from and ten cuts, as exact text at edge 1 (format in `CONTRIBUTING.md`).
- `js/archimedean-math.js`: reads the text, builds a solid (`solidFor(entry, constantsOf(data), 'mirror')` for a snub's other hand), measures it (`measure`) and cuts a Platonic solid (`cutCorners(s, t)`, 0 ≤ t ≤ 1/2). The largest solid takes about 30 ms to build here.
- `tools/check-archimedean.py`: 863 checks in exact arithmetic, about 10 s. `tools/check-archimedean.mjs`: 595 checks on the drawn solids. Both in CI. Eight values broken on purpose made both fail.

- `archimedean-solids/index.html`, `js/archimedean-solids.js`, `css/archimedean-solids.css`: the 13 solids one at a time (dock list, grouped picker, card with Back and Next), glass, solid and struts, a color for each kind of face, center point, unit switch, views onto a face, a corner or an edge, Explore and Numbers tabs, links, Reset.
- The cut slider on the info card (Explore → Cut a Platonic solid picks the start): any Platonic solid to its midpoint solid and on to its dual, with stops, Play, keys, what is left of volume and area, an outline of the start, the corners cut away, and four Hold still options (`DEFAULTS.hold` is a placeholder until the owner picks, ledger D7).
- `node tools/smoke.mjs archimedean-solids` drives all of it at 1280 and 375 px.

## Good to know
- Each solid stands on the same axes as the Platonic solids in `js/polyhedra.js`, so a cut lands on its solid in place (checked).
- With ξ = 1.71556, the snub dodecahedron's corner radius is √((4 − ξ²)/(3 − ξ²))/2; with t = 1.83929, the snub cube's is √((3 − t)/(2 − t))/2.
- `solidOf` searches every three corners: fine once per solid, too slow for each frame of a slider (ledger I5).

## Known problems
- None in the data.

## Next
S4 Expand, full truncation and snub sliders, and the triangle map (Opus · high). `trianglePoint(u)` already gives the slide's place in the triangle. The Hold still rule between stops (hold the longest edge, or the sphere touching the nearest edges) does not jump on any cut (checked in `tools/check-archimedean.mjs`); check the same for expanding and twisting.
