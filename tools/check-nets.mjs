// Checks the Make it tab's five nets using the page's own code (js/platonic-solids.js), read out of the page and run here:
// the glued pairs number E − F + 1, the net is a tree (F − 1 folds, every face reached once), every boundary edge is in one pair,
// and no glue tab lies over a face or another tab. Edge and corner counts come from data/platonic-solids.json.
// The vector helpers come from js/polyhedra.js, imported as the page imports them.
// Usage: node tools/check-nets.mjs [page.js] [data.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pagePath = process.argv[2] || path.join(root, 'js/platonic-solids.js');
const dataPath = process.argv[3] || path.join(root, 'data/platonic-solids.json');
const html = fs.readFileSync(pagePath, 'utf8'), DATA = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const lines = html.split('\n');
const one = (re) => { const l = lines.filter((x) => re.test(x)); if (l.length !== 1) throw new Error('expected one line for ' + re + ', found ' + l.length); return l[0]; };
const a = lines.findIndex((l) => /^function poly\(/.test(l)), b = lines.findIndex((l) => /^function netParts\(/.test(l));
if (a < 0 || b < a) throw new Error('nets code not found in the page');
const P = await import(pathToFileURL(path.join(root, 'js/polyhedra.js')).href);
const src = [one(/^function dihedralOf\(/), ...lines.slice(a, b)].join('\n');
const page = new Function('DATA', 'EX', 'S0', 'P', 'const { add, sub, mul, dot, cross, len, dist, unit, uniq, rot, PHI, phi, DEG, exactNum, SOLID_NAME, SOLID_S0 } = P;\n' + src + '\nreturn { nets, netPairs, netTabs, convexClear, DIH };')(DATA, { icosa: 0, octa: 0, tetra: 0, cube: 0, dode: 0 }, {}, P);

const key = (p) => Math.round(p[0] * 1e4) + ',' + Math.round(p[1] * 1e4), ek = (p, q) => { const x = key(p), y = key(q); return x < y ? x + '|' + y : y + '|' + x; };
let fails = 0; const bad = (m) => { fails++; console.log('  FAIL ' + m); };
for (const [k, name, P] of page.nets()) {
  const before = fails;
  const solid = { icosa: 'icosahedron', octa: 'octahedron', tetra: 'tetrahedron', cube: 'cube', dodeca: 'dodecahedron' }[k];
  const E = DATA.counts.edges[solid], V = DATA.counts.corners[solid], F = E - V + 2;
  console.log(name + ': E ' + E + ', F ' + F);
  if (P.length !== F) bad('net has ' + P.length + ' faces, expected ' + F);
  // tree: faces are nodes, shared edges are folds
  const map = new Map(); P.forEach((f, i) => f.forEach((p, j) => { const e = ek(p, f[(j + 1) % f.length]); if (!map.has(e)) map.set(e, []); map.get(e).push(i); }));
  const folds = [...map.values()].filter((l) => l.length === 2), over = [...map.values()].filter((l) => l.length > 2);
  if (over.length) bad(over.length + ' edges shared by more than two faces');
  if (folds.length !== F - 1) bad(folds.length + ' fold edges, expected F − 1 = ' + (F - 1));
  const seen = new Set([0]), q = [0]; while (q.length) { const i = q.shift(); for (const l of folds) if (l.includes(i)) { const o = l[0] === i ? l[1] : l[0]; if (!seen.has(o)) { seen.add(o); q.push(o); } } }
  if (seen.size !== F) bad('only ' + seen.size + ' of ' + F + ' faces are joined to the first');
  // glued pairs
  const pairs = page.netPairs(P, page.DIH[k]), boundary = [...map.values()].filter((l) => l.length === 1).length;
  if (pairs.length !== E - F + 1) bad(pairs.length + ' glued pairs, expected E − F + 1 = ' + (E - F + 1));
  if (boundary !== 2 * pairs.length) bad(boundary + ' boundary edges but ' + pairs.length + ' pairs');
  // tabs
  const tabs = page.netTabs(P, page.DIH[k]);
  if (tabs.length !== pairs.length) bad(tabs.length + ' tabs for ' + pairs.length + ' pairs');
  tabs.forEach((t, i) => {
    P.forEach((f, j) => { if (!page.convexClear(t.poly, f)) bad('tab ' + t.n + ' overlaps face ' + j); });
    tabs.forEach((u, j) => { if (j > i && !page.convexClear(t.poly, u.poly)) bad('tab ' + t.n + ' overlaps tab ' + u.n); });
  });
  if (fails === before) console.log('  ok: ' + pairs.length + ' pairs, ' + folds.length + ' folds, ' + tabs.length + ' tabs clear');
}
console.log(fails ? fails + ' failure(s)' : 'all five nets pass');
process.exit(fails ? 1 : 0);
