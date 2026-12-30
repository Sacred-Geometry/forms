// check-live.mjs · checks the deployed site (I35): every live page in data/pages.json and every local file it loads is served (HTTP 200),
// and what is served is byte for byte what the checkout holds, so a failed or stale deploy shows up. Run by .github/workflows/check-live.yml
// on every push to main; the local smoke test (tools/smoke.mjs) stays out of CI.
// Usage: node tools/check-live.mjs [--site=https://sacred-geometry.github.io/forms/] [--root=<checkout>] [--tries=4] [--wait=20]
// A mismatch is tried again (--tries, --wait seconds apart) because the Pages CDN can lag a minute behind the deploy.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=').slice(1).join('=') || d;
const SITE = arg('site', 'https://sacred-geometry.github.io/forms/').replace(/\/?$/, '/');
const root = path.resolve(arg('root', path.join(path.dirname(fileURLToPath(import.meta.url)), '..')));
const tries = +arg('tries', 4), wait = +arg('wait', 20);
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));

const pages = JSON.parse(fs.readFileSync(path.join(root, 'data/pages.json'), 'utf8')).pages.filter((p) => p.status === 'live');
const local = (u) => u && !/^(https?:|mailto:|data:|#|javascript:)/.test(u) && !u.startsWith('//');

// the files a page loads: its html, its local href/src, the modules they import, and each fetch('…') of a script (resolved against the page)
function filesOf(pageDir) {
  const seen = new Map();   // repo-relative path -> why
  const add = (rel, why) => { rel = rel.split(path.sep).join('/'); if (!seen.has(rel) && fs.existsSync(path.join(root, rel)) && fs.statSync(path.join(root, rel)).isFile()) { seen.set(rel, why); return true; } return false; };
  const html = path.join(pageDir, 'index.html'); add(html, 'page');
  const htmlText = fs.readFileSync(path.join(root, html), 'utf8');
  const refs = [...htmlText.matchAll(/\b(?:href|src|content)="([^"#?]+)(?:[?#][^"]*)?"/g)].map((m) => m[1]).filter((u) => local(u) && /\.(css|js|svg|png|json|webmanifest)$/.test(u));
  for (const u of refs) add(path.join(pageDir, u), 'linked');
  const queue = [...seen.keys()].filter((f) => f.endsWith('.js'));
  while (queue.length) {
    const f = queue.pop(), t = fs.readFileSync(path.join(root, f), 'utf8');
    for (const m of t.matchAll(/^\s*import\s[^'"]*['"](\.[^'"?]+)/gm)) { const r = path.join(path.dirname(f), m[1]); if (add(r, 'imported')) queue.push(r.split(path.sep).join('/')); }
    for (const m of t.matchAll(/fetch\('([^':?]+)[^']*'/g)) if (local(m[1])) add(path.join(pageDir, m[1]), 'fetched');
    for (const m of t.matchAll(/new URL\('(\.[^'?]+)[^']*', import\.meta\.url\)/g)) add(path.join(path.dirname(f), m[1]), 'fetched');   // a path from the script, not the page
  }
  return seen;
}

async function get(url) {
  const r = await fetch(url, { redirect: 'follow', headers: { 'cache-control': 'no-cache' } });
  return { status: r.status, buf: Buffer.from(await r.arrayBuffer()) };
}

const problems = [];
let checked = 0;
// the hub itself
const targets = new Map([['index.html', 'hub'], ['data/pages.json', 'hub data'], ['js/hub.js', 'hub script']]);
for (const p of pages) for (const [f, why] of filesOf(p.path)) targets.set(f, why);
targets.set('css/viewer3d.css', 'shared'); targets.set('js/viewer3d.js', 'shared'); targets.set('js/polyhedra.js', 'shared');

for (const [rel, why] of [...targets].filter(([f]) => fs.existsSync(path.join(root, f)))) {
  const url = SITE + rel, want = fs.readFileSync(path.join(root, rel));
  let res, msg = '';
  for (let i = 0; i < tries; i++) {
    try { res = await get(url); } catch (e) { res = { status: 0, buf: Buffer.alloc(0) }; msg = e.message; }
    if (res.status === 200 && res.buf.equals(want)) { msg = ''; break; }
    msg = res.status !== 200 ? 'HTTP ' + (res.status || msg) : 'served bytes differ from the checkout (' + res.buf.length + ' vs ' + want.length + ')';
    if (i < tries - 1) await sleep(wait);
  }
  checked++;
  if (msg) problems.push(rel + ' (' + why + '): ' + msg);
}

// the one library: three.js at the pinned version answers from jsDelivr (the pages load it there)
{
  const html = fs.readFileSync(path.join(root, pages[0].path, 'index.html'), 'utf8');
  const m = html.match(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\/build\/three\.module\.js/);
  if (!m) problems.push('three.js: the import map no longer names three@0.170.0/build/three.module.js');
  else { try { const r = await get(m[0]); checked++; if (r.status !== 200) problems.push('three.js: ' + m[0] + ' answered HTTP ' + r.status); } catch (e) { problems.push('three.js: ' + e.message); } }
}

if (problems.length) { console.log(problems.map((p) => 'FAIL ' + p).join('\n') + '\n' + problems.length + ' problem(s) on ' + SITE); process.exit(1); }
console.log('ok: ' + checked + ' files served by ' + SITE + ' match the checkout');
