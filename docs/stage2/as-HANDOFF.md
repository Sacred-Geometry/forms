# Handoff · Archimedean Solids (Stage 2)

Updated 29 Dec 2026, after S1. There is no page yet and nothing on the hub.

## What is there
- `data/archimedean-solids.json`: the 13 solids, the five Platonic solids they come from and ten cuts, as exact text at edge 1 (format in `CONTRIBUTING.md`).
- `js/archimedean-math.js`: reads the text, builds a solid (`solidFor(entry, constantsOf(data), 'mirror')` for a snub's other hand), measures it (`measure`) and cuts a Platonic solid (`cutCorners(s, t)`, 0 ≤ t ≤ 1/2). The largest solid takes about 30 ms to build here.
- `tools/check-archimedean.py`: 863 checks in exact arithmetic, about 10 s. `tools/check-archimedean.mjs`: 484 checks on the drawn solids. Both in CI. Eight values broken on purpose made both fail.

## Good to know
- Each solid stands on the same axes as the Platonic solids in `js/polyhedra.js`, so a cut lands on its solid in place (checked).
- With ξ = 1.71556, the snub dodecahedron's corner radius is √((4 − ξ²)/(3 − ξ²))/2; with t = 1.83929, the snub cube's is √((3 − t)/(2 − t))/2.
- `solidOf` searches every three corners: fine once per solid, too slow for each frame of a slider (ledger I5).

## Known problems
- None in the data.

## Next
S2 The page: 13 solids in the shared viewer, picker, colors and Reset (Opus · high).
