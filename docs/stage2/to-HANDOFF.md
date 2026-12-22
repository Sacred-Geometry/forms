# Handoff · Torus (Stage 2)
Updated 19 Dec 2026, after the Reset button and the final audit before the hub card (owner notes, 19 Dec).

## State
Torus page on `main`: `torus/index.html`, `js/torus.js` (`?v=10`, css `?v=5`, data `?v=6`), `js/torus-math.js`, `css/torus.css`, `data/torus.json`. Live on the hub since 19 Dec 2026 (owner approved the share card and hub card). The branch `stage2` does not exist, so S8's PR targets `main` (D4).

## 19 Dec (owner notes): knot colors
- Knots tab → Knot colors: the shared color picker for each ring, the toward/away-from-the-hole colors and the crossing marks; kept in this browser (details in `AGENTS.md`). Smoke step "torus knot colors".

## 19 Dec (owner notes): Make it tab
- STL download, Copy STL text and Screenshot on a new Make it tab, as on Platonic Solids (details in `AGENTS.md`). Checked in the browser: every part of a ring, horn, spindle, knot on the surface, knot alone, golden winding, Hopf link, stacked horns and double torus is closed (each edge met twice, in opposite directions) with a positive volume; the ring torus at Φ comes to 31.89 r³ against 2π²Φ = 31.94.

## 19 Dec (owner notes): Reset and final audit
- **Reset** (`.resetTo`, `resetAll()` in `js/torus.js`): beside the title on the title card, and under Open title on the closed bar (`#titleBar` is a column on this page). Back to the opening golden torus, R : r = Φ: tour at the start, no cut, glass, no dual, default knot and flow, Free view, spin on (off with reduced motion), hash cleared, open tab redrawn. The torus color and spin direction are kept (they have their own controls). Smoke step "torus reset".
- **Fixed known problems:** phone width bars (under 700 px each bar shows only its letter at its left end, bars 0.65 apart; full text in the tag's title), a typed decimal comma (1,5) now reads as 1.5, and the `#golden-` hash clears when the slider leaves a golden torus.
- **Wording:** the Φ-torus card says "a rectangle Φ² times as wide as it is tall"; the intro names the Numbers tab instead of "the checker"; Start here names the Explore & numbers button.
- **Audit:** every golden claim, tilt, family value, Rolfsen name, Lucas and Fibonacci note and Winter number checked by hand again; `check-torus.py`, `check-torus-draw` (518), `validate`, `smoke torus` pass. No outside reading this time (the data's math is unchanged since S8's).

## S8
- **I7 fixed.** The 401 was Node's `fetch` ignoring `HTTPS_PROXY`, so the call skipped the proxy that adds the key (curl worked). `tools/audit.mjs` now sets `NODE_USE_ENV_PROXY=1` itself, sends no Authorization header, takes `--topic=` and `--think=off`.
- **Own audit, two bugs fixed in `js/torus.js` (`fromHash`):** an unknown dual id (`#dual-foo`) threw and left the page on its loader; a stray `%` (`#%`, `#100%`) made `decodeURIComponent` throw, same result. Also `go(6)` / `go(9)` now look up the knot and dual steps. A smoke step ("odd links") fails on the old code.
- Checked and fine: typed R : r (Φ, √5, 2Φ, bad text, range), slider keys, every tab, chips, custom p, q (1 to 34, bad input), golden knot, dual views, 10 steps, 375 px and dark screenshots, no console errors; every claim in the data by hand (family, tilts, widths, Lucas ratios, knot names, crossings, genus, links).
- **Outside readings** (data/torus.json + js/torus-math.js): nemotron-3.5-lightning (think off) and nemotron-3.5-super-vl:free gave notes; nemotron-3-ultra gave nothing in 5 min; glm-5.3 and lfm-3 refuse think-off; gemma 429. No note held up (each rests on the model's own algebra slip or on (p−1)(q−1) as the crossing number); reasons are in the ledger-sync block.
- Checks pass: `validate`, `check-torus-draw` (518), `check-torus.py`, `check-nets`, `smoke torus`.

## Known problems
- Platonic Solids: `#constructor`, `#toString`, `#__proto__` make it treat the name as a nest (see ledger-sync).
- Shared viewer: no keyboard orbit help.

## Next
S7 owner sign-off, then `"status": "live"` for `torus`; then Platonic Solids S8 (run the audits again with `--think=off`).
