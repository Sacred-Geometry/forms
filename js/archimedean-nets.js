// archimedean-nets.js · paper nets for any convex solid (pure, no DOM; Node imports it): unfold it into as few flat pieces as fit a page, with glue tabs and matching labels.
// Lengths are in edges until pieceSvg() turns them into millimeters. A solid is solidOf()'s form: V corners, F faces ({ idx, n, c }, counterclockwise from outside), E edges.
import { add, sub, mul, dot, cross, unit, len, dist, solidOf } from './polyhedra.js';

export const PAGE = { w: 190, h: 259, head: 20 };   // print area in mm, safe on A4 and Letter with 10 mm margins, less a heading
const EPS = 1e-6, PAD = 1.5;   // mm of white round a piece
const cen = (P) => P.reduce((u, p) => [u[0] + p[0] / P.length, u[1] + p[1] / P.length], [0, 0]);
// two convex polygons keep apart (touching is fine): some side of one has the other outside it
export function apart(A, B) {
  for (const [P, Q] of [[A, B], [B, A]]) { const c = cen(P); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; let nx = b[1] - a[1], ny = a[0] - b[0]; const L = Math.hypot(nx, ny); if (L < 1e-9) continue; nx /= L; ny /= L; if (nx * (c[0] - a[0]) + ny * (c[1] - a[1]) > 0) { nx = -nx; ny = -ny; } if (Q.every((q) => nx * (q[0] - a[0]) + ny * (q[1] - a[1]) > -EPS)) return true; } }
  return false;
}
const flat = (s, f) => { const P = f.idx.map((i) => s.V[i]), u = unit(sub(P[1], P[0])), v = cross(f.n, u); return P.map((p) => [dot(sub(p, P[0]), u), dot(sub(p, P[0]), v)]); };   // seen from outside
// put a flat face so that its side j runs along b → a (the neighbor's side runs a → b)
function attach(P, j, a, b) { const p = P[j], q = P[(j + 1) % P.length], t = Math.atan2(a[1] - b[1], a[0] - b[0]) - Math.atan2(q[1] - p[1], q[0] - p[0]), c = Math.cos(t), s = Math.sin(t); return P.map(([x, y]) => [b[0] + (x - p[0]) * c - (y - p[1]) * s, b[1] + (x - p[0]) * s + (y - p[1]) * c]); }
const turnBy = (t) => { const c = Math.cos(t), s = Math.sin(t); return ([x, y]) => [x * c - y * s, x * s + y * c]; };
const box = (pts) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, y0, w: x1 - x0, h: y1 - y0 }; };
const ANGLES = Array.from({ length: 36 }, (_, i) => i * Math.PI / 36);
function bestTurn(pts, mm) {   // the turn that fits a page with the least height, or null
  let best = null; for (const t of ANGLES) { const b = box(pts.map(turnBy(t))), w = b.w * mm + 2 * PAD, h = b.h * mm + 2 * PAD; if (w <= PAGE.w && h <= PAGE.h - PAGE.head && (!best || h < best.h)) best = { t, w, h }; } return best;
}
const TAB = { depth: [0.24, 0.17, 0.11, 0.07], angle: [58, 40, 26, 16, 9] };
function tabShape(a, b, d, a1, a2) {   // outside a → b of a counterclockwise face: to its right
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [u[1], -u[0]], i1 = d / Math.tan(a1 * Math.PI / 180), i2 = d / Math.tan(a2 * Math.PI / 180); if (i1 + i2 > 0.8 * L) return null;
  return [a, b, [b[0] - u[0] * i2 + n[0] * d, b[1] - u[1] * i2 + n[1] * d], [a[0] + u[0] * i1 + n[0] * d, a[1] + u[1] * i1 + n[1] * d]];
}
// One way to unfold: pieces grown face by face from `rand`'s choices. mm: the edge in millimeters, which decides what fits a page.
function tryUnfold(s, mm, near, rand, spread, loose) {
  const round = new Map(); s.E.forEach(([a, b]) => { round.set(a, (round.get(a) || 0) + 1); round.set(b, (round.get(b) || 0) + 1); }); const folds = new Map(), tight = (v) => (folds.get(v) || 0) === round.get(v) - 2;   // one more fold there and a single cut is left, a narrow gap with no room for a tab
  const flats = s.F.map((f) => flat(s, f)), used = new Set(), pieces = [], margin = TAB.depth[0];
  while (used.size < s.F.length) {
    const left = s.F.map((_, i) => i).filter((i) => !used.has(i)), first = left.reduce((a, b) => (s.F[b].idx.length + rand() * 0.5 > s.F[a].idx.length ? b : a));
    const piece = { faces: [{ f: first, poly: flats[first], from: null }] }, mine = new Map([[first, 0]]); used.add(first);
    const fits = (polys) => { const R = (polys.length ? bestTurn(polys.flat(), mm) : null); return R && bestTurn(grown(polys, margin), mm); };
    const dead = new Set(), ends = (o) => { const F = s.F[piece.faces[o.at].f].idx; return [F[o.j], F[(o.j + 1) % F.length]]; };
    for (;;) {
      const opts = [];
      piece.faces.forEach(({ f, poly }, at) => { const F = s.F[f]; F.idx.forEach((_, j) => { const [g, k] = near[f][j]; if (used.has(g) || dead.has(f + '-' + j)) return; const P = attach(flats[g], k, poly[j], poly[(j + 1) % poly.length]); opts.push({ at, j, g, k, P, key: f + '-' + j }); }); });
      if (loose > 99) for (let i = opts.length - 1; i >= 0; i--) if (ends(opts[i]).some(tight)) opts.splice(i, 1);
      if (!opts.length) break;
      const c = cen(piece.faces.map((x) => cen(x.poly)));
      for (const o of opts) { const m = cen(o.P); o.score = (Math.hypot(m[0] - c[0], m[1] - c[1])) * spread + rand() * 1.2 - s.F[o.g].idx.length * 0.05 + loose * ends(o).filter(tight).length; }
      opts.sort((a, b) => a.score - b.score); let done = false;
      for (const o of opts) {
        if (!piece.faces.every((x, i) => i === o.at || apart(o.P, x.poly)) || !fits([...piece.faces.map((x) => x.poly), o.P])) { dead.add(o.key); continue; }
        piece.faces.push({ f: o.g, poly: o.P, from: { face: o.at, side: o.j, mine: o.k } }); mine.set(o.g, piece.faces.length - 1); used.add(o.g); for (const v of ends(o)) folds.set(v, (folds.get(v) || 0) + 1); done = true; break;
      }
      if (!done) break;
    }
    pieces.push(piece);
  }
  // the cut edges, each with its two sides, and a tab on the side that has room
  const where = new Map(); pieces.forEach((p, i) => p.faces.forEach((x, j) => where.set(x.f, [i, j])));
  const joined = new Set(); for (const p of pieces) for (const x of p.faces) if (x.from) { const a = p.faces[x.from.face].f; joined.add([a, x.f].sort((m, n) => m - n).join('-')); }
  const cuts = []; s.F.forEach((F, f) => F.idx.forEach((_, j) => { const [g, k] = near[f][j]; if (f < g && !joined.has(f + '-' + g)) cuts.push([{ f, j }, { f: g, j: k }]); }));
  for (const p of pieces) p.tabs = []; let least = 1, failed = 0, inner = 0, outer = 0;
  for (const c of cuts) {
    const sides = c.map(({ f, j }) => { const [pi, fi] = where.get(f), poly = pieces[pi].faces[fi].poly; return { pi, fi, j, a: poly[j], b: poly[(j + 1) % poly.length] }; }), across = sides[0].pi !== sides[1].pi, label = across ? letters(outer++) : String(++inner);
    let pick = null;
    for (const d of TAB.depth) { for (const s1 of TAB.angle) for (const s2 of TAB.angle) for (let i = 0; i < 2 && !pick; i++) { const q = sides[i], t = tabShape(q.a, q.b, d, s1, s2); if (t && pieces[q.pi].faces.every((x) => apart(t, x.poly)) && pieces[q.pi].tabs.every((u) => apart(t, u.poly))) pick = { i, poly: t, d }; } if (pick) break; }
    if (!pick) { failed++; const q = sides[0]; pieces[q.pi].tabs.push({ label, face: q.fi, side: q.j, poly: tabShape(q.a, q.b, 0.04, 9, 9) || [q.a, q.b, q.b, q.a], bad: true }); pick = { i: 0, d: 0 }; } else { const q = sides[pick.i]; pieces[q.pi].tabs.push({ label, face: q.fi, side: q.j, poly: pick.poly }); }
    least = Math.min(least, pick.d); const m = sides[1 - pick.i]; (pieces[m.pi].marks = pieces[m.pi].marks || []).push({ label, face: m.fi, side: m.j });
  }
  return { pieces, failed, least, cuts: cuts.length };
}
const grown = (polys, d) => polys.flat().flatMap(([x, y]) => [[x - d, y - d], [x + d, y + d], [x - d, y + d], [x + d, y - d]]);
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';   // no I or O, which read as 1 and 0
export const letters = (i) => (i >= 24 ? letters(Math.floor(i / 24) - 1) : '') + ABC[i % 24];
// each face's neighbor over its side j: [face, that face's side]
export function neighbors(s) { const m = new Map(); s.F.forEach((f, i) => f.idx.forEach((a, j) => m.set(a + '-' + f.idx[(j + 1) % f.idx.length], [i, j]))); return s.F.map((f) => f.idx.map((a, j) => m.get(f.idx[(j + 1) % f.idx.length] + '-' + a))); }
const seeded = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
// The net of a solid at `mm` millimeters an edge: the best of a few fixed tries (always the same for the same size), each piece turned to fit its page.
export function netOf(s, mm, tries = 15) {
  const near = neighbors(s), big = Math.max(...s.F.map((f) => (bestTurn(flat(s, f), mm) ? 0 : 1))); if (big) return null;
  let best = null;
  for (let i = 0; i < tries; i++) { const n = tryUnfold(s, mm, near, seeded(7919 * (i + 1)), [1, 0.4, 0.15, -0.25][i % 4], [0, 3, 30, 100, 100][i % 5]); n.score = n.failed * 1000 + n.pieces.length * 10 + (n.least < 0.1 ? 6 : 0) - n.least; if (!best || n.score < best.score) best = n; }
  best.pieces.sort((a, b) => b.faces.length - a.faces.length);
  best.pieces.forEach((p) => { const all = [...p.faces.map((x) => x.poly), ...p.tabs.map((t) => t.poly)].flat(), R = bestTurn(all, mm) || { t: 0 }, T = turnBy(R.t), b = box(all.map(T)), to = (q) => { const [x, y] = T(q); return [(x - b.x0) * mm + PAD, (b.h - (y - b.y0)) * mm + PAD]; }; p.at = to; p.w = b.w * mm + 2 * PAD; p.h = b.h * mm + 2 * PAD; p.marks = p.marks || []; });
  best.mm = mm; return best;
}
// Fold a piece's flat faces back up in space: each face turned about the side it hangs on by the angle the solid has there. Returns the corners in space of every face.
export function foldUp(s, piece) {
  const out = [], base = s.F[piece.faces[0].f], P0 = piece.faces[0].poly, O = s.V[base.idx[0]], u3 = unit(sub(s.V[base.idx[1]], O)), v3 = cross(base.n, u3), u2 = unit([P0[1][0] - P0[0][0], P0[1][1] - P0[0][1], 0]), v2 = [-u2[1], u2[0]];
  const flat3 = ([x, y]) => { const dx = x - P0[0][0], dy = y - P0[0][1]; return add(O, add(mul(u3, dx * u2[0] + dy * u2[1]), mul(v3, dx * v2[0] + dy * v2[1]))); };
  const moves = [];   // each face's motion: a list of turns, the last hinge first
  piece.faces.forEach((x, i) => {
    if (!x.from) moves.push([]); else {
      const p = piece.faces[x.from.face], a = flat3(p.poly[x.from.side]), b = flat3(p.poly[(x.from.side + 1) % p.poly.length]), A = s.F[p.f].n, B = s.F[x.f].n, ang = Math.acos(Math.max(-1, Math.min(1, dot(A, B))));
      moves.push([{ a, axis: unit(sub(b, a)), ang }, ...moves[x.from.face]]);
    }
    out.push({ f: x.f, V: x.poly.map(flat3).map((q) => moves[i].reduce((r, m) => { const w = sub(r, m.a), k = m.axis, c = Math.cos(m.ang), z = Math.sin(m.ang); return add(m.a, add(add(mul(w, c), mul(cross(k, w), z)), mul(k, dot(k, w) * (1 - c)))); }, q)) });
  });
  return out;
}
// The piece cut from a corner of a Platonic solid with `at` faces of `n` sides round it, where the cut leaves a regular face with edge 1: a pyramid.
export function cornerPiece(n, at) { const side = 1 / (2 * Math.sin(Math.PI * (n - 2) / n / 2)), R = 1 / (2 * Math.sin(Math.PI / at)), V = Array.from({ length: at }, (_, i) => { const t = 2 * Math.PI * i / at; return [R * Math.cos(t), 0, R * Math.sin(t)]; }); return solidOf([...V, [0, Math.sqrt(side * side - R * R), 0]], 'corner'); }

