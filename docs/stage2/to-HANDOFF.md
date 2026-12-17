# Handoff · Torus (Stage 2)

Updated 17 Dec 2026, after S6 (phase 2 done).

## State
Torus page on `main` (forms PR 21, PR 22): `torus/index.html`, `js/torus.js`, `css/torus.css`, `data/torus.json`. Live at https://sacred-geometry.github.io/forms/torus/, not on the hub (no release yet).

## S6 changed (draft PR 24, into `main`, not merged)
- `torus/og-image.png` (2400 × 1260) and `torus/card.png` (1600 × 1200), rendered from the page's golden torus (`#golden-phi`) with a caption. og:image, twitter:image and alt text added to `torus/index.html`.
- No-WebGL fallback shows the still image as well as the text (checked with jsDelivr blocked: image loads, no page errors).
- README row for Torus; kit (`AGENTS-3D.md`, `to-PLAN.md`) says PRs go into `main` (D4).
- Checks: `validate`, `check-torus-draw` (138), `check-torus.py` (all hold), `smoke torus` pass.

## Outside audits (phase 2 milestone)
- NVIDIA (nemotron-3.5-lightning-30b-a3b, data file only): 21 notes, all dismissed after checking the code. Most misread the family and tilt texts; the tilt and spindle claims are correct (sin θ = r/R; φ + 1 = Φ).
- OpenRouter free: no verdict (gemma 26b/31b rate-limited; nemotron-lightning, glm-5.3 and lfm ran out of tokens).

## Known problems
- Torus is not in `data/pages.json` or the hub: the release step (S7).
- Family sentence in `data/torus.json` lists R : r values after "outer width : hole width"; wording only, values are right.
- The "flow both" claim (Φ turns round the tube per turn round the axis) is a description, not checked by `check-torus.py`.
- Owner's reference images not received.

## Next
S7 Confirm Torus is ready for the release (owner, Platonic Solids S8).
