# Handoff · Forms

Updated 14 Dec 2026, after S13 (lighter first view, Terms, tap targets).

## State
- The repo holds the hub (`index.html`, `data/pages.json`) and Platonic Solids at `platonic-solids/`, split onto the shared viewer (`js/viewer3d.js`, `css/viewer3d.css`) and pure geometry (`js/polyhedra.js`). `golden-section/platonic/` redirects here.
- Unit switch: icosahedron (default), octahedron (and the small tetrahedra), tetrahedron, cube and dodecahedron edges, and the corner sphere radius.
- Sphere radii are exact (`sphereFactors` in the data, checked in SymPy), shown in the chosen unit beside the measured radius.
- Nets turn to fit a portrait page, else a landscape page of their own; small nets share a row. Default size: the step 5 dodecahedron's edge about 3 cm.
- `tools/check-solids.py` runs each section on its own (a wrong claim is a FAIL line); `tools/check-nets.mjs` and `tools/validate.mjs` run in CI too.
- Spin turns clockwise (seen from above) by default; a picker beside Spin in the dock (and in Look) switches it.
- Labels at the middle of a model (center space, center point, the icosahedra's overlap) are callouts above the model.
- A nest's options show in both panels, and each panel says where the other's settings are.
- The sphere checker only draws round a solid that is drawn (picking another goes to its step). On every fill that holds a centered 3 × 3 grid of edges (cubes 3, 5, 6, 7; star tetrahedra 6, 8, 10, 12, 14) it shows the Nine Square circle and the sphere through it (data `nineSquare.cases`; the checker searches every size).
- New Golden tab: 16 aspects in five groups (edges carried on, lines through corners, faces in one plane, edge and sphere chains, the other nests). Picking one goes to its step, dims the shells and draws the cut (long gold, short red); the tour card shows its summary. The tetrahedron's face holds 15 corners and 45 golden cuts; its outer triangle is −Φ⁴ times the icosahedron's face. All checked in `tools/check-solids.py`.
- Star tetrahedra now run to edge 14.
- With reduced motion the model starts still. Without WebGL or JavaScript the page shows its still image and a short text (`#noGL`).

- First view: Unit and Nests open; Fill space, Layers and Sphere checker closed; a "Start here" line under the title. Numbers tab has a Terms block. On touch screens (`pointer:coarse`) the tour's step dots, Replay, hint buttons and title links are at least 44 px (the dots scroll in one row).

## Known problems
- The share card (`og-image.png`, `card.png`) still carries the "Golden Section" label from before the move; redraw it with a capture of the nest when convenient.
- The cube stacks run n = 1 to 7 in the data; n = 8 is not claimed.

## Next
- Golden tab, more to find: aspects inside the other nests and fills (only links to three of them now), and the golden ruler ticks in 3D (ledger S12).
Torus: settle the artifact in chat, then port it onto `js/viewer3d.js` here (see `CONTRIBUTING.md`, Adding a page).
