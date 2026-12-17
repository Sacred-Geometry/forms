# Handoff · Torus (Stage 2)

Updated 17 Dec 2026, after S4.

## State
Torus page built and merged (forms PR 21): `torus/index.html`, `js/torus.js`, `css/torus.css`, `data/torus.json`, `tools/check-torus.py` (SymPy, all claims hold when run by hand). Live at https://sacred-geometry.github.io/forms/torus/, not on the hub. It already sat in the final layout, so S4 had no draft to split or delete (there is no `drafts/` folder).

## S4 changed
- `tools/smoke.mjs` has a Torus branch (tour to its last step, golden tori and k, cuts, styles, views, tabs); `node tools/smoke.mjs torus` passes at 1280 and 375 px.
- `CONTRIBUTING.md`: the Torus hash and the `data/torus.json` format.
- Stage 2 kit added (`docs/stage2/`, a section in `AGENTS.md`).

## Known problems
- No `og-image.png` or `card.png`, so no hub entry yet (`tools/validate.mjs` requires the card): S6.
- `tools/check-torus.py` is not in `.github/workflows/validate.yml` yet: S5.
- The kit says PRs go into `stage2`, which does not exist (the 14 Dec owner note puts the work in `main` of this repo); S4's PR went into `main` as a draft.
- Owner's reference images not received.

## Next
S5 Exact checks: `tools/check-torus.py` in CI (Sonnet · high).
