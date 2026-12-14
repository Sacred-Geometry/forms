# Contributing to Forms

Static pages, no build step. Preview with `python3 -m http.server` in the repo root and open `http://localhost:8000/`. Before a pull request run:

```sh
node tools/validate.mjs        # files, links, canonical URLs, three.js pin
node tools/check-nets.mjs      # the Platonic Solids nets fold and their tabs are clear
python3 tools/check-solids.py  # every claim in data/platonic-solids.json, in SymPy (pip install sympy==1.14.0)
```

## Adding a page

1. Copy `platonic-solids/index.html` to `<page>/index.html` and change the lines for the title, description, canonical and Open Graph URLs, the `#noGL` text and the script and stylesheet names. Keep the shell's ids.
2. Write `js/<page>.js`: `createViewer()` and `bindShell()` from `js/viewer3d.js`, geometry from `js/polyhedra.js` (or a new pure module beside it), numbers from `data/<page>.json`. Put only the page's own rules in `css/<page>.css`.
3. Add the script to `DOC` in `tools/validate.mjs`, and a checker for the data's claims under `tools/` with a step in `.github/workflows/validate.yml`.
4. Add `favicon.svg`, `og-image.png` (2400 × 1260) and `card.png` (800 × 600), and an entry to `data/pages.json` with `"status": "draft"` until the release.

## `data/pages.json` (the hub)

`pages[]`: `id`, `path` (folder with a trailing slash), `title`, `summary`, `card` (image path), `status` (`live` shows on the hub, `draft` does not), `added`. `sisters[]`: `title`, `url` of the other Sacred Geometry sites.
## `data/platonic-solids.json` (the Platonic Solids page's claims)

Every number the Platonic Solids page states lives here as exact text (Φ, φ, √, ², ³, fractions), and `python3 tools/check-solids.py` reads it and checks each claim against the solids it builds from the `coordinates` (about 20 seconds, in CI). Add a claim here, not in the checker; add a new kind of claim by adding a block here and a section to the checker. `--data <file>` checks another copy; `--time` prints each check's time.

| block | meaning |
| --- | --- |
| `steps[]` | The golden nest, nine steps: `n`, `solid`, `edge` (or `spike`), optional `ways` (the tetrahedron's three), `meets` (prose). Edges are in the unit "the dodecahedron's edge at step 5 = 1". |
| `coordinates` | Corner generators of the cube, the dodecahedron's extra corners, the octahedron and the icosahedron: `base` (three exact numbers), `cyclic` (also the cyclic turns); all sign changes are always added. One tetrahedron is the cube's corners with x·y·z > 0, its mirror those with x·y·z < 0. |
| `counts` | `corners` and `edges` of each solid. |
| `spheres`, `sharedSpheres` | Radii for edge `a` (corners, edges, faces), and groups of spheres of equal radius (`times`: another sphere that many times larger). |
| `sphereFactors` | The same radii as exact factors of the edge `a`: per solid three vectors `[p, q, r, s, k]` for Φ^p · √2^q · √3^r · √5^s · κ^k, κ = √(Φ√5) = √(2 + Φ), k 0 or 1 (corners, edges, faces). The page computes every sphere from these; the checker matches each to its formula in `spheres`. |
| `cycle`, `shortcut`, `shortcutSpike` | The step-9 ratio (length, area, volume) and the spike length of the short way round. |
| `dihedral` | Per solid the exact `cos` and `deg` (3 places); `threeDodecahedraGap`, `cell120`. |
| `nineSquare` | The circle x² + y² = 10 of Nine Square on a 3 × 3 grid of edges, radius `circle` (√10/2 small edges), through `circlePoints` (8) corners. `cube` (the 3×3×3 cubes, `n`): the grids are the middle layer's two faces at `layer` = 1/2 from the center, so the sphere through both circles is `radius` √11/2 (`radiusSquared`), through the 24 corners of the faces' center squares. `star` (edge `f` = 6): the grid is the center octahedron's middle square through the center (`layer` 0), so the sphere is √10/2, through the 24 points at the thirds of that octahedron's edges. `points` and `on` are shown on the page; the checker counts them exactly. |
| `tetrahedronInIcosahedron`, `cubeStacks`, `starTetrahedra`, `dodecahedra`, `icosahedra` | The later claims: overshoot, squat tetrahedron, the n³ stacks (`cubeStacks`: `n`, then `total`, `shells` (cubes per shell, center first) and `nextShell`, one entry per n), the lattice counts (`T`, `O`, `shared`, `series`), the 13 / 132 / 60 / 72 dodecahedra, and the 21 / 30 overlapping pairs / 380 / 300 / 80 icosahedra (`pairOverlap`, `overlaps` by value and count, `openTwo`, `excessThree`). |
| `kepler` | Kepler's nest: `order` (the five solids by name, outside in), `ratios` (corner sphere : face sphere of each, outer : inner, 3 decimals, checked against `spheres`) and `planets` (`[name, mean distance in AU]`, Saturn inward, Earth = 1: published values). The page reads the table, the order and the planets from here; the fallback copies for a failed fetch (`FB` in the page) must match. |
| `duals.pairs[]` | `first`, `second`, `firstEdge`, `secondEdge`, optional `secondScale` (the second solid built by scaling the nest's), `midsphere`, `edgeRatio`, `edges`. Checked: both edge sets, shared midpoints on the middle sphere, right-angle crossings, corners along the first solid's face normals. |
| `fiveCubes`, `fiveTetrahedra` | The five cubes of edge Φ in the dodecahedron (`axis`, `turn` in degrees, counts) and their five tetrahedra (`edge`, `five`, `ten`, `tetrahedraPerCorner`). |
| `goldenRectangles` | `corners`: one generator per rectangle (a zero in the coordinate it is perpendicular to), `short`, `long`, `ratio`. |

The checker evaluates exact expressions to 30 digits and compares at 1e-25; lattice counts are integer enumeration; the dodecahedra and icosahedra parts are floating point to 1e-9 (about 20 seconds).
