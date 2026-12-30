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
const TRIG = ANGLES.map((t) => [Math.cos(t), Math.sin(t)]);
// does some turn fit these points on a page, with `d` edges of room round them? The same answer as bestTurn(grown(…)), but it stops early
function fitsPage(lists, mm, d) {
  for (const [c, s] of TRIG) {
    const spare = 2 * d * (Math.abs(c) + Math.abs(s)), W = (PAGE.w - 2 * PAD) / mm - spare, H = (PAGE.h - PAGE.head - 2 * PAD) / mm - spare; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, ok = true;
    for (let i = 0; ok && i < lists.length; i++) for (const [x, y] of lists[i]) { const X = x * c - y * s, Y = x * s + y * c; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; if (x1 - x0 > W || y1 - y0 > H) { ok = false; break; } }
    if (ok) return true;
  }
  return false;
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
    const fits = (polys) => fitsPage(polys, mm, margin);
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
  return tabUp(s, near, pieces);
}
// the cut edges, each with its two sides, and a tab on the side that has room
function tabUp(s, near, pieces) {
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
const scoreOf = (n) => n.failed * 1000 + n.pieces.length * 10 + (n.least < 0.1 ? 6 : 0) - n.least;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';   // no I or O, which read as 1 and 0
export const letters = (i) => (i >= 24 ? letters(Math.floor(i / 24) - 1) : '') + ABC[i % 24];
// each face's neighbor over its side j: [face, that face's side]
export function neighbors(s) { const m = new Map(); s.F.forEach((f, i) => f.idx.forEach((a, j) => m.set(a + '-' + f.idx[(j + 1) % f.idx.length], [i, j]))); return s.F.map((f) => f.idx.map((a, j) => m.get(f.idx[(j + 1) % f.idx.length] + '-' + a))); }
const seeded = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
// Loose faces: take apart the folds round a small piece, grow the pieces together again in another order, and keep the result when it is no worse.
// The same pieces stay where they lie while folds are removed, so only a merge has to be checked. Returns pieces in tryUnfold's form.
const SMALL = 6, STALL = 400, ROUNDS = 2500;
function repair(s, mm, near, start, rand) {
  const flats = s.F.map((f) => flat(s, f)), radius = flats.map((P) => { const c = cen(P); return Math.hypot(P[0][0] - c[0], P[0][1] - c[1]); });
  const links = []; s.F.forEach((F, f) => F.idx.forEach((u, j) => { const [g, k] = near[f][j]; if (f < g) links.push({ f, j, g, k, u, v: F.idx[(j + 1) % F.idx.length] }); }));
  // folds a corner can take: one short of all, or two short where a single cut would leave a gap too narrow for any tab
  const sum = s.V.map(() => 0), deg = s.V.map(() => 0); s.F.forEach((F) => F.idx.forEach((v) => { sum[v] += 180 - 360 / F.idx.length; deg[v]++; })); const most = deg.map((d, v) => d - (360 - sum[v] < TAB.angle[TAB.angle.length - 1] ? 2 : 1));
  const gather = (folds, at, mid) => {   // the pieces these folds make, every face where `at` has it
    const root = s.F.map((_, i) => i), find = (i) => (root[i] === i ? i : (root[i] = find(root[i]))); const n = s.V.map(() => 0);
    for (const e of folds) { root[find(e.f)] = find(e.g); n[e.u]++; n[e.v]++; }
    const sets = new Map(), of = []; s.F.forEach((_, i) => { const r = find(i); if (!sets.has(r)) sets.set(r, { faces: [] }); of[i] = sets.get(r); of[i].faces.push(i); });
    return { of, at, mid, n, folds: new Set(folds), pieces: new Set(sets.values()) };
  };
  const merge = (st, e) => {
    let A = st.of[e.f], B = st.of[e.g]; if (A === B || st.n[e.u] >= most[e.u] || st.n[e.v] >= most[e.v]) return;
    let { f, j, g, k } = e; if (B.faces.length > A.faces.length) { [A, B] = [B, A];[f, j, g, k] = [g, k, f, j]; }
    const P = st.at[f], to = attach(flats[g], k, P[j], P[(j + 1) % P.length]), from = st.at[g], t = Math.atan2(to[1][1] - to[0][1], to[1][0] - to[0][0]) - Math.atan2(from[1][1] - from[0][1], from[1][0] - from[0][0]), turn = turnBy(t), [ox, oy] = turn(from[0]), move = (q) => { const [x, y] = turn(q); return [x - ox + to[0][0], y - oy + to[0][1]]; };
    const moved = [];
    for (const i of B.faces) { const m = move(st.mid[i]); let Q = null; for (const h of A.faces) { const c = st.mid[h], R = radius[i] + radius[h] - EPS; if ((m[0] - c[0]) ** 2 + (m[1] - c[1]) ** 2 >= R * R) continue; Q = Q || st.at[i].map(move); if (!apart(Q, st.at[h])) return; } moved.push([i, Q || st.at[i].map(move), m]); }
    if (!fitsPage([...A.faces.map((i) => st.at[i]), ...moved.map((x) => x[1])], mm, TAB.depth[0])) return;
    for (const [i, Q, m] of moved) { st.at[i] = Q; st.mid[i] = m; st.of[i] = A; A.faces.push(i); } st.pieces.delete(B); st.folds.add(e); st.n[e.u]++; st.n[e.v]++;
  };
  const score = (st) => [...st.pieces].reduce((a, p) => a + 1000 + 100 * Math.max(0, SMALL - p.faces.length) - p.faces.length ** 2 / 10, 0);
  // start from the pieces as they are
  const at = [], folds0 = []; for (const p of start) for (const x of p.faces) { at[x.f] = x.poly; if (x.from) { const a = p.faces[x.from.face].f, e = links.find((l) => (l.f === a && l.g === x.f) || (l.g === a && l.f === x.f)); folds0.push(e); } }
  let st = gather(folds0, at, at.map(cen)), best = score(st), still = 0;
  for (let i = 0; i < ROUNDS && still < STALL; i++, still++) {
    const list = [...st.pieces].sort((a, b) => a.faces.length - b.faces.length); if (list.length < 2) break;
    const p = list[rand() < 0.6 ? 0 : Math.floor(rand() * list.length)], ball = new Set([p.faces[Math.floor(rand() * p.faces.length)]]);
    for (let d = 1 + Math.floor(rand() * 3); d > 0; d--) for (const f of [...ball]) for (const [g] of near[f]) ball.add(g);
    const keep = [...st.folds].filter((e) => { const a = ball.has(e.f), b = ball.has(e.g); return !(a && b) && !((a || b) && rand() < 0.5); }), next = gather(keep, st.at.slice(), st.mid.slice());
    const order = links.map((e) => [e, rand()]).sort((a, b) => a[1] - b[1]).map((x) => x[0]); if (rand() < 0.7) order.sort((a, b) => Math.min(next.of[a.f].faces.length, next.of[a.g].faces.length) - Math.min(next.of[b.f].faces.length, next.of[b.g].faces.length));
    for (const e of order) merge(next, e);
    const q = score(next); if (q <= best) { if (q < best - 500) still = 0; best = q; st = next; }
  }
  // each piece as a tree from its largest face, every parent before its faces
  return [...st.pieces].map((p) => {
    const root = p.faces.reduce((a, b) => (s.F[b].idx.length > s.F[a].idx.length ? b : a)), faces = [{ f: root, poly: st.at[root], from: null }], seen = new Set([root]);
    for (let i = 0; i < faces.length; i++) { const f = faces[i].f; near[f].forEach(([g, k], j) => { if (seen.has(g) || ![...st.folds].some((e) => (e.f === f && e.g === g) || (e.g === f && e.f === g))) return; seen.add(g); faces.push({ f: g, poly: st.at[g], from: { face: i, side: j, mine: k } }); }); }
    return { faces };
  });
}
// The net of a solid at `mm` millimeters an edge: the best of a few fixed tries (always the same for the same size), loose faces then gathered up, each piece turned to fit its page.
export function netOf(s, mm, tries = 15) {
  const near = neighbors(s), big = Math.max(...s.F.map((f) => (bestTurn(flat(s, f), mm) ? 0 : 1))); if (big) return null;
  let best = null;
  for (let i = 0; i < tries; i++) { const n = tryUnfold(s, mm, near, seeded(7919 * (i + 1)), [1, 0.4, 0.15, -0.25][i % 4], [0, 3, 30, 100, 100][i % 5]); n.score = scoreOf(n); if (!best || n.score < best.score) best = n; }
  if (best.pieces.some((p) => p.faces.length === 1)) { const n = tabUp(s, near, repair(s, mm, near, best.pieces, seeded(7919))); n.score = scoreOf(n); if (n.score < best.score) best = n; }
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
