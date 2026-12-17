// torus-math.js · the Torus page's pure math, no DOM and no three.js (Node imports it: tools/check-torus-draw.mjs).
// Lengths are in units of the tube's radius, r = 1; R = k is the ring radius.
export const PHI = (1 + Math.sqrt(5)) / 2, phi = PHI - 1, TAU = Math.PI * 2, DEG = Math.PI / 180;

// exact text (Φ, φ, √, π, ², ³ …) to a float; the same grammar tools/check-torus.py reads in SymPy
export function exv(t) {
  const s = String(t).replace(/−/g, '-').replace(/\s/g, ''), POW = { '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6 }; let i = 0;
  const fail = () => { throw new Error('exact text: ' + t); };
  const expr = () => { let v = term(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], w = term(); v = o === '+' ? v + w : v - w; } return v; };
  const term = () => { let v = factor(); for (;;) { const c = s[i]; if (c === '*' || c === '×' || c === '·') { i++; v *= factor(); } else if (c === '/') { i++; v /= factor(); } else if (c && /[0-9Φφπ√(]/.test(c)) v *= factor(); else return v; } };
  const factor = () => { if (s[i] === '-') { i++; return -factor(); } let v = atom(); while (POW[s[i]]) v = Math.pow(v, POW[s[i++]]); return v; };
  const atom = () => {
    const c = s[i];
    if (c === '(') { i++; const v = expr(); if (s[i++] !== ')') fail(); return v; }
    if (c === 'Φ') { i++; return PHI; } if (c === 'φ') { i++; return phi; } if (c === 'π') { i++; return Math.PI; }
    if (c === '√') { i++; if (s[i] === '(') { i++; const v = expr(); if (s[i++] !== ')') fail(); return Math.sqrt(v); } if (/[Φφπ]/.test(s[i])) return Math.sqrt(atom()); const m = /^\d+/.exec(s.slice(i)) || fail(); i += m[0].length; return Math.sqrt(+m[0]); }
    const m = /^\d+(\.\d+)?/.exec(s.slice(i)) || fail(); i += m[0].length; return +m[0];
  };
  const v = expr(); if (i !== s.length) fail(); return v;
}

// widths and measures of the torus with R = k, r = 1 (Pappus for the area and volume of a ring or horn torus)
export function facts(k) {
  const f = { R: k, r: 1, W: 2 * (k + 1), T: 2, h: 2 };
  if (k >= 1) { f.H = 2 * (k - 1); f.A = 4 * Math.PI ** 2 * k; f.V = 2 * Math.PI ** 2 * k; }
  else f.lemon = 2 * Math.sqrt(1 - k * k);
  if (k > 1) { f.sin = 1 / k; f.tilt = Math.asin(1 / k) / DEG; }
  return f;
}

// the point at u round the axis and v round the tube, a + lift from the tube's center line
export const onTorus = (k, a, u, v, lift = 0) => { const rho = k + (a + lift) * Math.cos(v); return [rho * Math.cos(u), (a + lift) * Math.sin(v), rho * Math.sin(u)]; };

// Villarceau circles: radius R, centers r from the axis, in a plane through the center tilted by asin(r/R)
export function villCircle(k, th, rotY, side) {
  const e1 = [Math.cos(th), Math.sin(th), 0], c = [0, 0, side];
  return Array.from({ length: 144 }, (_, i) => { const t = i / 144 * TAU, p = [c[0] + k * (Math.cos(t) * e1[0]), c[1] + k * Math.cos(t) * e1[1], c[2] + k * Math.sin(t)];
    const cy = Math.cos(rotY), sy = Math.sin(rotY); return [p[0] * cy + p[2] * sy, p[1], -p[0] * sy + p[2] * cy]; });
}

// ---------- torus knots and links ----------
// The (p, q) torus line: p turns round the axis while q turns round the tube. With g = gcd(p, q) it has g closed parts (a knot if g = 1,
// else a link), each running t from 0 to 2π/g: u = p·t round the axis, v = ±q·t + 2π·part/p round the tube (shifting v by a multiple of 2π/p
// slides a part along itself, so parts 0 to g − 1 are the g different rings). rev turns the other way round the tube (the mirror image).
export const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
export const knotKey = (K) => (K.golden ? 'golden' : K.p + '-' + K.q + (K.rev ? 'm' : ''));
export function knotFromId(id) {
  if (id === 'golden') return { golden: true, p: 1, q: PHI, rev: false };
  const m = /^(\d{1,2})-(\d{1,2})(m?)$/.exec(String(id)); if (!m) return null;
  const p = +m[1], q = +m[2]; return p >= 1 && p <= KNOT_MAX && q >= 1 && q <= KNOT_MAX ? { p, q, rev: m[3] === 'm' } : null;
}
export const KNOT_MAX = 34;   // the largest p or q the page draws (the Fibonacci number F9)
export function knotPoint(k, p, q, part, rev, t, lift = 0.04) { return onTorus(k, 1, p * t, (rev ? -q : q) * t + TAU * part / p, lift); }
export const knotSteps = (p, q) => { const g = gcd(p, q); return Math.min(2800, Math.max(240, Math.round(80 * Math.max(p, q) / g))); };   // points per part
export function knotPath(k, p, q, part = 0, rev = false, n = knotSteps(p, q), lift = 0.04) {
  const g = gcd(p, q);
  return Array.from({ length: n }, (_, i) => knotPoint(k, p, q, part, rev, i / n * TAU / g, lift));
}

const FIB = [1, 2, 3, 5, 8, 13, 21, 34, 55], LUC = [1, 3, 4, 7, 11, 18, 29, 47];
const neighbors = (S, a, b) => { const i = S.indexOf(Math.min(a, b)); return i >= 0 && S[i + 1] === Math.max(a, b); };
// what is known about the (p, q) line, from the standard theorems on torus knots (Murasugi: crossing number; the genus formula) and the definition of the link
export function knotInfo(p, q) {
  const g = gcd(p, q), a = p / g, b = q / g, hi = Math.max(p, q), lo = Math.min(p, q);
  const info = { p, q, g, a, b, parts: g, unknot: g === 1 && lo === 1, ratio: hi / lo };
  info.diff = info.ratio - PHI;   // the larger ÷ the smaller turn count, against Φ
  info.drawn = Math.min(q * (p - 1), p * (q - 1));   // crossings of the braid drawing: (σ1…σ(p−1))^q on p strands, or the same with p and q swapped
  if (g === 1 && lo >= 2) { info.crossings = p * q - hi; info.genus = (p - 1) * (q - 1) / 2; }
  if (g > 1) info.linking = a * b;   // any two of the g parts link this many times
  info.seq = lo >= 2 && g === 1 ? (neighbors(FIB, p, q) ? 'Fibonacci' : neighbors(LUC, p, q) ? 'Lucas' : null) : null;
  return info;
}
