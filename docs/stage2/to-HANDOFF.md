# Handoff · Torus (Stage 2)
Updated 17 Dec 2026, after S8 (outside audit calls and my own audit before the v.1 release).

## State
Torus page on `main`: `torus/index.html`, `js/torus.js` (`?v=7`), `js/torus-math.js`, `css/torus.css`, `data/torus.json`. Hub entry in `data/pages.json` is `"status": "draft"`; going live is one word there, after the owner signs off (S7). The branch `stage2` does not exist, so S8's PR targets `main` (D4).

## S8 (this session)
- **I7 fixed.** The 401 was Node's `fetch` ignoring `HTTPS_PROXY`, so the call skipped the proxy that adds the key (curl worked). `tools/audit.mjs` now sets `NODE_USE_ENV_PROXY=1` itself, sends no Authorization header, takes `--topic=` and `--think=off`.
- **Own audit, two bugs fixed in `js/torus.js` (`fromHash`):** an unknown dual id (`#dual-foo`) threw and left the page on its loader; a stray `%` (`#%`, `#100%`) made `decodeURIComponent` throw, same result. Also `go(6)` / `go(9)` now look up the knot and dual steps. A smoke step ("odd links") fails on the old code.
- Checked and fine: typed R : r (Φ, √5, 2Φ, bad text, range), slider keys, every tab, chips, custom p, q (1 to 34, bad input), golden knot, dual views, 10 steps, 375 px and dark screenshots, no console errors; every claim in the data by hand (family, tilts, widths, Lucas ratios, knot names, crossings, genus, links).
- **Outside readings** (data/torus.json + js/torus-math.js): nemotron-3.5-lightning (think off) and nemotron-3.5-super-vl:free gave notes; nemotron-3-ultra gave nothing in 5 min; glm-5.3 and lfm-3 refuse think-off; gemma 429. No note held up (each rests on the model's own algebra slip or on (p−1)(q−1) as the crossing number); reasons are in the ledger-sync block.
- Checks pass: `validate`, `check-torus-draw` (518), `check-torus.py`, `check-nets`, `smoke torus`.

## Known problems
- Phone, golden torus with the width bars: the W and H labels overlap and T sits behind the Explore button.
- Typed R : r takes a dot only (`1,5` is refused with the hint).
- The hash keeps its old value after the slider moves off a golden torus.
- Platonic Solids: `#constructor`, `#toString`, `#__proto__` make it treat the name as a nest (see ledger-sync).
- Shared viewer: no keyboard orbit help.

## Next
S7 owner sign-off, then `"status": "live"` for `torus`; then Platonic Solids S8 (run the audits again with `--think=off`).
