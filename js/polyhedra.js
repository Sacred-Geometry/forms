// polyhedra.js · pure geometry and exact text for the Forms pages (no DOM, no three.js; tools/check-nets.mjs imports it in Node).
// Lengths are exact monomials Φ^p · √2^q · √3^r · √5^s · κ^k with κ = √(Φ√5) = √(2 + Φ), written as a vector [p, q, r, s, k]
// (missing entries are 0; k is 0 or 1, since κ² = Φ√5, so each length has one vector). The page recomputes each one in floating point; tools/check-solids.py checks the claims behind them in SymPy.

export const PHI = (1 + Math.sqrt(5)) / 2, phi = PHI - 1, S2 = Math.SQRT2, S3 = Math.sqrt(3), S5 = Math.sqrt(5), DEG = Math.PI / 180;
export const KAPPA = Math.sqrt(PHI * S5);   // √(Φ√5) = √(2 + Φ): the icosahedron's corner sphere is κ/2 of its edge
export const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = (n) => String(n).split('').map((c) => SUP[c]).join('');
export const pw = (k) => k === 0 ? '1' : k === 1 ? 'Φ' : k === -1 ? 'φ' : (k > 0 ? 'Φ' : 'φ') + sup(Math.abs(k));
export const fx = (v, d = 3) => (Math.abs(v) >= 100 ? v.toFixed(1) : v.toFixed(d));

// ---------- vectors ----------
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]), dist = (a, b) => len(sub(a, b)), unit = (a) => mul(a, 1 / len(a));
export const uniq = (P) => P.reduce((o, p) => (o.some((q) => dist(p, q) < 1e-9) || o.push(p), o), []);
export const cyc = ([x, y, z]) => [[x, y, z], [z, x, y], [y, z, x]];
export const sgn = (v) => uniq([1, -1].flatMap((a) => [1, -1].flatMap((b) => [1, -1].map((c) => [v[0] * a, v[1] * b, v[2] * c]))));
export const rot = (p, ax, t) => { const c = Math.cos(t), s = Math.sin(t), k = unit(ax); return add(add(mul(p, c), mul(cross(k, p), s)), mul(k, dot(k, p) * (1 - c))); };

// ---------- exact monomials ----------
const M5 = (e) => [0, 1, 2, 3, 4].map((i) => e[i] || 0);
export const mono = { add: (a, b) => M5(a).map((x, i) => x + M5(b)[i]), sub: (a, b) => M5(a).map((x, i) => x - M5(b)[i]) };
// value of Φ^p · √2^q · √3^r · √5^s · κ^k
export const monoV = (e) => { const [p, q, r, s, k] = M5(e); return Math.pow(PHI, p) * Math.pow(S2, q) * Math.pow(S3, r) * Math.pow(S5, s) * Math.pow(KAPPA, k); };
// text for Φ^p · √2^q · √3^r · √5^s · κ^k: whole numbers out front, one square root for the surds, κ written √(Φ√5)
export function sym(e) {
  let [p, q, r, s, k] = M5(e);
  if (k === 1 && s < 0) { p += 1; s += 1; k = -1; }   // κ/√5 = Φ/κ: Φ²√(Φ√5)/(2√5) reads Φ³/(2√(Φ√5))
  const half = [[2, q], [3, r], [5, s]];
  let nI = 1, dI = 1, nR = 1, dR = 1;
  for (const [b, n] of half) { const t = Math.trunc(n / 2), o = n - 2 * t; if (t > 0) nI *= Math.pow(b, t); else dI *= Math.pow(b, -t); if (o > 0) nR *= b; else if (o < 0) dR *= b; }
  if (nR > 1 && dR > 1) { nR *= dR; dI *= dR; dR = 1; }   // √3/(2√2) reads √6/4
  const num = [], den = [];
  if (nI !== 1) num.push(String(nI)); if (dI !== 1) den.push(String(dI));
  if (p > 0) num.push('Φ' + (p > 1 ? sup(p) : '')); else if (p < 0) num.push('φ' + (p < -1 ? sup(-p) : ''));
  if (nR !== 1) num.push('√' + nR); if (dR !== 1) den.push('√' + dR);
  if (k > 0) num.push('√(Φ√5)'); else if (k < 0) den.push('√(Φ√5)');
  const n = num.join('') || '1';
  return den.length === 0 ? n : den.length === 1 ? n + '/' + den[0] : n + '/(' + den.join('') + ')';
}
// The monomial of a length, found by search (each length has one: κ² = Φ√5, so κ is not independent; its exponent is kept to 0 or 1, which normalizes each monomial).
// Used only where a length was scaled in floating point; null if the length is not such a monomial.
const IDENT = new Map();
export function ident(x) {
  if (!(x > 0)) return null;
  const key = x.toPrecision(13); if (IDENT.has(key)) return IDENT.get(key);
  let best = null;
  for (let k = 0; k <= 1 && !best; k++) for (let s = -3; s <= 3 && !best; s++) for (let r = -3; r <= 3 && !best; r++) for (let q = -8; q <= 8 && !best; q++) {
    const rest = x / monoV([0, q, r, s, k]), p = Math.round(Math.log(rest) / Math.log(PHI));
    if (Math.abs(p) <= 24 && Math.abs(Math.pow(PHI, p) / rest - 1) < 1e-10) best = [p, q, r, s, k];
  }
  IDENT.set(key, best); return best;
}

