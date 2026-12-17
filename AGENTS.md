# AGENTS.md · forms

Canonical notes for any coding agent. Claude Code reads them through CLAUDE.md. Keep this file short; `/end-session` updates it only when something durable changes. The day-to-day state lives in `docs/HANDOFF.md`.

## Project

**Forms**: the Sacred Geometry pages that use a 3D viewer. By Giacomo Aureo.
Live: https://sacred-geometry.github.io/forms/ (GitHub Pages, `main`, root). First page: `platonic-solids/`.

The 2D pages live in [Golden Section](https://github.com/Sacred-Geometry/golden-section), [Golden Angle](https://github.com/Sacred-Geometry/golden-angle) and [Nine Square](https://github.com/Sacred-Geometry/nine-square). Platonic Solids started there (`golden-section/platonic/`, now a redirect to this repo). Planned next: Torus, Human Body, Cosmic Planes.

## Files

- `index.html` + `js/hub.js` + `data/pages.json`: the hub. A page shows on it only with `"status": "live"`.
- `css/viewer3d.css`, `js/viewer3d.js`: the shared viewer and shell, built once here (step S4) and reused by every page. Same element ids and class names as the labyrinth pages: `#view`, `#labels`, `#left` (`#title` or its closed bar `#titleBar`; `#tourBox` with `#tourMin` and `#tour`, or its closed bar `#tourBar`), `#sheet` (tabs `#tab-<k>` / panes `#pane-<k>`, `#sheetBtn`, `#sheetClose`), `#dock` (`#views`, `#spin`, `#dockMin`, `#dockShow`), `#titleMin`, `#titleShow`, `#toast`, `#loader`, `#noGL`.
  - `createViewer({ fov, camPos, spinSpeed })` returns `{ THREE, renderer, scene, camera, controls, labelR, world, reduced, CYL, BALL, strutMatrices, ballMatrices, invalidate, panels, applyOffset, distFor, fitTo, stopTween, setSpin, render, onFrame, onLabels, start }`. It renders on demand: call `invalidate()` after a change; `onFrame(fn)` hooks return true while they animate; `fitTo(R, instant, dir)` fits a radius in the part of the screen the panels leave clear.
  - The title card and the info (tour) card close on their own (15 Dec owner notes): `#titleMin` leaves `#titleBar` (Open title, plus any page button that must stay in reach, here Clear the highlight), `#tourMin` leaves `#tourBar` (`#tourShow` Open info, plus the page's own controls, here the sphere checker). `body` gets `title-off` and `tourBox-off`; `panels()` measures what is open.
  - `bindShell(V, { tabs, onTab, fitR })` wires the title, dock, sheet, tabs and Esc; returns `{ setSheet, setTab }`. Also `toast(msg)`, `loaded(flag)`, `hasWebGL()`, `showFallback(why)`.
  - Spin direction: `setSpinDir('cw' | 'ccw')`, clockwise seen from above by default (OrbitControls turns counterclockwise for a positive speed, so clockwise is a negative speed); `setSpinSpeed(v)`. Every `select.spinDir` on the page is kept in step (the dock's `#spinDir`, the page's own field); the choice is kept in `localStorage` `forms.spinDir`.
  - With reduced motion the model starts still (Spin turns it on). No WebGL: `#noGL` shows the page's still image and a short text; the page's `<noscript>` shows it too.
- `js/color-picker.js`: the shared color picker, ported from the [Yin Yang Generator](https://github.com/Sacred-Geometry/YinYangGenerator): `colorField({ label, value, onInput, onCommit })` (a swatch that opens the browser's picker, and a hex box) and `normHex()`. It knows nothing of the page. **Use it for any future feature where a color is a choice** (sphere colors, the background, the torus and body pages). Rules `.cpick`, `.color-in`, `.hex`, `.crow` in `css/viewer3d.css`. The labyrinth pages carry the same two functions inside their `index.html`; keep them in step.
- `js/polyhedra.js`: pure geometry, no DOM (Node imports it). Vectors, `solidOf`, `spikes`, `scaled`, `BASE`, `S0`, `EX`, and exact text: a length is a monomial vector `[p, q, r, s, k]` = Φ^p · √2^q · √3^r · √5^s · κ^k, κ = √(Φ√5) = √(2 + Φ), k ∈ {0, 1}. `monoV(e)` its value, `sym(e)` its text, `mono.add/sub`, `ident(x)` finds the vector of a float length. `SPHERE_FACTORS`: each solid's three spheres as vectors of its edge.
- A page is `<page>/index.html` (the shell; `EDIT` the title, description, canonical, Open Graph and the `#noGL` text), `<page>/favicon.svg`, `og-image.png` (2400 × 1260), `card.png` (1600 × 1200, shown at 800 × 600), `css/<page>.css` (only its own rules), `js/<page>.js`, `data/<page>.json`. Add the script to `DOC` in `tools/validate.mjs` (where its `fetch()` resolves).

## Platonic Solids (`platonic-solids/`)

- `js/platonic-solids.js`: the golden nest (`buildNest`, `stellCycle`), the other nests and fills (`buildPreset`, `NESTS`), the sphere checker (`sphereFacts`, `renderSpheres`), Numbers, Make it (nets `nets`, `netPairs`, `netTabs`, `netParts`, `fitNet`, `netList`, print sheet `buildNetSheet`, STL `stlBinary`), hash routes. `window.__ps` exposes the state and builders for tests.
- Hash: `#<route>&unit=&look=&out=&in=1&tet=&opt=` (format in CONTRIBUTING.md); `setHash(route)` writes the route plus the current settings, `fromHash()` reads them. `bindShell` moves focus into the sheet on open, back to `#sheetBtn` on close, arrow-key tabs, `#srStatus` live line.
- Unit switch (`UNITS`, `#unitSel`): icosahedron edge (default), octahedron edge (also the eight small tetrahedra), tetrahedron edge, cube edge, dodecahedron edge, corner sphere radius. Every length is an exact monomial of the dodecahedron's edge, so `eT(e)` writes it in the chosen unit and `eV(e)` gives its value.
- Spheres are exact: the radius is the solid's edge (`ident(s.edge)`) times its factor from `data/platonic-solids.json` (`sphereFactors`), written with `eT`; the drawing's measured radius is shown beside it as a check.
- Labels: a tag with `pin: true` is a callout. Its leader runs from its point up to just above the model's outline every frame (`--lead`, set in the `onLabels` hook), so it never covers the part being looked at; the page's `fitTo` leaves it room (`PIN_ROOM`). Use pins for any label at or near the middle of a model.
- Settings in both panels: a nest's or fill's option chips (and the tetrahedron at step 3) show in the tour card and in the sheet under the picked nest (`CARD_OPTS`, `syncNestOpts()`, `bindOpts()`); `#tourHint` (sheet closed) and `#sheetHint` (tour card closed) say where the rest is. A new option goes through `presetCard()` so both panels get it.
- Sphere controls share one state: `setSpheres(on)`, `spheresOn()`, `sphereMode()` (`three`, `nine` or nothing to switch) and `syncSpheres()` keep the dock's Spheres, the ticks under Explore and the closed info card's bar (`#barSph`; `#barFold` folds `#barOpts`: `#barTri` with Outside, Middle, Inside, and `#barLayers`, a tick per layer drawn) in step; off remembers the three for the next on. Which layers: `S.sphKeys`, null to follow the tour, else layer keys (`sphereLayers()`, `layerFacts()`; spikes have only the sphere through their tips). A shared sphere is drawn once; with several layers the dots take the layer's color.
- Sphere checker: lists the solids drawn now first; picking one that is not drawn goes to its step or switches its layer on (`pickSphereSolid`). Where a fill holds a centered 3 × 3 grid of edges it shows the Nine Square circle and sphere instead (`nineSquareFit` returns the size's case from data `nineSquare.cases`, `nineGeom(c)`, `renderNine`, violet `NINE_C`): cubes 3, 5, 6, 7 and star tetrahedra 6, 8, 10, 12, 14 (`none` lists the sizes without one). A grid square is one edge (circle √10/2) or two (x² + y² = 10 itself); the sphere's radius² = 10 · grid²/4 + layer².
- Golden tab (`#tab-golden`, `renderGolden`): data `golden` (groups and aspects: lines through corners, planes, edge and sphere chains, in the golden nest and, under "The other nests and fills", in the five cubes, ten tetrahedra, dodecahedra and icosahedra fills and the cycle further in). `selectGold(id, cut)` opens the aspect's nest or fill (its `nest`, `sub`, `inner`) or golden-nest step, dims the shells and draws it (`drawGold`: long piece gold, short piece in red dashes (owner's pick, S17; `GC.dashed`), a ring on the cut point); the tour card then shows its summary (`goldCard`). A point names a step, a layer key or an edge crossing `a×b` (`gCol`, `gNm`). Hash `#golden-<id>`. `exv(text)` reads exact text (Φ, φ, κ, √) to a float. Every aspect is checked in `tools/check-solids.py` (points on the solids or crossings, pieces, cuts, copies as the orbit under its symmetry).
- Your own colors (15 Dec owner notes): Layers → Customize colors (`#colorEdit`, `renderLayersList`, `buildLayerRows`, `pickRow`) and Look → Highlight colors (`#hiColors`, `renderHiColors`, keys in `HI`: cuts Φ, Φ², Φ³, 1, the ring; ruler steps 1, φ, φ²; Φ² and Φ³ follow Φ until they have their own). `CUST` holds only what was changed, in `localStorage` `forms.platonic.colors` (`layers['<nest>/<layer key>']`, `hi[key]`); not part of the hash. A layer's live color is `L.color`, its default `L.base`, what is drawn `L.drawn`; `paintLayer()` sets only colors. Contrast: every pick goes through `tone()`; once anything is picked, a dimmed pick is capped (`dimTone`, `MAX_DIM`) and a highlight is shaded or lightened until it stands `SEP` (OKLab) apart from the dimmed layers (`liftTone`, `hiTone`). The defaults are drawn as before. The paper nets take the golden nest's colors (`netColor`, darkened for paper). Text that names a color goes through `cw(key, word, other)` or shows a swatch (`cutKey`), so it stays true after a pick: do the same in new text.
- Clear the highlight: `clearHighlight()`, on every `.clearHi` button (title card, its closed bar) and in the Golden tab; `aria-disabled` while nothing is lit.
- Golden ruler (S12, `nineSquare.ruler`, switch `#sphRuler` under the Sphere checker, state `S.sphRuler`, chips `[data-rl]` for center lines, diagonals, inner grid lines): `rulerGeom(G, y)` (pure) and `drawRuler(G, c)` in `js/platonic-solids.js` draw the Nine Square ruler on each 3 × 3 grid of the fill shown: bars between the marks ±1, ±√5, ±3 colored by step (φ² teal, φ gold, 1 blue, the Nine Square palette through `tone`), dots at the marks (the √5 marks larger, gold), three labels on one center line, and `rulerReadout` text (steps, the three cuts, the sphere sentence, the other grids). A mark m sits m·g/2 edges from the grid center; on a diagonal the marks are √2 times as far out. Placement (S12): kept in Forms, not on a new 3D view in the nine-square repo: the grids, circle, sphere checker, exact data and SymPy checks are here, and a 3D view there would add three.js, a copy of the viewer and the model code.
- Search: `tools/find-golden.py <nest>[:<option>]|all` (lines with golden cuts, planes, Φ chains; each cut marked shown, nest or new) on `tools/nestmodels.py` (every nest's and fill's corners exactly in Q(√5), keyed like the page's layers; Kepler's nest in SymPy). The checker reruns it for the `searched` claim and to match each other-nest line.
- Nets: `fitNet()` turns each net to fit a portrait page (190 × 259 mm, safe on A4 and Letter), else a landscape page of its own (`page: wide` in the print CSS). The default size puts the step 5 dodecahedron's edge at about 3 cm.
- Checks: `tools/check-solids.py` (SymPy, about 45 s; every claim in the data; each `# ----` section runs on its own, so an error is a FAIL line, not a traceback), `tools/check-nets.mjs` (the page's net code, run in Node), `tools/validate.mjs`, and for the Torus page (Knots tab: any p, q up to 34, `#knot-<p>-<q>[m]`) `tools/check-torus.py` (SymPy, about 6 s: widths, area and volume by integration, Villarceau circles, tilt texts, knot ratios, crossing numbers, genus) and `tools/check-torus-draw.mjs` (`js/torus-math.js`, the Torus page's pure math, measured in Node: circles, knots, links). All five run in `.github/workflows/validate.yml`.
- Smoke test: `node tools/smoke.mjs [page-path ...]` (Playwright and Chromium, `CHROME=/usr/bin/google-chrome` if needed; about 20 s with swiftshader, no GPU). Serves the repo from disk with `page.route`, loads each live page at 1280 and 375 px and fails on any console error, page error or failed request; waits for the loader, steps the tour from Start to Show all, picks a second nest, lights every Golden row, picks and keeps colors, closes and opens the cards, switches the unit, opens Numbers and Make it. Not in CI (the browser install and the jsDelivr fetch make a run slower and less steady than the other checks); run it before a release and after changing the shared viewer. A new page needs the same ids (`#tour #start`, `#next`, `#nests`, `#unitSel`, `#tab-numbers`, `#tab-make`) or its own branch in the script.
- The page credits the printed model "Nested Platonic Solids" by wwebber (Thingiverse 693660, 2015) and links it; no STL of it in the repo. The page's own STL download is the model as shown.

## House style (owner's conventions)

- Author: **Giacomo Aureo**, in the footer only ("By Giacomo Aureo").
- Capital **Φ = 1.618…**, small **φ = 0.618…** (= 1/Φ). In code, `PHI` is Φ. The Φ and φ box opens by saying that phi is the 21st letter of the Greek alphabet.
- American spelling. System fonts only; no third-party font, script or tracking requests (three.js from jsDelivr is the one library).
- Links that leave the page open in a new tab (`target="_blank" rel="noopener"`).
- No absolute claims. Outside sources are reported as the source's claim. "Recomputed" or "checked to 1e-12" for floating point; "checked in SymPy" only for a script in this repo.
- Drawing direction: circles, arcs and spirals go clockwise.

## Ground rules

- No build step. Static files served from the root of `main`. three.js only from jsDelivr, pinned to `three@0.170.0`, through each page's import map (`tools/validate.mjs` checks the pin).
- Content and exact values live in `data/*.json`; the page computes decimals from them. Document every data format in `CONTRIBUTING.md`.
- Fast on a 375 px phone: instanced meshes, render only on change, pixel ratio at most 2.5. Every control works from the keyboard; dark mode reads well.
- Raise `?v=` on a shared file (`css/viewer3d.css`, `js/viewer3d.js`, `js/polyhedra.js`) in every page that loads it when it changes.
- A page in progress stays off `main` until its release step (it is built on a branch and its PR stays open as a draft).
- No study-model STLs or other print files in this repo.

## Session loop

The owner plans work in a private ledger (the Stage 2 ledger, one project key per page: `ps` Platonic Solids, `to` Torus, `hb` Human Body, `cp` Cosmic Planes). Its link is at the top of every brief. One step is one session and one pull request into `main`.

- **Start:** the owner pastes `Ledger: <link>`, `/start-session S<n>` and a brief (`.claude/commands/start-session.md`).
- **End:** `/end-session` rewrites `docs/HANDOFF.md` and prints a `ledger-sync` JSON block with the page's project key.
- **Private steps:** the brief only points to the ledger. Read the item there with the claude-artifacts tools (`db_get` on `<key>-items/S<n>`). If you can't reach it, stop and ask. Nothing from a private step, and nothing personal, goes into this repo, a commit message, a branch name or a PR.
- Step list: `docs/BUILD-PLAN.md` (public steps only). Current state: `docs/HANDOFF.md`.

## Outside audits

Outside audits and readings from NVIDIA and the OpenRouter free tier are set up for this environment (`tools/audit.mjs`, usage in its header). The old 401 (I7) was Node's `fetch` ignoring `HTTPS_PROXY`, so the call skipped the proxy that adds the key; the script now turns on `NODE_USE_ENV_PROXY=1` itself, so a plain `node tools/audit.mjs …` works (curl works too). Send only a data file and its pure-math module, never private content, with `--topic="a public math page about …"`. The free model list changes (check `GET /models`). A reasoning model can spend the whole `--max` thinking and give no verdict: pass `--think=off` (works on `nvidia/nemotron-3.5-lightning-30b-a3b` and `nvidia/nemotron-3.5-super-vl:free`; some OpenRouter ones, such as `z-ai/glm-5.3:free`, refuse it, and `nemotron-3-ultra` gave nothing in 5 min). Free models are often rate-limited (429) and often wrong: they slip on golden-ratio algebra, so check every note by hand or in SymPy before acting. Run them at milestones and before a release, not every session. Check each note against the code, fix what holds up, report real problems as new issues in `ledger-sync`, and list dismissed notes with a one-line reason.

## Model and effort

The owner sets these before pasting the brief. Opus 5.5 · high: a new 3D page's geometry or the shared viewer. Sonnet 5.5 · medium: most features and ports. Haiku 5.5 · low: docs and small text changes.

## Uploads

Changes to two or more files from chat arrive as a zip. `.github/workflows/unpack-zip.yml` unpacks any `*.zip` pushed to the root of `main` into the repo, then deletes it.

## Stage 2 · 3D pages

The 3D pages (Platonic Solids, Torus, Human Body, Cosmic Planes) are planned in a second private ledger. For any Stage 2 step, read `docs/stage2/AGENTS-3D.md` first; where it differs for a 3D page, it wins.
