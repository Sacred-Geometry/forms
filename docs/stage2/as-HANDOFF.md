# Handoff · Archimedean Solids (Stage 2)

Updated 29 Dec 2026, after S2. The page works at `archimedean-solids/`; it is not on the hub.

## What is there
- `data/archimedean-solids.json`: the 13 solids, the five Platonic solids they come from and ten cuts, as exact text at edge 1 (format in `CONTRIBUTING.md`).
- `js/archimedean-math.js`: reads the text, builds a solid (`solidFor(entry, constantsOf(data), 'mirror')` for a snub's other hand), measures it (`measure`) and cuts a Platonic solid (`cutCorners(s, t)`, 0 ≤ t ≤ 1/2). The largest solid takes about 30 ms to build here.
- `tools/check-archimedean.py`: 863 checks in exact arithmetic, about 10 s. `tools/check-archimedean.mjs`: 484 checks on the drawn solids. Both in CI. Eight values broken on purpose made both fail.

- `archimedean-solids/index.html`, `js/archimedean-solids.js`, `css/archimedean-solids.css`: the 13 solids one at a time (dock list, grouped picker, card with Back and Next), glass, solid and struts, a color for each kind of face, center point, unit switch, views onto a face, a corner or an edge, Explore and Numbers tabs, links, Reset.
- `node tools/smoke.mjs archimedean-solids` drives all of it at 1280 and 375 px.

## Good to know
- Each solid stands on the same axes as the Platonic solids in `js/polyhedra.js`, so a cut lands on its solid in place (checked).
- With ξ = 1.71556, the snub dodecahedron's corner radius is √((4 − ξ²)/(3 − ξ²))/2; with t = 1.83929, the snub cube's is √((3 − t)/(2 − t))/2.
- `solidOf` searches every three corners: fine once per solid, too slow for each frame of a slider (ledger I5).

## Known problems
- None in the data.

## Next
S3 Truncation sliders: from a Platonic solid to its Archimedean solids (Opus · high). `build()` takes a solid in `solidOf` form; `cutCorners` gives the corners of a cut. The share image, final icon and fuller no-WebGL text come in S13.