// Exact text from the data for a plain number: "−1/√5", "−√5/3", "1/3", "0"
export const exactNum = (t) => { const v = (x) => { const m = x.replace(/−/g, '-').match(/^(-?)(√?)(\d+)$/); if (!m) throw new Error('exact text ' + t); return (m[1] ? -1 : 1) * (m[2] ? Math.sqrt(+m[3]) : +m[3]); }; const q = t.split('/'); return q.length === 2 ? v(q[0]) / v(q[1]) : v(q[0]); };

// ---------- the five solids, dodecahedron edge = 1 (as in the printed model: the icosahedron turned as the dodecahedron's dual) ----------
export const SOLID_NAME = { tetra: 'tetrahedron', cube: 'cube', octa: 'octahedron', dodeca: 'dodecahedron', icosa: 'icosahedron' };
export const SOLID_S0 = { tetra: 'tetA', cube: 'cube', octa: 'octa', dodeca: 'dode', icosa: 'icosa' };
// each shell's edge in the golden nest, as a monomial of the dodecahedron's edge
export const EX = { icosa: [-1, 0, 0], octa: [1, -1, 0], tetra: [1, 1, 0], cube: [1, 0, 0], dode: [0, 0, 0] }, P3 = (k) => [k, 0, 0];
const h = PHI / 2;
export const BASE = {};
BASE.cube = sgn([h, h, h]);
BASE.dode = uniq([...BASE.cube, ...cyc([0, phi * h, PHI * h]).flatMap(sgn)]);
BASE.octa = uniq(cyc([h, 0, 0]).flatMap(sgn));
BASE.icosa = uniq(cyc([0, h / PHI, h / PHI / PHI]).flatMap(sgn));
BASE.tetA = BASE.cube.filter((p) => p[0] * p[1] * p[2] > 0);
BASE.tetB = BASE.cube.filter((p) => p[0] * p[1] * p[2] < 0);

export function solidOf(V, kind) {
  const F = [], keys = new Set(), n = V.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    let N = cross(sub(V[j], V[i]), sub(V[k], V[i])); const L = len(N); if (L < 1e-9) continue; N = mul(N, 1 / L);
    let d = dot(N, V[i]), pos = 0, neg = 0;
    for (const p of V) { const s = dot(N, p) - d; if (s > 1e-7) pos++; else if (s < -1e-7) neg++; if (pos && neg) break; }
    if (pos && neg) continue; if (pos) { N = mul(N, -1); d = -d; }
    const on = []; V.forEach((p, m) => { if (Math.abs(dot(N, p) - d) < 1e-7) on.push(m); });
    const key = on.join(','); if (keys.has(key)) continue; keys.add(key);
    const c = mul(on.reduce((s, m) => add(s, V[m]), [0, 0, 0]), 1 / on.length), u = unit(sub(V[on[0]], c)), w = cross(N, u);
    const ang = (m) => Math.atan2(dot(sub(V[m], c), w), dot(sub(V[m], c), u));
    on.sort((a, b) => ang(a) - ang(b));
    F.push({ idx: on, n: N, c });
  }
  const E = [], ek = new Set();
  for (const f of F) f.idx.forEach((a, t) => { const b = f.idx[(t + 1) % f.idx.length], key = Math.min(a, b) + '-' + Math.max(a, b); if (!ek.has(key)) { ek.add(key); E.push([a, b]); } });
  return { kind, V, F, E, edge: dist(V[E[0][0]], V[E[0][1]]) };
}
export const scaled = (s, f) => ({ ...s, V: s.V.map((p) => mul(p, f)), F: s.F.map((q) => ({ ...q, c: mul(q.c, f) })), edge: s.edge * f });
export function spikes(s, lat, keep) {
  const segs = [], tris = [], tips = [];
  for (const f of s.F) {
    const P = f.idx.map((i) => s.V[i]), rc = dist(P[0], f.c), t = add(f.c, mul(f.n, Math.sqrt(lat * lat - rc * rc)));
    if (keep && !keep(t)) continue;
    tips.push(t); P.forEach((p, i) => { segs.push([p, t]); tris.push([p, P[(i + 1) % P.length], t]); });
  }
  return { segs, tris, tips, lat };
}
export const S0 = { icosa: solidOf(BASE.icosa, 'icosa'), octa: solidOf(BASE.octa, 'octa'), tetA: solidOf(BASE.tetA, 'tetra'), tetB: solidOf(BASE.tetB, 'tetra'), cube: solidOf(BASE.cube, 'cube'), dode: solidOf(BASE.dode, 'dodeca') };

// ---------- spheres ----------
// Each solid's three spheres as a monomial of its edge a: [through the corners, touching the edges, touching the faces].
// data/platonic-solids.json carries the same vectors (sphereFactors) beside the formula texts, and tools/check-solids.py checks that they agree.
export const SPHERE_FACTORS = {
  tetrahedron: [[0, -3, 1, 0, 0], [0, -3, 0, 0, 0], [0, -3, -1, 0, 0]],
  octahedron: [[0, -1, 0, 0, 0], [0, -2, 0, 0, 0], [0, -1, -1, 0, 0]],
  cube: [[0, -2, 1, 0, 0], [0, -1, 0, 0, 0], [0, -2, 0, 0, 0]],
  icosahedron: [[0, -2, 0, 0, 1], [1, -2, 0, 0, 0], [2, -2, -1, 0, 0]],
  dodecahedron: [[1, -2, 1, 0, 0], [2, -2, 0, 0, 0], [2, -2, 0, -1, 1]],
};
export const contactSets = (s) => [s.V, s.E.map(([a, b]) => mul(add(s.V[a], s.V[b]), 0.5)), s.F.map((f) => f.c)];
