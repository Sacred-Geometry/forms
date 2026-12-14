# Handoff · Forms

Updated 14 Dec 2026, after S4 and the owner's review round (spin, labels, settings, spheres).

## State
- The repo holds the hub (`index.html`, `data/pages.json`) and Platonic Solids at `platonic-solids/`, split onto the shared viewer (`js/viewer3d.js`, `css/viewer3d.css`) and pure geometry (`js/polyhedra.js`). `golden-section/platonic/` redirects here.
- Unit switch: icosahedron (default), octahedron (and the small tetrahedra), tetrahedron, cube and dodecahedron edges, and the corner sphere radius.
- Sphere radii are exact (`sphereFactors` in the data, checked in SymPy), shown in the chosen unit beside the measured radius.
- Nets turn to fit a portrait page, else a landscape page of their own; small nets share a row. Default size: the step 5 dodecahedron's edge about 3 cm.
- `tools/check-solids.py` runs each section on its own (a wrong claim is a FAIL line); `tools/check-nets.mjs` and `tools/validate.mjs` run in CI too.
- Spin turns clockwise (seen from above) by default; a picker beside Spin in the dock (and in Look) switches it.
- Labels at the middle of a model (center space, center point, the icosahedra's overlap) are callouts above the model.
- A nest's options show in both panels, and each panel says where the other's settings are.
- The sphere checker only draws round a solid that is drawn (picking another goes to its step). On the 3×3×3 cubes and the edge-6 star tetrahedron it shows the Nine Square circle (√10/2, through the corners of a 3 × 3 grid of edges) and the sphere through it: √11/2 in the cubes, whose grids sit half an edge off center, √10/2 in the star (data `nineSquare`, checked in SymPy).
- With reduced motion the model starts still. Without WebGL or JavaScript the page shows its still image and a short text (`#noGL`).

## Known problems
- The share card (`og-image.png`, `card.png`) still carries the "Golden Section" label from before the move; redraw it with a capture of the nest when convenient.
- The cube stacks run n = 1 to 7 in the data; n = 8 is not claimed.

## Next
Torus: settle the artifact in chat, then port it onto `js/viewer3d.js` here (see `CONTRIBUTING.md`, Adding a page).
