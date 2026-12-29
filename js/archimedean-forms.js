// archimedean-forms.js · pure geometry beside js/archimedean-math.js (no DOM, no three.js; tools/check-archimedean.mjs imports it in Node):
// duals, the near miss and the solids that fill space. Every solid is at edge 1, in solidOf's form ({ V, F: [{ idx, n, c }], E }).
import { dot, len, unit, sub, add, mul, dist, uniq, solidOf, scaled } from './polyhedra.js';

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const middle = (P) => mul(P.reduce(add), 1 / P.length);

// ---------- duals ----------
// The dual that shares the sphere touching the edges: a corner over each face, at radius² ÷ the face's distance, and a face for each corner, its corners in order round it. Every edge crosses one of the solid's at a right angle, on that sphere.
export function dualOf(s) {
  const r2 = Math.pow(len(middle(s.E[0].map((i) => s.V[i]))), 2), V = s.F.map((f) => mul(f.n, r2 / dot(f.n, f.c)));
  const F = s.V.map((v, i) => {
    const n = unit(v), on = s.F.map((f, k) => (f.idx.includes(i) ? k : -1)).filter((k) => k >= 0), u = unit(sub(V[on[0]], mul(n, dot(n, V[on[0]])))), w = cross(n, u);
    on.sort((a, b) => Math.atan2(dot(V[a], w), dot(V[a], u)) - Math.atan2(dot(V[b], w), dot(V[b], u)));
    return { idx: on, n, c: mul(n, r2 / len(v)) };
  });
  const seen = new Map(); F.forEach((f) => f.idx.forEach((a, i) => { const b = f.idx[(i + 1) % f.idx.length]; seen.set(Math.min(a, b) + '-' + Math.max(a, b), [a, b]); }));
  return { V, F, E: [...seen.values()] };
}
// One face laid flat, the longest side at the bottom: its corners in the plane, sides and angles in degrees.
export function flatFace(s, f) {
  const P = f.idx.map((i) => s.V[i]), n = P.length, L = P.map((p, i) => dist(p, P[(i + 1) % n])), k = L.indexOf(Math.max(...L)), u = unit(sub(P[(k + 1) % n], P[k])), w = cross(f.n, u);
  return { pts: P.map((p) => [dot(sub(p, P[k]), u), dot(sub(p, P[k]), w)]), sides: L, angles: P.map((p, i) => { const a = unit(sub(P[(i + n - 1) % n], p)), b = unit(sub(P[(i + 1) % n], p)); return Math.acos(dot(a, b)) * 180 / Math.PI; }) };
}

// ---------- the near miss: a rhombicuboctahedron with its top cap turned ----------
const turnY = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
// The two parts at a turn of `deg` degrees: the cap (4 + 8 corners) and the rest, which share an octagon. At 0 and 45 degrees the octagons meet and the whole is one solid.
export function capTurned(s, deg) {
  const a = deg * Math.PI / 180, cut = 0.5, up = (i) => s.V[i][1] > cut - 1e-9, part = (keep, turn) => { const F = s.F.filter((f) => f.idx.every(keep)).map((f) => ({ idx: f.idx, n: turn ? turnY(f.n, a) : f.n })), E = s.E.filter(([p, q]) => keep(p) && keep(q)); return { V: s.V.map((p) => (turn ? turnY(p, a) : p)), F, E }; };
  return [part(up, true), part((i) => s.V[i][1] < cut + 1e-9, false)];
}
export const nearMiss = (s) => { const [cap, rest] = capTurned(s, 45); return solidOf(uniq([...cap.V.filter((p) => p[1] > 0.5 - 1e-9), ...rest.V.filter((p) => p[1] < 0.5 + 1e-9)]), 'near'); };

// ---------- filling space ----------
export const octagonalPrism = (axis) => { const a = 0.5, b = (1 + Math.SQRT2) / 2, V = [[a, b], [b, a]].flatMap(([p, q]) => [1, -1].flatMap((i) => [1, -1].flatMap((j) => [1, -1].map((k) => { const v = [0, 0, 0]; v[axis] = k / 2; v[(axis + 1) % 3] = i * p; v[(axis + 2) % 3] = j * q; return v; })))); return scaled(solidOf(uniq(V), 'prism'), 1); };
// A cube turned an eighth of a turn about one axis, as it stands between the edge squares of four rhombicuboctahedra.
export const diagonalCube = (axis) => { const r = Math.SQRT1_2, V = [[r, 0], [0, r], [-r, 0], [0, -r]].flatMap(([p, q]) => [1, -1].map((k) => { const v = [0, 0, 0]; v[axis] = k / 2; v[(axis + 1) % 3] = p; v[(axis + 2) % 3] = q; return v; })); return scaled(solidOf(V, 'cube'), 1); };
// The shape of one cell of a filling; `solidFor(id)` gives a solid with edge 1. A turned cell is the solid seen through its center.
export function cellShape(cell, solidFor) {
  const s = cell.solid === 'octagonal-prism' ? octagonalPrism(cell.axis) : cell.solid === 'cube-diagonal' ? diagonalCube(cell.axis) : solidFor(cell.solid);
  return cell.turned ? { ...s, V: s.V.map((p) => mul(p, -1)), F: s.F.map((f) => ({ ...f, idx: [...f.idx].reverse(), n: mul(f.n, -1), c: mul(f.c, -1) })) } : s;
}
// Cells of a filling whose centers lie in a cube of `n` periods round the middle: { solid, axis, turned, c }. A fill's data: `period` (exact text, in edges) and `cells`, each with places as parts of the period, repeated along the three axes.
export function cellsOf(fill, period, n) {
  const out = [], half = n / 2 + 1e-9, R = Math.ceil(n / 2) + 1, mid = fill.middle || [0, 0, 0];
  fill.cells.forEach((cell, kind) => cell.at.forEach((p) => { for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) { const q = [p[0] + i, p[1] + j, p[2] + k].map((x, m) => x - mid[m]); if (q.every((x) => Math.abs(x) <= half)) out.push({ kind, solid: cell.solid, axis: cell.axis || 0, turned: !!cell.turned, c: mul(q, period) }); } }));
  return out;
}
