// validate.mjs · checks the Forms site without a browser: every JSON file parses; every page in data/pages.json has its folder,
// index.html, favicon.svg, og-image.png and card; each page's canonical and og:url name its own address; every local href, src and
// module import in the HTML and JS points to a file that exists; three.js is pinned to one version; no third-party fonts.
// Usage: node tools/validate.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exact, constantsOf } from '../js/archimedean-math.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://sacred-geometry.github.io/forms/', THREE = 'three@0.170.0';
const problems = [], ok = (c, m) => { if (!c) problems.push(m); };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.name.startsWith('.') || e.name === 'node_modules' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(root), rel = (f) => path.relative(root, f).split(path.sep).join('/');

for (const f of files.filter((f) => f.endsWith('.json'))) { try { JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { problems.push(rel(f) + ': ' + e.message); } }

const pages = JSON.parse(fs.readFileSync(path.join(root, 'data/pages.json'), 'utf8')).pages;
for (const p of pages) {
  const dir = path.join(root, p.path);
  for (const n of ['index.html', 'favicon.svg', 'og-image.png']) ok(fs.existsSync(path.join(dir, n)), p.id + ': ' + p.path + n + ' is missing');
  ok(fs.existsSync(path.join(root, p.card)), p.id + ': card ' + p.card + ' is missing');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  ok(html.includes('<link rel="canonical" href="' + SITE + p.path + '">'), p.id + ': canonical should be ' + SITE + p.path);
  ok(html.includes('<meta property="og:url" content="' + SITE + p.path + '">'), p.id + ': og:url should be ' + SITE + p.path);
}

const DOC = { 'js/hub.js': '', 'js/platonic-solids.js': 'platonic-solids', 'js/torus.js': 'torus', 'js/archimedean-solids.js': 'archimedean-solids' };   // add a line for each new page script
const local = (u) => u && !/^(https?:|mailto:|data:|#|javascript:)/.test(u) && !u.startsWith('//');
for (const f of files.filter((f) => /\.(html|js|mjs|css)$/.test(f) && !rel(f).startsWith('tools/'))) {
  const t = fs.readFileSync(f, 'utf8'), base = path.dirname(f), refs = [];
  if (f.endsWith('.html')) for (const m of t.matchAll(/\b(?:href|src)="([^"]+)"/g)) refs.push(m[1]);
  if (/\.m?js$/.test(f)) for (const m of t.matchAll(/^\s*import\s[^'"]*['"](\.[^'"]+)['"]/gm)) refs.push(m[1]);
  // a module's fetch() resolves against the page that loads it: DOC names that page's folder for each script
  for (const m of t.matchAll(/fetch\('([^':]+)'\)/g)) { const doc = DOC[rel(f)]; if (doc !== undefined) refs.push(path.relative(base, path.join(root, doc, m[1].split('?')[0]))); }
  for (const u of refs.filter(local)) {
    const clean = u.split(/[?#]/)[0]; if (!clean) continue;
    const target = path.join(base, clean);
    ok(fs.existsSync(target) && (fs.statSync(target).isFile() || fs.existsSync(path.join(target, 'index.html'))), rel(f) + ': ' + u + ' does not exist');
  }
  for (const m of t.matchAll(/three@([\d.]+)/g)) ok('three@' + m[1] === THREE, rel(f) + ': three.js must be ' + THREE + ', found three@' + m[1]);
  ok(!/fonts\.(googleapis|gstatic)\.com/.test(t), rel(f) + ': no third-party fonts');
}


// the Nine Square golden ruler (data nineSquare.ruler, S12): the numbers recomputed from the exact text to 1e-12 (tools/check-solids.py checks them in SymPy)
{
  const PHI = (1 + Math.sqrt(5)) / 2, phi = PHI - 1;
  const val = (s) => { const e = String(s).replace(/−/g, '-').replace(/\s/g, '').replace(/Φ/g, '(' + PHI + ')').replace(/φ/g, '(' + phi + ')').replace(/√(\d+)/g, (_, n) => 'Math.sqrt(' + n + ')').replace(/²/g, '**2').replace(/(\d|\))(?=Math|\()/g, '$1*'); if (!/^[-+*/().\dMathsqrt e]+$/.test(e)) throw new Error('exact text: ' + s); return Function('return ' + e)(); };
  const D = JSON.parse(fs.readFileSync(path.join(root, 'data/platonic-solids.json'), 'utf8')).nineSquare, R = D.ruler, near = (a, b) => Math.abs(a - b) < 1e-12;
  ok(R && R.marks.length === 3 && R.steps.length === 3 && R.cuts.length >= 1, 'nineSquare.ruler: marks, steps and cuts are missing');
  if (R) {
    ok(R.steps.every((s) => near((val(s.to) - val(s.from)) / 2, val(s.squares))), 'nineSquare.ruler: a step is not half the difference of its marks');
    ok(R.cuts.every((k) => near(val(k.long) / val(k.short), PHI) && near((val(k.at) - val(k.from)) / 2 + (val(k.to) - val(k.at)) / 2, val(k.long) + val(k.short))), 'nineSquare.ruler: a cut is not Φ : 1 or its pieces do not add up');
    ok(['phi2', 'phi', 'one'].every((s) => R.colors[s] && R.colors[s].length === 2), 'nineSquare.ruler: colors need a light and a dark value for phi2, phi and one');
    for (const c of D.cases) ok(c.grids && c.grids[0] && near(val(c.grids[0].layer), val(c.layer)) && c.grids.every((x) => near(10 * x.grid * x.grid / 4 + val(x.layer) ** 2, val(x.radiusSquared))), 'nineSquare.cases ' + (c.model + ' ' + (c.n || c.f)) + ': grids must start with the shown grid and each radiusSquared = 10g²/4 + layer²');
  }
}
// the no-WebGL fallback's table (platonic-solids/index.html, #noGL): one row per step of data/platonic-solids.json, same solid, same exact length, decimal to 3 places
{
  const PHI = (1 + Math.sqrt(5)) / 2, phi = PHI - 1;
  const val = (s) => Function('return ' + String(s).replace(/Φ/g, '(' + PHI + ')').replace(/φ/g, '(' + phi + ')').replace(/√(\d+)/g, (_, n) => 'Math.sqrt(' + n + ')').replace(/²/g, '**2').replace(/³/g, '**3').replace(/\)(\d|Math)/g, ')*$1').replace(/(\d)\(/g, '$1*(').replace(/\)\(/g, ')*('))();
  const steps = JSON.parse(fs.readFileSync(path.join(root, 'data/platonic-solids.json'), 'utf8')).steps;
  const html = fs.readFileSync(path.join(root, 'platonic-solids/index.html'), 'utf8');
  const rows = [...html.matchAll(/<tr><th scope="row">(\d+)<\/th><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([\d.]+)<\/td><\/tr>/g)];
  ok(rows.length === steps.length, 'platonic-solids/index.html: the no-WebGL table has ' + rows.length + ' rows, the data has ' + steps.length + ' steps');
  for (const s of steps) {
    const r = rows.find((m) => +m[1] === s.n), exact = s.edge || s.spike;
    ok(r && r[2] === s.solid && r[3] === (s.spike ? 'spike ' : '') + exact, 'no-WebGL table, step ' + s.n + ': should read ' + s.solid + ', ' + (s.spike ? 'spike ' : '') + exact);
    // the decimal is recomputed from the exact text (a bare "1" is itself)
    let x; try { x = val(exact); } catch (e) { x = NaN; }
    ok(r && Math.abs(x - parseFloat(r[4])) < 5e-4, 'no-WebGL table, step ' + s.n + ': ' + exact + ' is ' + x.toFixed(3) + ', the table says ' + (r && r[4]));
  }
}
// the Archimedean page's fallback table: every solid of the data, its counts, and its volume recomputed from the exact text; and each tour step, golden row and filling points at something that exists
{
  const A = JSON.parse(fs.readFileSync(path.join(root, 'data/archimedean-solids.json'), 'utf8')), K = constantsOf(A), html = fs.readFileSync(path.join(root, 'archimedean-solids/index.html'), 'utf8');
  const rows = [...html.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([\d.]+)<\/td><td>(\d+)<\/td><td>(\d+)<\/td><td>(\d+): ([^<]+)<\/td><td>([\d.]+)<\/td><\/tr>/g)], PN = { 3: 'triangles', 4: 'squares', 5: 'pentagons', 6: 'hexagons', 8: 'octagons', 10: 'decagons' }; ok(rows.length === 13, 'archimedean-solids/index.html: the fallback table has ' + rows.length + ' rows');
  for (const e of A.solids) { const r = rows.find((x) => x[1] === e.name); ok(r && r[2] === e.config && +r[3] === e.corners && +r[4] === e.edges && +r[5] === e.faces.reduce((a, f) => a + f.count, 0) && r[6] === e.faces.map((f) => f.count + ' ' + PN[f.n]).join(', ') && Math.abs(+r[7] - exact(e.volume, K)) < 5.1e-4, 'archimedean-solids/index.html: the row of ' + e.name); }
  const solid = (id) => A.solids.some((e) => e.id === id), any = (id) => solid(id) || A.platonic.some((e) => e.id === id), row = (id) => A.golden.aspects.some((a) => a.id === id), fill = (id) => A.space.fills.some((f) => f.id === id);
  for (const t of A.tour) { const h = t.go.split('&')[0], [m, ...x] = h.split('-'), id = x.join('-'); ok(t.title && t.text && (solid(h) || (m === 'golden' && row(id)) || (m === 'fill' && fill(id)) || (A.routes.some((r) => r.id === m) && A.platonic.some((e) => e.id === id))), 'tour step "' + t.title + '" opens nothing: ' + t.go); }
  for (const a of A.golden.aspects) ok(A.golden.groups.some((g) => g.id === a.group) && (a.solid ? solid(a.solid) : A.routes.some((r) => r.id === a.slide.move)) && (!a.compare || any(a.compare)) && a.title && a.text && a.work, 'golden row ' + a.id);
  ok(Object.keys(A.netEdge).length === 13, 'netEdge: one size for each solid');
}
// the hub's no-JavaScript cards (index.html, noscript; js/hub.js shows them too when data/pages.json does not load): one per live page, with its title
{
  const cards = (fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<noscript>([\s\S]*?)<\/noscript>/) || ['', ''])[1];
  for (const p of pages.filter((x) => x.status === 'live')) ok(cards.includes('href="' + p.path + '"') && cards.includes('<h2>' + p.title + '</h2>'), 'index.html: the noscript cards lack ' + p.title);
}
if (problems.length) { console.log(problems.map((p) => 'FAIL ' + p).join('\n') + '\n' + problems.length + ' problem(s)'); process.exit(1); }
console.log('ok: ' + pages.length + ' page(s), ' + files.length + ' files checked');
