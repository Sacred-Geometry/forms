# Contributing to Forms

Static pages, no build step. Preview with `python3 -m http.server` in the repo root and open `http://localhost:8000/`. Before a pull request run:

```sh
node tools/validate.mjs        # files, links, canonical URLs, three.js pin
node tools/check-nets.mjs      # the Platonic Solids nets fold and their tabs are clear
python3 tools/check-solids.py  # every claim in data/platonic-solids.json, in SymPy (pip install sympy==1.14.0)
node tools/check-archimedean.mjs       # the 13 Archimedean solids as the page builds them, against the data
python3 tools/check-archimedean.py     # every value in data/archimedean-solids.json, exactly (SymPy, about 10 s)
```

After a deploy, `node tools/check-live.mjs` compares the published files with the checkout (it fails until the change is live; CI runs it after "pages build and deployment").

To look for more golden aspects: `python3 tools/find-golden.py duals:dodeca five-cubes …` (or `all`) prints, for a nest or fill, every line through three or more corners or edge crossings with a golden cut (grouped into copies under the model's turns, each cut marked shown, in the golden nest, or new), the planes holding corners of several layers, and the edges and sphere radii that grow by Φ. `tools/nestmodels.py` builds every nest's and fill's corners exactly in Q(√5), with the page's layer keys; `check-solids.py` uses it too.

## Adding a page

1. Copy `platonic-solids/index.html` to `<page>/index.html` and change the lines for the title, description, canonical and Open Graph URLs, the `#noGL` text and the script and stylesheet names. Keep the shell's ids.
2. Write `js/<page>.js`: `createViewer()` and `bindShell()` from `js/viewer3d.js`, geometry from `js/polyhedra.js` (or a new pure module beside it), numbers from `data/<page>.json`. Put only the page's own rules in `css/<page>.css`.
3. Add the script to `DOC` in `tools/validate.mjs`, and a checker for the data's claims under `tools/` with a step in `.github/workflows/validate.yml`.
4. Add `favicon.svg`, `og-image.png` (2400 × 1260) and `card.png` (1600 × 1200, shown at 800 × 600), and an entry to `data/pages.json` with `"status": "draft"` until the release.

## Links to a view of the Torus page (the hash)

`#step-<n>` (tour step, 1 to 10), `#golden-<id>` (a golden torus: `phi`, … as in `golden[].id`), `#knot-<p>-<q>` (any torus knot or link, p and q from 1 to `knotMax`; add `m` for its mirror image, e.g. `#knot-5-7m`; `#knot-golden` is the never-closing golden winding), `#knot-<id>` (a listed knot, `knots[].id`), `#dual-<id>` (a dual-torus view, `duals[].id`), and `#explore`, `#golden`, `#knots`, `#numbers`, `#sources` (open that tab). No other settings are in the link. An id the page does not know, a number out of range or a stray `%` opens the tour's opening card (it once left the page on its loader).

## Links to a view of the Platonic Solids page (the hash)

`#<route>&<setting>&<setting>…`. The route is one of the old forms and still works alone: a nest or fill key (`#kepler`, `#fill-cubes`), `#step-<n>`, `#step-in-<n>`, `#make`, `#golden`, `#golden-<aspect id>`. Settings (each `key=value`, all optional, written only when they differ from the default; a missing or invalid one is ignored, so old links open as before):

| Setting | Values | Meaning |
|---|---|---|
| `unit` | a `UNITS` key: `icosa` (default), `octa`, `tetra`, `cube`, `dode`, `sphere` | the length that is 1 |
| `look` | `struts` (default), `glass`, `solid` | the style |
| `out` | `0` (default), `1`, `2` | cycles further out (golden nest) |
| `in` | `1` | start one cycle further in (golden nest) |
| `tet` | `one` (default), `star`, `eight` | the tetrahedron at step 3 (golden nest) |
| `opt` | the option chip of the nest or fill in the route, e.g. `fill-cubes&opt=5` | the picked fill or option; ignored unless that chip exists |
| `pull` | `1` on `fill-tetra` with an edge that has a vector equilibrium at the center (4, 8, 12) | the eight points pulled back from the octahedron and the cuboctahedron inside it |
| `cstruts` | `1` on `fill-tetra` with an edge that has a vector equilibrium at the center (4, 8, 12) | the twelve struts from the center to the cuboctahedron's corners (layer `ctrStruts`) |
| `calone` | `1` on the same | only the cuboctahedron (with its struts if `cstruts`) and its explanation; the other layers are held back and their switches disabled |

Example: `#step-5&unit=octa&look=glass&out=1`. `setHash(route)` writes the hash (route plus the current settings); `fromHash()` reads it. Settings written by the page change as the controls change. Picked colors are not in the link: they stay in the visitor's browser (`localStorage` `forms.platonic.colors`).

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
| `nineSquare` | The circle x² + y² = 10 of Nine Square on a centered 3 × 3 grid of edges, through `circlePoints` (8) corners. `cases[]`, one per model size: `model` (`cubes` or `star`), `n` (cubes per side) or `f` (star edge), `grid` (side of one grid square in edges: 1, so the circle is `circle` = √10/2, or 2, the circle x² + y² = 10 itself), `layer` (the grid plane's distance from the center, 0 through it), `radius` and `radiusSquared` of the sphere through the circles (radius² = 10 · grid²/4 + layer²), `points` and `on` (the corners or edge points it passes through, shown on the page). `none`: `{cubes: [n…], star: [f…]}`, the sizes with no such grid. The checker searches every size for the grid nearest the center and compares with both lists. Each case also has `grids[]` (every 3 × 3 grid of edges on the axis in that model: `grid`, `layer`, `radiusSquared` = 10·grid²/4 + layer², the shown grid first). `ruler` (S12): the golden ruler of Nine Square on each grid. `marks` (`1`, `√5`, `3`: the right-hand half; the left is its mirror image), `steps[]` (`step` one/phi/phi2, `from`, `to`, `squares` = half the difference of the marks), `colors` (light, dark hex per step, the Nine Square page's palette), `lines[]` (center lines, diagonals scale √2, inner grid lines), `cuts[]` (`from`, `at`, `to`, `long`, `short` in grid squares, `work`; long ÷ short = Φ on every line), `sphere` (the sentence about the sphere carrying no golden cut). A mark m on a grid of g edges a square is m·g/2 edges from the grid's center. Checked in `tools/check-solids.py` (positions rebuilt from the lattice, the marks on the sphere, the sphere's corners, the `grids` lists) and recomputed in `tools/validate.mjs`. |
| `golden` | The Golden tab. `note`; `groups[]` (`id`, `title`, `intro`, optional `nest`: a group of another nest or fill, listed under "The other nests and fills"), the tab's sections in order; `searched` (prose: where the search found nothing beyond the golden nest, checked by rerunning it); `aspects[]`, each `id` (the hash `#golden-<id>`), `group`, `kind`, `title`, `where` (prose), and for `line` and `plane`: `step` (the golden-nest step it is drawn at), `symmetry` (`T`, `Th`, `I` or `Ih`: the turns that copy it), `count` (copies, checked as the orbit size), `countText`, `work`, `note`. A point is `[step, [x, y, z]]`: the golden-nest step of the solid it is a corner of, and exact text in dodecahedron edges (step 7 is Φ³ × step 1's icosahedron, step 9 Φ³ × step 5's dodecahedron). In another nest or fill (`nest`, a `NESTS` key, and `sub`, its option; no `step`), or for the golden nest's cycles (`inner: true` switches on the cycle further in), a point is `[layer, [x, y, z]]` with the page's layer key (`dod1`, `c0`…`c4`, `m0`…`m4`, `dc`, `ic`, `ring`, `dod0`…), or `["a×b", [x, y, z]]` where an edge of layer a crosses an edge of layer b; optional `names` (layer key → the word the text uses) and, on a plane, `ruleLayers` (the layer each rule is an edge of, for its color). `kind: "line"`: `points` in order along the line, `pieces` (exact lengths between neighbors), `cuts[]` (`{from, at, to, ratio}`, indexes into `points`, long = from→at, short = at→to). `kind: "figure"` (the four rows of `tet-icosa`, option `inside`, and one each in `golden-rectangles`, `duals` and `five-cubes`): a drawing in a nest between any points, `lines[]` (`[from, to, "long", "short" or "extra", label]`, `extra` a construction line), optional `edge` (`[from, to, label]`: the inner solid's edge, named once), `ring` (`[center, a point on it]`, a circle square to the line from the model's center) `fill` (polygons to tint) and `solid` (the layer that stays bright, with the sphere through its corners); `ratio`, and `unit`: what every label takes as 1, `short` (the short line) or `icosahedron` (its edge), so no label stands for two lengths (checked); `{short}` and `{extra}` in `where` and `work` name a line by its color (a swatch and the color's name, or the swatch alone once the visitor has picked another). `kind: "plane"`: `points`, `view` (a direction or `"pent"`), `outlines` (point indexes, closed), `sides` (one per outline), `similar` (`[a, b, factor]`: outline b = factor × outline a, a minus sign for a half turn), `rules` (the point indexes on each line of the figure), `cuts[]` as above, `allCuts` and `allRatios` (every golden cut on the rules, counted by the checker). `kind: "edges"`: `edges[]` (`[step, edge]`), a chain growing by Φ. `kind: "spheres"`: `spheres[]` (`[step, which, radius]`, which 0 corner, 1 middle, 2 face sphere, radius exact). |
| `tetrahedronInIcosahedron`, `cubeStacks`, `starTetrahedra`, `dodecahedra`, `icosahedra` | The later claims: overshoot, squat tetrahedron, the n³ stacks (`cubeStacks`: `n`, then `total`, `shells` (cubes per shell, center first) and `nextShell`, one entry per n), the lattice counts (`T`, `O`, `shared`, `series`), the 13 / 132 / 60 / 72 dodecahedra, and the 21 / 30 overlapping pairs / 380 / 300 / 80 icosahedra (`pairOverlap`, `overlaps` by value and count, `openTwo`, `excessThree`). |
| `kepler` | Kepler's nest: `order` (the five solids by name, outside in), `ratios` (corner sphere : face sphere of each, outer : inner, 3 decimals, checked against `spheres`) and `planets` (`[name, mean distance in AU]`, Saturn inward, Earth = 1: published values). The page reads the table, the order and the planets from here; the fallback copies for a failed fetch (`FB` in the page) must match. |
| `duals.pairs[]` | `first`, `second`, `firstEdge`, `secondEdge`, optional `secondScale` (the second solid built by scaling the nest's), `midsphere`, `edgeRatio`, `edges`. Checked: both edge sets, shared midpoints on the middle sphere, right-angle crossings, corners along the first solid's face normals. |
| `fiveCubes`, `fiveTetrahedra` | The five cubes of edge Φ in the dodecahedron (`axis`, `turn` in degrees, counts) and their five tetrahedra (`edge`, `five`, `ten`, `tetrahedraPerCorner`). |
| `goldenRectangles` | `corners`: one generator per rectangle (a zero in the coordinate it is perpendicular to), `short`, `long`, `ratio`. |

The checker evaluates exact expressions to 30 digits and compares at 1e-25; lattice counts are integer enumeration; the dodecahedra and icosahedra parts are floating point to 1e-9 (about 20 seconds).

## `data/torus.json` (the Torus page's text and exact values)

Everything the Torus page says or computes from lives here; the page reads exact text (Φ, φ, √, π, ², ³: `exv` in `js/torus-math.js`, the page's pure math, no DOM, which Node imports) and draws in floating point. Lengths are in units of the tube's radius, r = 1; R is the ring radius, `k` = R : r.

| block | meaning |
| --- | --- |
| `version`, `unit`, `note` | Format version, the unit, and how the exact text is read (W outer width 2(R + r), T tube width 2r, H hole width 2(R − r), h height 2r). |
| `range` | `min`, `max` of the k slider and its `start` (exact text). |
| `marks[]` | `k` (exact text) and `label`: the proportions the slider snaps to and marks. |
| `golden[]` | One golden torus: `id` (the hash `#golden-<id>`), `name`, `k`, `line` (one-line claim), `text`, `values` (exact W, T, H, h, surface A, volume V, and `sin` of the Villarceau tilt), `ratios[]` (`a`, `b`, `is`: the ratio of two of the widths, exact), `tilt` (prose). |
| `knots[]`, `knotText` | The listed torus knots: `id` (`<p>-<q>`, or `golden`), `p` (turns round the axis), `q` (turns round the tube), `name`, `group` (a key of `knotGroups`), optional `known` (the standard name, e.g. trefoil 3₁, as Rolfsen's table lists it) and `note` (prose, e.g. the Winter pair, said as one reading); the explanation. The `golden` knot has no p, q (ratio Φ, never closes). |
| `knotGroups[]`, `knotMax`, `knotLead` | The groups on the Knots tab (`id`, `title`, `text`; fib, lucas, balanced, winter, links); the largest p or q the page accepts (34 = F₉); the sentence that opens the tab. |
| `limitless` | `tori`, `knots`: the "some, not all" boxes (Golden tab, Knots tab). |
| `winter` | `name`, `text[]`, `sources[]`: the Knots tab's note on Dan Winter's "five spins inside, seven spins outside", written as his claim and not ours; 7π/(5e) is recomputed on the page. |
| `flows[]` | `id`, `name`, `axis` and `tube` (relative speeds, exact text or numbers) of the points that flow over the surface. |
| `duals[]` | Dual tori: `id`, `name`, `text`. |
| `steps[]` | The tour: `title`, `text`, and `set`: the state it applies (`k`, `cut`, `show[]` of surface, grid, gen, axis, marks, knot…, `sweep`, `morph[]`, `golden`, `vill`, `knot`, `flow`, `dual`). |
| `intro` | The opening card: `title`, `val`, `text[]`. |
| `sources[]`, `sourceNote`, `pictures[]` | Outside sources (`title`, `by`, `url`), what the page says of them, and the views that follow a source's picture (`id`, `name`, `text`, `dual`). Reported as the source's claim. |

`python3 tools/check-torus.py` (SymPy, about 3 s) checks the claims in exact arithmetic: each golden torus's widths and ratios (outer : tube : hole = Φ³ : Φ : 1 at R : r = Φ), area 4π²Rr and volume 2π²Rr² by integration, the Villarceau circles (radius R, centers r from the torus's center, tilt asin(r/R), every point on the torus), the tilt and family texts, each Fibonacci knot's turn ratio against Φ (q/p − Φ = ψⁿ/Fₙ), the Lucas neighbors, the crossing number and genus of every torus knot against the braid and Alexander-polynomial formulas, the Rolfsen names, link counts, the group lists, the Winter note (7π/(5e) differs from Φ by about 1.6 × 10⁻⁵) and the flow ratios. `node tools/check-torus-draw.mjs` imports `js/torus-math.js` and measures what the page draws: the Villarceau circles, and every listed knot and link (plain and mirrored: points on the torus, q crossings of the outer rim, p of a cross-section, distinct rings, q(p − 1) crossings in the top view). Both run in `.github/workflows/validate.yml`. `node tools/smoke.mjs torus` loads the page at 1280 and 375 px, steps the tour, sets golden tori, cuts, styles, views and opens the tabs.

## `data/archimedean-solids.json` (the Archimedean Solids page's exact values)

Every length, area and volume is for edge 1. The text uses Φ, φ, √n, √(…), ², ³, fractions and the names in `constants`, with products written side by side (`(3 + 2√5)√3/6`); `exact` in `js/archimedean-math.js` reads it. Decimals are computed, not stored, apart from the two cubic roots.

| block | meaning |
| --- | --- |
| `constants` | `t` (the tribonacci number, t³ = t² + t + 1, for the snub cube) and `ξ` (ξ³ = 2ξ + Φ, for the snub dodecahedron): `value` in decimals and the `cubic` it solves. `α` and `β` are formulas (`is`) used in the snub dodecahedron's corners. |
| `families[]` | `id` (`tetra`, `cube`, `dodeca`), `name`, `solids` in the picker's order. `start` is the solid the page opens on and resets to. |
| `solids[]` | `id`, `name`, `config` (the faces round a corner, `3.6.6`), `family`, `from` (Platonic solid and move: `cut`, `expand`, `cut both`, `expand and twist`), `corners`, `edges`, `faces[]` (`n` sides, `count`, `distance` from the center), `area`, `volume`, `cornerRadius`, `edgeRadius`, `angles[]` (`between` the numbers of sides of two faces that share an edge, `count` of such edges, `cos` of the angle inside the solid) `chiral` for the two snubs, and `also`, another name in use, where there is one. |
| `coordinates` | `seeds` (corners as exact text), the `rule` that repeats them, and the `edge` at that scale. Rules: `all` (every order and sign), `all-even` (every order, an even number of minus signs), `cyclic` (the three cyclic orders, every sign), `cyclic-even` (cyclic orders, an even number of plus signs), `rotation` (the cube's 24 turns). The axes are those of `js/polyhedra.js`, so a solid lines up with the one it is cut from. |
| `platonic[]` | The five starting solids in the same form, shorter, each with its `dual`, where its sliders end. The icosahedron also has `from`: it is what the tetrahedron's twist reaches. |
| `routes[]` | The sliders' moves: `id` (`cut`, `expand`, `both`, `turn`, `trim`, `twist`; their lines through the triangle are `ROUTES` in `js/archimedean-math.js`), `name`, `going` (over the card's title) and `between` (the title between stops), where `{from}`, `{mid}` and `{expand}` stand for the solid at that point, and `text`. |
| `trims[]` | Cutting the corners off the midpoint solid `of` plainly leaves rectangles with sides 1 : `sides`; made square, it is `to`. |
| `twistCut` | Twisting the tetrahedron's cuboctahedron shut: each corner runs along an edge of the octahedron and is at the share `at` of it for the icosahedron. `text` is shown on the page. |
| `holds[]` | What can hold still while a slider moves: `id` (`start`, `edge`, `mid`, `corner`), `name`, `text`. |
| `cuts[]` | Cutting `from` at depth `t` (the share of each edge cut from each end) leaves `to`; `volumeLeft` and `areaLeft` as shares of the start. |
| `moves` | The card's sentence for each move in `from`: `{a}` is the Platonic solid with its article, `{t}` the depth from `cuts`. |
| `about[]`, `everyday[]`, `history[]` | The paragraphs under What makes a solid Archimedean, Where they turn up (the part before the colon is bold) and History, which reports what the sources say. |
| `polygons` | The diagonals of a regular polygon with side 1, by number of sides, shortest first. |
| `duals` | For each solid the `name` of its dual and what its `faces` are. The page builds the dual itself, on the sphere that touches the edges. |
| `nearMiss` | The elongated square gyrobicupola: the solid it is made `of`, its `name` and `text`. |
| `golden` | `intro`, `groups[]` (`id`, `name`, optional `text`) and `aspects[]`, the rows of the Golden tab: `id`, `group`, `title`, `ratio` (`Φ`, or lengths with ` : ` between them, shortest first), `text`, `work`, and where it shows: `solid`, or `slide` (`from`, `move`, `stop`, a key of the route). What is drawn: `box` (half its sides, `half` if only every other corner is the solid's), `rect` (four points), `lines` (`[from, to, "long", "short" or "mid"]`, with a label of its own as a fourth part: the length in units of the short line). With `unit` (exact text, the length called 1) every label is a length in that unit instead: give each line its own label, and a `rect` its `tags` (long side, short side); `"extra"` is a construction line (purple). No label may stand for two different lengths in one drawing (checked), `face` (the diagonals of a face with that many sides), or `compare` with `sph` (a sphere of this solid, against the same sphere of another solid at equal edge, or against its sphere `vs` when the two differ). Settings it switches on: `hand`, `dual`, `sph`. A text names a line by its color with `{long}`, `{short}`, `{mid}` or `{extra}` before the noun ("the {mid} line"): a swatch and the color's name, or the swatch alone once the visitor has picked another color. Points are in the scale of the solid's `coordinates` (for a slide, the Platonic solid's). |
| `space` | `intro` and `fills[]`: `id`, `name`, `text`, `period` (exact, in edges, along three square directions), `start` (periods shown first) and `cells[]`: `solid` (a solid's id, `octagonal-prism`, or `cube-diagonal` for a cube turned 45° about its `axis`), `axis` (0, 1, 2), `turned` (seen through its center) and `at[]`, the centers in one period as parts of it. |
| `tour[]` | `title`, `text` and `go`: the link after `#` that the step opens. |
| `netEdge` | Each solid's default edge in centimeters for its paper net. |
| `sources[]` | `title`, `url`, `for` (what was taken from it). |

`tools/check-archimedean.py` builds each solid in its number field and compares without rounding (also the 720° the corner gaps add up to, and the four faces that lie in the planes of a regular tetrahedron); `tools/check-archimedean.mjs` measures the solids the page draws, both hands of the snubs included, to 1e-12. It also checks the duals, the near miss, every filling (inner faces shared by two cells, volumes of one period), every paper net at its default size (each face once, nothing overlapping, a tab and a mark on every cut edge, each piece within a page, and folding it lands on the solid), the cut-off corners and the STL solids. `node tools/find-golden-archimedean.mjs` searches the 13 for golden ratios; a new row goes into `golden` and is then checked in SymPy.

Links to the page: `#<solid id>&unit=edge|corner|mid&look=glass|solid|struts&center=0`. A setting at its default is left out, and picked colors are not in the link. `#explore` and `#numbers` open a tab. A slide is `#<move>-<platonic id>&at=0.35&hold=edge|mid|corner&ghost=0&corners=1`, with a move from `routes`; `hand=right` shows the right-handed snub, and `map=0.2,0.3` in place of `at` is a place on the map off the sliders (its first two shares), and `stop=<key>` a named stop of its route. A solid also takes `sph=corner.mid.in3`, `labels=1`, `dual=with|alone`, `tet=1` (the tetrahedron round it), `pair=side|over`, `cap=20` (the near miss, on the rhombicuboctahedron) and `cmp=<id>&by=corner|volume`. `#golden-<row>`, `#fill-<filling>&size=2&gap=0.3` and `#tour-<n>` open those; `#golden`, `#space` and `#make` open the tabs. On `cut`, `at` runs from 0 (the Platonic solid) through 0.5 (the midpoint solid) to 1 (the dual).
