# Handoff · Forms

Updated 22 Dec 2026, after the audit of all pages ([forms#35](https://github.com/Sacred-Geometry/forms/pull/35)).

## What the site does now
- Hub plus Platonic Solids (`platonic-solids/`) on the shared viewer (`js/viewer3d.js`, `css/viewer3d.css`) and pure geometry (`js/polyhedra.js`): unit switch, sphere checker with the Nine Square ruler, nets and STL, Golden tab (26 rows), nests and fills, your own colors, contrast tones. Details in `AGENTS.md`. Torus is live on the hub (19 Dec 2026).
- Versions: viewer js `?v=7`, css `?v=8`; Platonic js `?v=21`, css `?v=12`, data `?v=8`; Torus js `?v=12`, math `?v=2`, css `?v=7`, data `?v=7`; hub js `?v=3`, pages `?v=4`.

## 22 Dec audit (hub, Platonic Solids, Torus)
- Math wording: the opening card names the two golden fits of steps 1 to 5 (icosahedron in octahedron, cube in dodecahedron; the other two are midpoints and a square's diagonal); stellation, midsphere and genus definitions; the knot reader now counts 1, 2 (Fibonacci) and 1, 3 (Lucas) as neighbors.
- Keyboard control of the model and arrow-key tour on both pages; tour buttons stay in view; labeled selects; six Torus tabs in two rows on a phone; `#constructor` and the like are no longer read as a nest.
- Hub: Torus in the description and the no-JavaScript cards (also shown when `data/pages.json` does not load; `tools/validate.mjs` checks them), Phi Checker in the series list.
- New smoke steps: "keyboard", "odd nest links". No outside reading this time (no change to the math data).

## 17 Dec session (audit)
- Checks all pass: `validate`, `check-nets`, `check-solids` (about 90 s), `check-torus`, `check-torus-draw`, `smoke` at 1280 and 375 px. SymPy is not preinstalled here: `pip install sympy numpy`.
- Outside audit, two free readings (NVIDIA nemotron-3.5-lightning, OpenRouter nemotron-3.5-super-vl:free, `--think=off`): about 60 notes, every one dismissed after a hand check except one wording slip (Nine Square `note`: "radius √10/2, or 2"), now fixed. Both read each solid's edge as 1 instead of the nest's units. Details under Outside audits in `AGENTS.md`.
- Earlier GPT audit (S9, 14 Dec, [forms#12](https://github.com/Sacred-Geometry/forms/pull/12)), dismissed there, so no need to raise again: smoke test in CI (owner's rule: slower, less steady), a data-fetch warning (no failure found), a Φ/φ key (the box exists), self-hosting three.js (pinned, not needed now). Its three open items are done (I33, I34, I35).
- Share card (`og-image.png`) kicker now says FORMS, not GOLDEN SECTION.
- No-WebGL fallback (`#noGL`) has a table of the nine steps, recomputed from the data by `tools/validate.mjs` (I33).
- `tools/check-live.mjs` and `.github/workflows/check-live.yml`: after each Pages deploy, the published files must match the commit (I35). A manual run in Actions and a local run against the live site passed on 17 Dec; it never started after a deploy, so since 30 Dec it starts on each push to `main` and waits for the deploy.

- 30 Dec (I14): when its data does not load, Torus opens its still page with the reason and Try again; Platonic Solids keeps working and says why in the title card, with Try again. Versions now: Platonic js `?v=23`, css `?v=13`; Torus js `?v=14`, css `?v=8`.

## Known problems
- Labels on the center line can overlap when it points at the camera; the ruler is drawn only on the grid nearest the center.
- Sphere checker lines (opacity 0.5) measure 1.4 to 2.5 : 1 against the background; fixing it changes the look (ledger D20, I32).
- The search lists more than the Golden tab shows (I27); the tetrahedron in the icosahedron is searched only in its option `inside` (I28: the others' apex is outside Q(√5)).
- Open question: owner's "cube 6 × 6 (√38)": the 6×6×6 grids sit at layers 0 to 3 (spheres √10, √11, √14, √19); √38 is only a chord length.

## Next
Owner: D20 (sphere checker contrast) and the √38 question. Then pick the grid to draw (outer face, other layers) if wanted.
