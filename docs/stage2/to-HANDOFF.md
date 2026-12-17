# Handoff · Torus (Stage 2)
Updated 17 Dec 2026, after S8 (outside audit: GPT).

## State
Torus page on `main`: `torus/index.html`, `js/torus.js`, `css/torus.css`, `data/torus.json`. Live at https://sacred-geometry.github.io/forms/torus/, not on the hub (no release yet). S6 (PR 24) is merged.

## S8 changed (draft PR 25, into `main`)
- Step 9 and its switch renamed "Rings rolling round the tube"; the text says the lines move over an unchanged surface (no eversion).
- Seed of life picture draws the ring of centers too: seven circles at R = r.
- Family sentence says its values are R : r; knot text says p, q have no common factor; Checker gives areas in r², volumes in r³.
- Slider `aria-valuetext` (value, golden, ring/horn/spindle); data-load failure: `role="alert"`, Try again button, console error.
- Checks: `validate`, `check-torus-draw` (138), `check-torus.py`, `smoke torus` pass. Double torus mesh checked outside the repo: one closed manifold, χ = −2.

## Outside audits
- GPT (pasted by the owner): math all verified; 2 corrections and 5 small notes fixed; the rest dismissed (see the S8 session log in the ledger).
- NVIDIA and OpenRouter: both returned HTTP 401 from curl this session (no key added by the proxy); no reading.

## Known problems
- Info card shows empty after opening a hash route (e.g. `#sources`) and picking a picture; same on `main`.
- Shared viewer: no WebGL context-loss handling and no keyboard orbit help.
- The "flow both" claim is a description, not checked by `check-torus.py`.

## Next
S7 Confirm Torus is ready for the release (owner, Platonic Solids S8).
