#!/usr/bin/env node
// find-golden-archimedean.mjs · looks for the golden ratio in the Archimedean (and Platonic) solids of data/archimedean-solids.json.
// For each solid it lists, in floating point to 1e-9: distances between corners that are Φ-powers of the edge; flat rectangles of four corners whose sides are in a Φ-power ratio;
// pairs among its edge, radii and face distances in a Φ-power ratio; and ratios of radii between solids at equal edge, of the same kind or not. What it finds is then written in exact form in the data and checked in tools/check-archimedean.py.
// Usage: node tools/find-golden-archimedean.mjs [solid ...]
import fs from 'node:fs';
import { constantsOf, solidFor, exact, familyOf, routeIn, factsAt, ROUTES } from '../js/archimedean-math.js';
import { sub, dot, dist, len } from '../js/polyhedra.js';
const D = JSON.parse(fs.readFileSync(new URL('../data/archimedean-solids.json', import.meta.url), 'utf8')), K = constantsOf(D), PHI = (1 + Math.sqrt(5)) / 2;
const power = (r) => { const n = Math.log(r) / Math.log(PHI), k = Math.round(n); return Math.abs(n - k) < 1e-9 && k !== 0 && Math.abs(k) <= 6 ? k : 0; };
const want = process.argv.slice(2), all = [...D.solids, ...D.platonic].filter((e) => !want.length || want.includes(e.id)), sizes = [];
for (const e of all) {
  const s = solidFor(e, K), V = s.V, out = [], d = new Map();
  for (let i = 1; i < V.length; i++) { const x = dist(V[0], V[i]); const k = [...d.keys()].find((y) => Math.abs(y - x) < 1e-9); d.set(k ?? x, (d.get(k ?? x) || 0) + 1); }
  for (const [x, n] of d) if (power(x)) out.push(`corner to corner Φ^${power(x)} edges (${n} from each corner)`);
  const rect = new Map();   // corners p, q, r with a right angle at p, and the fourth corner there too
  for (const [p] of [[0]]) for (let q = 1; q < V.length; q++) for (let r = q + 1; r < V.length; r++) { const a = sub(V[q], V[p]), b = sub(V[r], V[p]); if (Math.abs(dot(a, b)) > 1e-9) continue; const t = V[q].map((x, i) => x + b[i]); if (!V.some((v) => dist(v, t) < 1e-9)) continue; const [l, m] = [len(a), len(b)].sort((x, y) => y - x), k = power(l / m); if (k) { const key = `rectangle ${m.toFixed(4)} × ${l.toFixed(4)}, ratio Φ^${k}`; rect.set(key, (rect.get(key) || 0) + 1); } }
  for (const [k, n] of rect) out.push(k + ` (${n} at each corner)`);
  const own = [['edge', 1]]; if (e.corners) { own.push(['corner radius', exact(e.cornerRadius, K)], ['edge radius', exact(e.edgeRadius, K)], ...e.faces.map((f) => ['to a ' + f.n + '-gon', exact(f.distance, K)])); } else own.push(['corner radius', len(V[0])], ['edge radius', len(V[s.E[0][0]].map((x, i) => (x + V[s.E[0][1]][i]) / 2))], ['to a face', dot(s.F[0].n, s.F[0].c)]);
  for (let i = 0; i < own.length; i++) for (let j = 0; j < i; j++) if (power(own[i][1] / own[j][1])) out.push(`${own[i][0]} ÷ ${own[j][0]} = Φ^${power(own[i][1] / own[j][1])}`);
  own.slice(1).forEach(([n, x]) => sizes.push([e.id, n, x])); console.log(e.id + (out.length ? '\n  ' + out.join('\n  ') : ': nothing found'));
}
if (!want.length) { console.log('between solids at equal edge'); for (let i = 0; i < sizes.length; i++) for (let j = 0; j < i; j++) { let [a, b] = [sizes[i], sizes[j]], k = a[0] !== b[0] && power(a[2] / b[2]); if (k < 0) [a, b, k] = [b, a, -k]; if (k) console.log(`  ${a[0]}, ${a[1]} ÷ ${b[0]}, ${b[1]} = Φ^${k}`); }
  console.log('along the slides: kinds of edge in a Φ-power ratio at a stop'); for (const p of D.platonic) { const fam = familyOf(solidFor(p, K)); for (const m of Object.keys(ROUTES)) { const r = routeIn(fam, m); r.us.forEach((u, i) => { const f = factsAt(fam, r.pts[i], r.turned ? 'left' : ''), l = Object.values(f.edges).map((x) => x.length).filter((x) => x > 1e-9), hit = l.flatMap((a, x) => l.slice(0, x).map((b) => power(a / b))).filter(Boolean), t = Math.min(u, 1 - u); if (hit.length) console.log(`  ${p.id} ${m} at ${r.keys[i]}: Φ^${hit}`); if (m === 'cut' && t > 0 && t < 0.5 && power((1 - 2 * t) / t)) console.log(`  ${p.id} cut at ${r.keys[i]}: edge split 1 : Φ^${power((1 - 2 * t) / t)} : 1`); else if (m !== 'cut' && u > 0 && u < 1 && power(u / (1 - u))) console.log(`  ${p.id} ${m}: stop ${r.keys[i]} cuts the slide Φ^${power(u / (1 - u))}`); }); } } }