// ---------- drawing ----------
const f2 = (v) => v.toFixed(2);
export function pieceSvg(p, mm, colorOf) {   // markup in millimeters, top left at 0,0
  const pt = (q) => p.at(q).map(f2).join(','), ink = '#1d1a16', fs = Math.max(1.9, Math.min(3.4, 0.13 * mm)), line = (a, b, dash) => { const [x1, y1] = p.at(a), [x2, y2] = p.at(b); return '<line x1="' + f2(x1) + '" y1="' + f2(y1) + '" x2="' + f2(x2) + '" y2="' + f2(y2) + '" stroke="' + (dash ? '#6b6459' : ink) + '" stroke-width="' + (dash ? 0.3 : 0.45) + '"' + (dash ? ' stroke-dasharray="1.8 1.2"' : '') + '/>'; };
  const text = (q, t) => { const [x, y] = p.at(q); return '<text x="' + f2(x) + '" y="' + f2(y + fs * 0.35) + '" font-size="' + f2(fs) + '" font-family="Helvetica,Arial,sans-serif" text-anchor="middle" fill="' + ink + '">' + t + '</text>'; };
  let s = p.faces.map((x) => '<polygon points="' + x.poly.map(pt).join(' ') + '" fill="' + colorOf(x.poly.length) + '" fill-opacity="0.22"/>').join('');
  const kind = new Map(), key = (i, j) => i + '-' + j; for (const x of p.faces) if (x.from) { kind.set(key(x.from.face, x.from.side), 'fold'); kind.set(key(p.faces.indexOf(x), x.from.mine), 'skip'); } for (const t of p.tabs) kind.set(key(t.face, t.side), 'fold');
  s += p.tabs.map((t) => '<polygon points="' + t.poly.map(pt).join(' ') + '" fill="#8b8478" fill-opacity="0.12"/><polyline points="' + [t.poly[1], t.poly[2], t.poly[3], t.poly[0]].map(pt).join(' ') + '" fill="none" stroke="' + ink + '" stroke-width="0.45" stroke-linejoin="round"/>').join('');
  p.faces.forEach((x, i) => x.poly.forEach((a, j) => { const k = kind.get(key(i, j)); if (k !== 'skip') s += line(a, x.poly[(j + 1) % x.poly.length], k === 'fold'); }));
  for (const t of [...p.tabs.map((x) => ({ ...x, tab: true })), ...p.marks]) { const P = p.faces[t.face].poly, a = P[t.side], b = P[(t.side + 1) % P.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c = cen(P), L = Math.hypot(c[0] - m[0], c[1] - m[1]), d = Math.min(0.11, 0.45 * L) / L, q = [m[0] + (c[0] - m[0]) * d, m[1] + (c[1] - m[1]) * d]; s += text(q, t.label); }
  return s;
}
// ---------- STL ----------
const ICO = (() => { const f = (1 + Math.sqrt(5)) / 2; return solidOf([[0, 1, f], [0, 1, -f], [0, -1, f], [0, -1, -f]].flatMap(([a, b, c]) => [[a, b, c], [b, c, a], [c, a, b]]).map(unit)); })();
const BALL = ICO.F.flatMap((f) => { const [a, b, c] = f.idx.map((i) => ICO.V[i]), ab = unit(add(a, b)), bc = unit(add(b, c)), ca = unit(add(c, a)); return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]; });
// Triangles in millimeters, z up, standing on the bed. parts: [{ V, F, E }] in the model's units; style 'struts' or 'solid'; size: the longest side in mm; dia: a strut's thickness.
export function stlMesh(parts, style, size, dia) {
  const all = parts.flatMap((p) => p.V); if (!all.length) return null; const lo = [0, 1, 2].map((i) => Math.min(...all.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...all.map((p) => p[i]))), ext = Math.max(...hi.map((x, i) => x - lo[i])), r = dia / 2, thick = style === 'struts' ? 1.6 * dia : 0, k = Math.max(1e-9, size - thick) / ext, out = [], T = (p) => [(p[0] - (lo[0] + hi[0]) / 2) * k, -(p[2] - (lo[2] + hi[2]) / 2) * k, (p[1] - lo[1]) * k + thick / 2], tri = (a, b, c) => out.push(...a, ...b, ...c);
  let short = Infinity;
  if (style === 'solid') for (const p of parts) for (const f of p.F) for (let j = 1; j < f.idx.length - 1; j++) tri(...[0, j, j + 1].map((q) => T(p.V[f.idx[q]])));
  else {
    const seen = new Set(), key = (p) => p.map((x) => (Math.round(x * 1e4) + 0) / 1e4).join(), N = 10;
    for (const p of parts) {
      for (const [i, j] of p.E) { const ends = [key(p.V[i]), key(p.V[j])].sort().join('|'); if (seen.has(ends)) continue; seen.add(ends); const A = T(p.V[i]), B = T(p.V[j]); short = Math.min(short, dist(A, B)); const d = unit(sub(B, A)), u = unit(cross(d, Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u), ring = (c) => Array.from({ length: N }, (_, q) => add(c, add(mul(u, r * Math.cos(2 * Math.PI * q / N)), mul(v, r * Math.sin(2 * Math.PI * q / N))))), a = ring(A), b = ring(B); for (let q = 0; q < N; q++) { const w = (q + 1) % N; tri(a[q], a[w], b[w]); tri(a[q], b[w], b[q]); tri(A, a[w], a[q]); tri(B, b[q], b[w]); } }
      for (const q of p.V) { const c = key(q); if (seen.has(c)) continue; seen.add(c); const C = T(q); for (const t of BALL) tri(...t.map((x) => add(C, mul(x, 1.6 * r)))); }
    }
  }
  return { tris: out, n: out.length / 9, scale: k, short };
}
export function stlBinary(m) {
  const buf = new ArrayBuffer(84 + 50 * m.n), dv = new DataView(buf), t = m.tris; new Uint8Array(buf, 0, 80).set(new TextEncoder().encode('Archimedean Solids. Units: mm')); dv.setUint32(80, m.n, true);
  for (let i = 0; i < m.n; i++) { const a = t.slice(9 * i, 9 * i + 3), b = t.slice(9 * i + 3, 9 * i + 6), c = t.slice(9 * i + 6, 9 * i + 9), n = cross(sub(b, a), sub(c, a)), L = len(n) || 1; [...mul(n, 1 / L), ...a, ...b, ...c].forEach((x, j) => dv.setFloat32(84 + 50 * i + 4 * j, x, true)); }
  return buf;
}
