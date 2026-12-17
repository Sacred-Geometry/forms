# Handoff · Torus (Stage 2)

Updated 17 Dec 2026, after S5.

## State
Torus page built and on `main` (forms PR 21, PR 22): `torus/index.html`, `js/torus.js`, `css/torus.css`, `data/torus.json`. Live at https://sacred-geometry.github.io/forms/torus/, not on the hub (no `og-image.png` or `card.png` yet).

## S5 changed (draft PR 23, into `main`, CI green, not merged)
- `.github/workflows/validate.yml` runs `tools/check-torus.py` and the new `tools/check-torus-draw.mjs` (resolves I3).
- `check-torus.py` (SymPy, about 3 s, 112 checks): the Φ³ : Φ : 1 chain; area and volume by integration; Villarceau circles as the page draws them (every point on the torus, radius R, centers r out, tilt asin(r/R), plane touches twice); the tilt and family texts; each knot's q/p − Φ = ψⁿ/Fₙ and the 1/p² bound.
- `check-torus-draw.mjs`: reads `villCircle` out of `js/torus.js` and measures the drawn circles (worst error about 2e-15, 138 checks). Both fail when an error is seeded.
- `AGENTS.md`, `CONTRIBUTING.md` and `to-PLAN.md` (S5 ticked) updated. `check-solids`, `check-nets`, `validate` and `smoke torus` pass.

## Known problems
- No `og-image.png` or `card.png`, so no hub entry (`tools/validate.mjs` requires the card): S6.
- The kit says PRs go into `stage2`, which does not exist; the brief's D3 default says drafts into `main`. S5's PR 23 is a draft into `main` and waits for the owner to merge.
- Owner's reference images not received.

## Next
S6 README section, share card and no-WebGL fallback for Torus (Haiku · low).
