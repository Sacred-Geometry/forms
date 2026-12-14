// validate.mjs · checks the Forms site without a browser: every JSON file parses; every page in data/pages.json has its folder,
// index.html, favicon.svg, og-image.png and card; each page's canonical and og:url name its own address; every local href, src and
// module import in the HTML and JS points to a file that exists; three.js is pinned to one version; no third-party fonts.
// Usage: node tools/validate.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

const DOC = { 'js/hub.js': '', 'js/platonic-solids.js': 'platonic-solids' };   // add a line for each new page script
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

if (problems.length) { console.log(problems.map((p) => 'FAIL ' + p).join('\n') + '\n' + problems.length + ' problem(s)'); process.exit(1); }
console.log('ok: ' + pages.length + ' page(s), ' + files.length + ' files checked');
