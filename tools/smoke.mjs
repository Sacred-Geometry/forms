#!/usr/bin/env node
// Browser smoke test of the 3D pages. For each page in data/pages.json (or the paths given) at 1280 and 375 px wide:
// the page loads and draws (a WebGL canvas, or the #noGL fallback is not shown), then the tour is stepped with Next,
// one other nest is picked, every Golden row is lit, a color is picked and kept, the cards are closed and opened, the unit is switched, and the Numbers and Make it tabs are opened.
// Any console error, page error or failed request (other than the CDN checks below) fails the run.
//
//   node tools/smoke.mjs [platonic-solids torus archimedean-solids ...]    needs Playwright and Chromium (not run in CI)
//   CHROME=/usr/bin/google-chrome node tools/smoke.mjs     to use another browser binary
//   WIDTH=375 node tools/smoke.mjs     one width only, so the two can run side by side (1280 or 375)
//
// The repo is served from disk with page.route (https://site.test/), so no local server is needed. three.js is
// fetched from jsDelivr, as on the live page.

import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

const hub = JSON.parse(await readFile(join(root, 'data/pages.json'), 'utf8'));
const paths = process.argv.slice(2).length ? process.argv.slice(2) : hub.pages.filter((p) => p.status === 'live').map((p) => p.path.replace(/\/$/, ''));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const problems = [], SIZES = [[1280, 800], [375, 740]].filter(([w]) => !process.env.WIDTH || +process.env.WIDTH === w);

// The Archimedean Solids page's card steps through the 13 solids until its tour is started from the title card.
async function archimedean(p, step, must) {
  const id = () => p.evaluate(() => window.__as.S.id), openTab = async (t) => { if (await p.evaluate(() => document.querySelector('#sheet').classList.contains('off'))) await p.click('#sheetBtn'); await p.click('#tab-' + t); await p.waitForSelector('#pane-' + t + ':not([hidden])'); };
  const opening = () => p.evaluate(() => { history.replaceState(null, '', location.pathname); window.__as.follow(''); window.__as.view('free'); });   // the solid and settings the page opens with
  await step('solids', async () => {
    must((await id()) === 'truncated-tetrahedron', 'the page should open on the truncated tetrahedron');
    const seen = new Set();
    for (let i = 0; i < 13; i++) {
      seen.add(await id());
      must(await p.evaluate(() => { const e = window.__as.D.solids.find((x) => x.id === window.__as.S.id), m = window.__as.model; return m.V.length === e.corners && m.E.length === e.edges && window.__as.faceMeshes.length === e.faces.length && document.querySelector('#cName').textContent === e.name; }), 'the model or the card does not match ' + (await id()));
      await p.click('#tour #next');
    }
    must(seen.size === 13 && (await id()) === 'truncated-tetrahedron', 'Next should pass all 13 and come round');
    await p.click('#tour #back'); must((await id()) === 'snub-dodecahedron', 'Back from the first should reach the last');
  });
  await step('cut slider', async () => {
    const st = () => p.evaluate(() => { const a = window.__as, S = a.S; return { u: S.u, id: S.id, sliding: S.sliding, r: a.shown(), name: document.querySelector('#cName').textContent, read: document.querySelector('#slRead').textContent }; });
    const near = (a, b) => Math.abs(a - b) < 1e-3, drag = (v) => p.$eval('#cutU', (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
    await opening(); must(near((await st()).u, 1 / 3) && !(await st()).sliding, 'the opening solid should sit at its stop, not sliding');
    await drag(0.2); let s = await st(); must(s.sliding && s.id === null && /Partly cut tetrahedron/.test(s.name), 'a drag should start the slide: ' + s.name);
    await drag(0.34); s = await st(); must(s.id === 'truncated-tetrahedron' && /23\/27/.test(s.read), 'a drag near a stop should land on it: ' + s.read);
    for (const f of ['tetrahedron', 'cube', 'octahedron', 'dodecahedron', 'icosahedron']) {
      await p.evaluate((x) => window.__as.startCut(x), f); await p.focus('#cutU'); const names = [(await st()).name];
      for (let i = 0; i < 4; i++) { await p.keyboard.press('PageUp'); names.push((await st()).name); }
      must(near((await st()).u, 1) && new Set(names).size === (f === 'tetrahedron' ? 3 : 5), f + ' stops: ' + names.join(', '));
      must(!/NaN|undefined/.test(await p.textContent('#tour')), f + ': NaN or undefined on the card');
    }
    await p.keyboard.press('Home'); for (let i = 0; i < 40; i++) await p.keyboard.press('ArrowRight'); must((await st()).u > 0.38, 'the arrow keys stick at a stop: ' + (await st()).u);
    await openTab('explore'); await p.click('[data-cut=cube]'); await drag(0.4);
    const held = {}; for (const h of ['edge', 'mid', 'corner', 'start']) { await p.selectOption('#hold2', h); await p.waitForTimeout(900); held[h] = (await st()).r; must((await p.$eval('#hold', (e) => e.value)) === h, 'the two Hold still lists differ'); }
    must(near(held.corner, 2.2) && held.start < 2.2, 'held sizes: ' + JSON.stringify(held));
    await p.check('#corners'); must(await p.evaluate(() => window.__as.cut.pieces.visible), 'the cut corners do not show');
    must((await p.evaluate(() => location.hash)) === '#cut-cube&at=0.4&corners=1', 'slide link: ' + (await p.evaluate(() => location.hash)));
    await openTab('numbers'); must(/Edge left of the cube/.test(await p.textContent('#pane-numbers')) && !/NaN|undefined/.test(await p.textContent('#pane-numbers')), 'the numbers of a slide'); await p.click('#sheetClose');
    await p.evaluate(() => window.__as.slideTo(0.9)); await p.click('#play'); await p.waitForFunction(() => window.__as.S.u === 1 && !window.__as.S.playing, null, { timeout: 15000 });
    await p.evaluate(() => { location.hash = '#cut-dodecahedron&at=0.6&hold=mid'; }); await p.waitForTimeout(100); s = await st(); must(near(s.u, 0.6) && s.sliding && (await p.evaluate(() => window.__as.S.hold)) === 'mid', 'a slide link does not set the page');
    await opening(); s = await st(); must(!s.sliding && s.id === 'truncated-tetrahedron' && (await p.evaluate(() => window.__as.S.hold === 'start' && !window.__as.S.corners && !location.hash)), 'the opening link should leave the slide');
    await p.click('#tour #back');
  });
  await step('expand, cut both, twist and the map', async () => {
    const st = () => p.evaluate(() => { const a = window.__as, S = a.S; return { move: S.move, u: S.u, id: S.id, free: !!S.w, r: a.shown(), m: a.place, name: document.querySelector('#cName').textContent, card: document.querySelector('#tour').textContent, hash: location.hash }; });
    const ends = { cut: [5, 3], expand: [3, 3], both: [3, 3], turn: [3, 3], trim: [3, 2], twist: [3, 3] };
    for (const f of ['tetrahedron', 'cube', 'octahedron', 'dodecahedron', 'icosahedron']) for (const m of Object.keys(ends)) {
      const r = await p.evaluate(([f, m]) => { const a = window.__as, bad = []; a.startCut(f, m); a.slideTo(0); const names = [];
        for (const x of a.route().stops) for (const u of [x.u, Math.min(1, x.u + 0.03)]) { a.slideTo(u); if (u === x.u) names.push(document.querySelector('#cName').textContent); const t = document.querySelector('#tour').textContent, n = +(/(\d+) corners, (\d+) edges, (\d+) faces/.exec(t) || [])[1]; if (/NaN|undefined|Infinity/.test(t)) bad.push('text at ' + u);
          const s = new Set(); const V = a.corners(); for (const v of V) s.add(v.map((q) => Math.round(q * 1e6) + 0).join()); if (s.size !== n) bad.push(s.size + ' corners drawn, ' + n + ' on the card at ' + u.toFixed(3)); }
        return { names, bad }; }, [f, m]);
      must(!r.bad.length, f + ' ' + m + ': ' + r.bad.join('; ')); must(new Set(r.names).size >= ends[m][1] - (f === 'tetrahedron' ? 1 : 0), f + ' ' + m + ' stops: ' + r.names.join(', '));
    }
    await openTab('explore'); await p.click('[data-cut=cube]'); await p.click('[data-move=trim]'); must(/loose name/.test(await p.textContent('#moveText')), 'the rectangle note'); await p.focus('#cutU'); await p.keyboard.press('PageUp'); must(/rectangles, 1 : √2/.test((await st()).card), 'the plain cut should leave rectangles: ' + (await st()).name);
    await p.keyboard.press('PageUp'); must((await st()).id === 'truncated-cuboctahedron', 'the adjusted cut should end on its solid'); await openTab('numbers'); await p.evaluate(() => window.__as.slideTo(0.3)); must(/Edge, cube face to gap/.test(await p.textContent('#pane-numbers')) && !/NaN|undefined/.test(await p.textContent('#pane-numbers')), 'the numbers between stops'); await p.click('#sheetClose');
    // the hands
    await p.evaluate(() => window.__as.startCut('cube', 'turn')); await p.focus('#cutU'); await p.keyboard.press('PageUp'); must((await st()).id === 'snub-cube', 'the twist should stop at the snub cube'); const a = await p.evaluate(() => JSON.stringify(window.__as.corners()[0])); await p.selectOption('[data-hand]', 'right'); must(a !== (await p.evaluate(() => JSON.stringify(window.__as.corners()[0]))) && /hand=right/.test((await st()).hash), 'the other hand');
    // the map: tap, drag, arrow keys, link
    await p.evaluate(() => window.__as.startCut('cube', 'cut')); if (!(await p.isVisible('#map'))) await p.click('#mapBox summary'); await p.evaluate(() => document.querySelector('#map').scrollIntoView({ block: 'center' }));
    const at = async (x, y) => { const b = await p.locator('#map').boundingBox(), k = b.width / 240; return [b.x + x * k, b.y + y * k]; };
    await p.mouse.click(...(await at(120, 116))); await p.waitForFunction(() => window.__as.S.id === 'rhombicuboctahedron', null, { timeout: 15000 }).catch(() => {}); let s = await st(); must(s.id === 'rhombicuboctahedron' && s.move === 'expand', 'a tap on the map: ' + s.name + ' ' + s.move);
    await p.mouse.move(...(await at(44, 116))); await p.mouse.down(); await p.mouse.move(...(await at(70, 110)), { steps: 3 }); await p.mouse.move(...(await at(128, 60)), { steps: 5 }); await p.mouse.up(); s = await st(); must(s.free && /Between the solids/.test(s.name) && /map=/.test(s.hash), 'a drag on the map: ' + s.name + ' ' + s.hash); const link = s.hash;
    await p.focus('#map'); await p.keyboard.press('ArrowLeft'); const n = await st(); must(n.m[0] > s.m[0], 'the arrow keys do not move the point');
    await p.evaluate((h) => { location.hash = h; }, link); await p.waitForTimeout(100); must((await st()).free && Math.abs((await st()).m[1] - s.m[1]) < 1e-3, 'a map link does not set the page');
    await p.click('#map [data-key=snub] text', { force: true }); await p.waitForFunction(() => window.__as.S.id === 'snub-cube', null, { timeout: 15000 }).catch(() => {}); s = await st(); must(s.id === 'snub-cube' && s.move === 'turn', 'the snub mark: ' + s.name);
    await p.focus('#map'); for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowUp'); s = await st(); must(s.move === 'twist' && !s.free, 'with the twist on the point keeps to its lines: ' + s.move);
    await opening(); s = await st(); must(s.id === 'truncated-tetrahedron' && s.move === 'cut' && !s.hash, 'the opening link'); await p.click('#tour #back');
  });
  await step('views and looks', async () => {
    for (const v of ['face', 'corner', 'edge', 'fit', 'free']) { await p.click(`#views [data-v=${v}]`); must((await p.getAttribute(`#views [data-v=${v}]`, 'aria-pressed')) === 'true', v + ' is not pressed'); }
    for (const l of ['solid', 'struts', 'glass']) { await p.selectOption('#style', l); must((await p.evaluate(() => window.__as.faceMeshes.length)) === (l === 'struts' ? 0 : 2), 'look ' + l); }
  });
  await step('colors, unit and numbers', async () => {
    await openTab('explore');
    await p.evaluate(() => { const i = document.querySelector('#colors [data-k="3"] input[type=color]'); i.value = '#112233'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); });
    must(await p.evaluate(() => /112233/.test(localStorage.getItem('forms.archimedean.colors')) && window.__as.faceMeshes[0].material.color.getHexString() === '112233'), 'a picked color is not drawn or not kept');
    await p.click('#sec-unit > summary'); await p.selectOption('#unitSel', 'corner'); await openTab('numbers');
    must(/corner radius = 1/.test(await p.textContent('#pane-numbers')), 'the numbers do not follow the unit');
    must(!/NaN|undefined/.test(await p.textContent('#pane-numbers')), 'NaN or undefined in the numbers');
    await p.click('#sheetClose');
  });
  await step('spheres, dual, mirror image, near miss and compare', async () => {
    const S = () => p.evaluate(() => ({ ...window.__as.S, tags: document.querySelectorAll('#labels .tag').length, layers: window.__as.LY.L.children.length, hash: location.hash })), clean = async (t) => must(!/NaN|undefined/.test(await p.textContent(t)), 'NaN or undefined in ' + t);
    await opening(); await openTab('explore'); for (const x of ['#sec-spheres', '#sec-dual', '#sec-near']) await p.click(x + ' > summary');
    for (const k of ['corner', 'mid', 'in3', 'in6']) await p.check('[data-sph=' + k + ']'); await p.check('#lengths'); let s = await S(); must(s.sph.split(' ').length === 4 && s.tags >= 5 && /labels=1/.test(s.hash), 'spheres and labels: ' + s.sph + ' ' + s.tags);
    await p.click('[data-dual=with]'); must(/Triakis tetrahedron/.test(await p.textContent('#dualText')), 'the dual'); must(await p.isDisabled('[data-pair=side]'), 'the mirror image should wait for a snub');
    await p.evaluate(() => window.__as.pick('snub-cube')); await p.click('[data-pair=side]'); must((await S()).pair === 'side', 'the mirror image'); await clean('#exploreBody');
    await p.$eval('#nearU', (e) => { e.value = 45; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }); s = await S(); must(s.near === 45 && /Elongated/.test(await p.textContent('#cName')), 'the near miss'); await p.click('#nearEnd'); must((await S()).near === null, 'leaving the near miss');
    await p.evaluate(() => window.__as.pick('truncated-tetrahedron')); const n0 = (await S()).layers; await p.check('#tet'); s = await S(); must(s.tet && s.layers > n0 && /tet=1/.test(s.hash) && /edge 3 = 3|edge 3\.000/.test(await p.textContent('#tetText')), 'the tetrahedron: ' + (await p.textContent('#tetText'))); await p.uncheck('#tet'); must(!/tet=/.test((await S()).hash), 'the tetrahedron stays on');
    await openTab('numbers'); for (const id of await p.evaluate(() => window.__as.D.solids.map((e) => e.id))) { await p.evaluate((x) => window.__as.pick(x), id); must(/× \d+° = 720°/.test(await p.textContent('#pane-numbers')) && (await p.$$('#pane-numbers .corner polygon')).length === (await p.evaluate(() => window.__as.D.solids.find((e) => e.id === window.__as.S.id).config.split('.').length)), 'the corner laid flat: ' + id); await clean('#pane-numbers'); }
    await openTab('numbers'); await p.selectOption('#cmp', 'cube'); await p.selectOption('#cmpBy', 'volume'); must(/Roundness/.test(await p.textContent('#pane-numbers')) && (await S()).cmp === 'cube', 'compare'); await clean('#pane-numbers');
  });
  await step('spheres and layers on the slides', async () => {   // at every stop and a little past it: each sphere as large as what is drawn, its dots on it and on the solid; the dual and the tetrahedron the right way round
    const bad = await p.evaluate(() => {
      const a = window.__as, S = a.S, out = [], far = (v) => Math.hypot(...v), TYPES = ['corner', 'mid', 'in3', 'in4', 'in5', 'in6', 'in8', 'in10'], keep = { hold: S.hold, sph: S.sph, dual: S.dual, pair: S.pair, tet: S.tet, labels: S.labels, cmp: S.cmp };
      for (const hold of ['start', 'edge', 'mid', 'corner']) for (const f of ['tetrahedron', 'cube', 'octahedron', 'dodecahedron', 'icosahedron']) for (const m of ['cut', 'expand', 'both', 'turn', 'trim', 'twist']) {
        S.hold = hold; S.sph = TYPES.join(' '); S.dual = 'off'; S.tet = S.labels = false; S.pair = 'off'; S.cmp = ''; a.startCut(f, m);
        for (const st of a.route().stops) for (const u of [st.u, Math.min(1, st.u + 0.07)]) {
          a.slideTo(u); const k = a.scale(), P = a.corners().map((v) => v.map((x) => x * k)), at = [hold, f, m, u.toFixed(2)].join(' '), list = a.LY.radii(), L = a.LY.L.children, balls = L.filter((o) => !o.isInstancedMesh), dots = L.filter((o) => o.isInstancedMesh), e = a.here().f;
          const reach = (d) => Math.max(...P.map((v) => v[0] * d[0] + v[1] * d[1] + v[2] * d[2]));
          if (balls.length !== list.length || dots.length !== list.length) { out.push(at + ': a sphere or its dots are missing'); continue; }
          list.forEach((s, i) => { const r = balls[i].scale.x, w = s.key === 'corner' ? e.corner * k : s.key === 'mid' ? e.nearest * k : r, M = dots[i].instanceMatrix.array; if (Math.abs(r - w) > 1e-6) out.push(at + ' ' + s.key + ': ' + (r / w).toFixed(2) + ' times too large');
            for (let j = 0; j < dots[i].count; j++) { const d = [0, 1, 2].map((q) => M[16 * j + 12 + q]), l = far(d); if (Math.abs(l - r) > 1e-5 || (s.n && Math.abs(reach(d.map((x) => x / l)) - r) > 1e-5)) { out.push(at + ' ' + s.key + ': a dot off the sphere or the face'); break; } } });
          if (hold !== 'start' || !S.id || u !== st.u) continue;
          S.sph = ''; S.dual = 'with'; S.tet = true; a.relayer(); a.LY.L.updateMatrixWorld(true); const joints = []; a.LY.L.traverse((o) => { if (o.isInstancedMesh && (o.count === a.LY.dualFor(S.id).V.length || o.count === 4)) joints.push(o); });
          const spot = (o, j) => { const t = o.matrixWorld.clone(), i = o.matrixWorld.clone(); o.getMatrixAt(j, i); return t.multiply(i).elements.slice(12, 15); }, mid = e.nearest * k;
          // a dual's corner over a face: radius times the face's distance is the edge sphere's radius squared. The tetrahedron's corner: three times as far out as the face across from it
          const ball = joints.filter((o) => o.geometry.type === 'SphereGeometry' || o.geometry === a.V.BALL); if (ball.length < 2) out.push(at + ': the dual or the tetrahedron is missing');
          ball.forEach((o) => { for (let j = 0; j < o.count; j++) { const q = spot(o, j), l = far(q), n = q.map((x) => x / l), tet = o === ball[ball.length - 1]; if (Math.abs(tet ? reach(n.map((x) => -x)) * 3 - l : reach(n) * l - mid * mid) > 1e-4) { out.push(at + ': the ' + (tet ? 'tetrahedron' : 'dual') + ' does not fit the solid'); break; } } });
          S.sph = TYPES.join(' '); S.dual = 'off'; S.tet = false;
        }
      }
      Object.assign(S, keep); a.relayer(); return out;
    });
    must(!bad.length, bad.length + ' misfits, such as ' + bad.slice(0, 4).join('; '));
  });
  await step('golden rows', async () => {
    await opening();
    for (const g of await p.evaluate(() => window.__as.D.golden.aspects.map((a) => a.id))) { await openTab('golden'); await p.click('[data-g="' + g + '"]'); await p.waitForFunction(() => document.querySelector('#labels .tag'), null, { timeout: 5000 }).catch(() => {});   // labels come with the next frame
      const s = await p.evaluate(() => ({ gold: window.__as.S.gold, tags: document.querySelectorAll('#labels .tag').length, card: document.querySelector('#cGoldT').textContent, hash: location.hash })); must(s.gold === g && s.tags >= 2 && s.card && s.hash === '#golden-' + g, 'golden row ' + g + ': ' + JSON.stringify(s)); }
    // the golden lines take a picked color, live, and the text drops the old color's name; ↺ brings both back
    await openTab('golden'); await p.click('[data-g="twist-rect"]'); await openTab('golden'); await p.click('#goldColors');
    const guide = () => p.evaluate(() => { let n = ''; window.__as.LY.L.traverse((o) => { if (o.material && o.material.userData.kind === 'mid') n = '#' + o.material.color.getHexString(); }); return n + ',' + document.querySelector('#cGoldT .gw').textContent; });
    must(await guide() === '#2f78c4,blue', 'the guide lines should start blue: ' + await guide());
    await p.evaluate(() => { const i = document.querySelector('#colors [data-k="gMid"] input[type=color]'); i.value = '#0a7f3f'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); });
    must(await guide() === '#0a7f3f,', 'a picked line color is not drawn: ' + await guide());
    await p.click('#colors [data-k="gMid"] .creset'); must(await guide() === '#2f78c4,blue', '↺ does not bring the line color back: ' + await guide());
    await p.evaluate(() => window.__as.clearGold()); must(await p.evaluate(() => !window.__as.S.gold && !window.__as.S.cmp && !document.querySelectorAll('#labels .tag').length), 'clearing a row should put the settings back');
  });
  await step('clear the highlight', async () => {   // every row leaves its solid, hand, slide place and view, without the row's drawing
    must(!(await p.$('.resetTo')), 'Reset is still on the page');
    const st = () => p.evaluate(() => { const S = window.__as.S; return { gold: S.gold, keep: [S.id, S.from, S.move, S.u, S.sliding, S.hand, JSON.stringify(window.__as.corners()[0])].join('|'), off: document.querySelector('#title .clearHi').getAttribute('aria-disabled') }; });
    for (const g of await p.evaluate(() => window.__as.D.golden.aspects.map((a) => a.id))) {
      await openTab('golden'); await p.click('[data-g="' + g + '"]'); if (await p.evaluate(() => !document.querySelector('#sheet').classList.contains('off'))) await p.click('#sheetClose');
      const a = await st(); must(a.gold === g && a.off === 'false', 'the button should be on for ' + g); await p.click('#title .clearHi'); await p.waitForTimeout(30); const b = await st();
      must(!b.gold && b.off === 'true' && a.keep === b.keep && !(await p.$$('#labels .gtag')).length && !/golden/.test(await p.evaluate(() => location.hash)), 'Clear the highlight after ' + g + ': ' + JSON.stringify([a, b]));
    }
    await p.evaluate(() => { location.hash = '#golden-tribonacci'; }); await p.waitForTimeout(100); await p.click('#titleMin'); await p.click('#titleBar .clearHi'); must((await st()).keep.startsWith('snub-cube'), 'Clear the highlight on the closed bar'); await p.click('#titleShow');
  });
  await step('rows that moved', async () => {   // four Golden rows went to the Platonic Solids page: an old link opens them there
    const from = p.url().split('#')[0]; await p.evaluate(() => { location.hash = '#golden-tet-cuts'; });
    await p.waitForFunction(() => window.__ps && window.__ps.S.gold === 'tet-cuts', null, { timeout: 20000 });
    await p.goto(from, { waitUntil: 'load' }); await p.waitForFunction(() => window.__as && document.querySelector('#loader.done'), null, { timeout: 20000 });
  });
  await step('filling space', async () => {
    for (const f of await p.evaluate(() => window.__as.D.space.fills.map((x) => x.id))) { await openTab('space'); await p.click('[data-fill="' + f + '"]'); const s = await p.evaluate(() => ({ fill: window.__as.S.fill, n: window.__as.SP.count(), t: document.querySelector('#tour').textContent })); must(s.fill === f && s.n > 7 && !/NaN|undefined/.test(s.t), 'fill ' + f + ' ' + s.n); }
    await openTab('space'); await p.click('[data-size="2"]'); await p.$eval('#gap', (e) => { e.value = 0.3; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }); must(/size=2&gap=0.3/.test(await p.evaluate(() => location.hash)), 'the block link'); await p.click('#fillEnd'); must((await p.evaluate(() => window.__as.S.fill)) === '', 'leaving the block');
  });
  await step('nets, STL and image', async () => {
    await openTab('make'); for (const id of ['truncated-tetrahedron', 'snub-cube', 'truncated-icosahedron']) { await p.selectOption('#netSolid', id); must((await p.$$('#pane-make .net svg')).length > 0, 'no net for ' + id); }
    await p.selectOption('#netCorners', 'icosahedron'); must(/A corner of the icosahedron/.test(await p.textContent('#pane-make')), 'the cut-off corners'); await p.evaluate(() => window.__as.MK.sheet()); must((await p.$$('#print-sheet svg')).length > 13, 'the print sheet');
    for (const st of ['struts', 'solid']) { await p.selectOption('#pStyle', st); const [d] = await Promise.all([p.waitForEvent('download'), p.click('#dlStl')]); must(/truncated-icosahedron\.stl/.test(d.suggestedFilename()), 'STL name ' + d.suggestedFilename()); }
    const [d2] = await Promise.all([p.waitForEvent('download'), p.click('#netDl')]); must(/\.svg$/.test(d2.suggestedFilename()), 'SVG download');
    await p.click('#snap'); must(await p.evaluate(() => { const c = window.__as.MK.snapshot(), g = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < g.length; i += 404) s.add(g[i] + ',' + g[i + 1] + ',' + g[i + 2]); return s.size > 50; }), 'the screenshot is blank');
    must(!/NaN|undefined/.test(await p.textContent('#pane-make')), 'NaN or undefined on the Make tab'); await p.click('#sheetClose');
  });
  await step('tour', async () => {
    await opening(); await p.click('#tourGo'); const n = await p.evaluate(() => window.__as.D.tour.length);
    for (let i = 0; i < n; i++) { const s = await p.evaluate(() => ({ i: window.__as.S.tour, t: document.querySelector('#tTitle').textContent, hash: location.hash })); must(s.i === i && s.t && s.hash === '#tour-' + (i + 1), 'tour step ' + (i + 1) + ': ' + JSON.stringify(s)); await p.click('#tour #next'); }
    must((await p.evaluate(() => window.__as.S.tour)) === -1 && (await p.isVisible('#tourGo')), 'the tour should end'); await p.evaluate(() => { location.hash = '#tour-5'; }); await p.waitForTimeout(100); must((await p.evaluate(() => window.__as.S.id)) === 'truncated-icosahedron', 'a tour link'); await p.click('#tEnd'); await p.evaluate(() => { window.__as.pick('snub-dodecahedron'); window.__as.S.unit = 'corner'; window.__as.relayer(); });
  });
  await step('links', async () => {
    await p.selectOption('#style', 'solid');
    must((await p.evaluate(() => location.hash)) === '#snub-dodecahedron&unit=corner&look=solid', 'link: ' + (await p.evaluate(() => location.hash)));
    await opening();
    must(await p.evaluate(() => { const S = window.__as.S; return S.id === 'truncated-tetrahedron' && S.look === 'glass' && S.unit === 'edge' && S.center && !location.hash && window.__as.CUST[3] === '#112233'; }), 'the opening link should bring back the opening settings and keep the colors');
    await p.evaluate(() => { location.hash = '#snub-cube&look=struts&center=0'; }); await p.waitForTimeout(100);
    must(await p.evaluate(() => { const S = window.__as.S; return S.id === 'snub-cube' && S.look === 'struts' && !S.center; }), 'a link does not set the page');
    must(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page scrolls sideways');
  });
  await step('leaving the tour, links and an oversized net', async () => {
    const st = () => p.evaluate(() => ({ tour: window.__as.S.tour, gold: window.__as.S.gold, unit: window.__as.S.unit, center: window.__as.S.center, look: window.__as.S.look, u: window.__as.S.u, card: document.body.classList.contains('touring'), hash: location.hash })), go = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(100); }; let s; await opening();
    await p.evaluate(() => window.__as.tourTo(4)); await p.selectOption('#solidSel', 'snub-cube'); s = await st(); must(s.tour === -1 && !s.card && s.hash === '#snub-cube', 'picking a solid should end the tour: ' + JSON.stringify(s));
    await p.evaluate(() => window.__as.tourTo(1)); must((await st()).hash === '#tour-2', 'the link of a tour step'); await p.$eval('#cutU', (e) => { e.value = 0.1; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })); }); s = await st(); must(s.tour === 1 && s.hash === '#cut-tetrahedron&at=0.1&corners=1', 'the link should follow a slide made during the tour: ' + s.hash);
    await p.evaluate(() => window.__as.tourTo(14)); must(!(await p.isVisible('#play')), 'Play shows beside the near miss, which has no slider');
    await go('golden-radius&unit=corner&center=0'); await p.evaluate(() => window.__as.setLook('solid')); s = await st(); must(s.hash === '#golden-radius&unit=corner&look=solid&center=0', 'a Golden link loses settings: ' + s.hash);
    await go('tour-3&look=struts&unit=mid'); s = await st(); must(s.tour === 2 && s.look === 'struts' && s.unit === 'mid' && s.hash === '#tour-3&unit=mid&look=struts', 'a tour link loses settings: ' + JSON.stringify(s));
    await opening(); const big = await p.evaluate(() => { const K = window.__as.MK; K.M.cm = 20; K.sheet(); const t = document.querySelector('#print-sheet').textContent; K.M.cm = 0; return t; }); must(/larger than a page/.test(big), 'an edge too long for a page breaks the print sheet');
    const over = await p.evaluate(() => { const R = (q) => document.querySelector(q).getBoundingClientRect(), a = R('#tourMin'), b = R('#move'); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }); must(!over, 'the close button covers the Move list');
  });
}

for (const path of paths) {
  for (const [w, h] of SIZES) {
    const label = `${path} at ${w}px`;
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    const bad = (m) => problems.push(`${label}: ${m}`);
    p.on('pageerror', (e) => bad(`page error: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error') bad(`console error: ${m.text()}`); });
    p.on('requestfailed', (r) => bad(`request failed: ${r.url()} (${r.failure()?.errorText})`));
    await p.route('https://site.test/**', (r) => {
      let u = decodeURIComponent(new URL(r.request().url()).pathname);
      if (u.endsWith('/')) u += 'index.html';
      const f = join(root, u);
      if (!existsSync(f)) return r.fulfill({ status: 404, body: '' });
      return readFile(f).then((body) => r.fulfill({ body, contentType: TYPES[extname(f)] || 'application/octet-stream' }));
    });
    const step = async (what, fn) => { try { await fn(); } catch (e) { bad(`${what}: ${e.message.split('\n')[0]}`); } };

    await step('load', async () => {
      await p.goto(`https://site.test/${path}/`, { waitUntil: 'load' });
      await p.waitForSelector('#view canvas, #view', { timeout: 20000 });
      await p.waitForSelector(path === 'archimedean-solids' ? '#tour #next' : '#tour #start', { timeout: 20000 });
      if (await p.isVisible('#noGL')) throw new Error('#noGL fallback is showing (no WebGL)');
      await p.waitForSelector('#loader.done', { state: 'attached', timeout: 20000 }); // the loader fades out once the model is built
      if (!(await p.$('#view canvas'))) throw new Error('no canvas');
    });

    await step('no data', async () => {   // the data file missing: the reason and Try again, on the still page; Platonic Solids keeps its model, with numbers built in
      const q = await browser.newPage({ viewport: { width: w, height: h } }), errs = [], keeps = path === 'platonic-solids'; q.on('pageerror', (e) => errs.push(e.message));
      await q.route('https://site.test/**', (r) => { let u = decodeURIComponent(new URL(r.request().url()).pathname); if (u.endsWith('/')) u += 'index.html'; const f = join(root, u); return u.endsWith('/data/' + path + '.json') || !existsSync(f) ? r.fulfill({ status: 404, body: '' }) : readFile(f).then((body) => r.fulfill({ body, contentType: TYPES[extname(f)] || 'application/octet-stream' })); });
      await q.goto('https://site.test/' + path + '/'); await q.waitForSelector('#dataNote', { state: 'visible', timeout: 20000 }); const t = await q.textContent('#dataNote'), still = await q.isVisible('#noGL img');
      if (!/server answered 404/.test(t) || !(await q.isVisible('#dataRetry')) || still === keeps) throw new Error('without its data: ' + t);
      if (path === 'archimedean-solids' && (await q.$$('#noGL tbody tr')).length !== 13) throw new Error('the still table should list the 13');
      if (still && (await q.evaluate(() => { const n = document.querySelector('#noGL'); return n.scrollWidth > n.clientWidth; }))) throw new Error('the still page scrolls sideways');
      if (keeps) { await q.click('#tour #start'); for (let i = 0; i < 9 && (await q.$('#tour #next')); i++) await q.click('#tour #next'); await q.click('#sheetBtn'); for (const k of ['numbers', 'make']) await q.click('#tab-' + k); if (/NaN|undefined/.test(await q.textContent('#sheet'))) throw new Error('NaN or undefined without the data'); }
      if (errs.length) throw new Error('page errors without the data: ' + errs.join('; ')); await Promise.all([q.waitForEvent('load'), q.evaluate(() => document.querySelector('#dataRetry').click())]); await q.close();
    });
    if (path === 'archimedean-solids') { await archimedean(p, step, (c, m) => { if (!c) throw new Error(m); }); await p.close(); continue; }
    await step('tour', async () => {
      const text = () => p.textContent('#tour');
      await p.click('#tour #start'); // the opening card, then step 1
      await p.waitForSelector('#tour #next');
      const seen = new Set([await text()]);
      for (let k = 0; k < 30; k++) {
        const next = await p.$('#tour #next');
        if (!next || /Show all|Explore/.test(await next.textContent())) break;
        await next.click();
        await p.waitForTimeout(40);
        seen.add(await text());
      }
      if (seen.size < 3) throw new Error(`the tour card changed only ${seen.size} times`);
    });

    // On a phone the side panel covers the page; open it to reach the controls.
    const torus = path === 'torus';
    const openSheet = async (tab) => {
      if (!(await p.isVisible('#sheet'))) await p.click('#sheetBtn');
      await p.click(`#tab-${tab}`);
      await p.waitForSelector(`#pane-${tab}:not([hidden])`);
    };

    await step('nest', async () => {
      if (torus) return;
      await openSheet('explore');
      const btns = await p.$$('#nests button[data-n]');
      const other = (await Promise.all(btns.map(async (b) => ((await b.getAttribute('aria-pressed')) === 'false' ? b : null)))).find(Boolean);
      if (!other) throw new Error('no second nest');
      await other.click();
      await p.waitForTimeout(150);
      if ((await other.getAttribute('aria-pressed')) !== 'true') throw new Error('nest button did not become pressed');
    });

    // Every Golden row (and each of its cuts) must leave the camera at a finite place: a line through the center once gave it NaN and the model vanished until a refresh.
    await step('golden rows', async () => {
      if (torus) return;
      if (!(await p.$('#tab-golden')) || !(await p.evaluate(() => !!window.__ps))) return;
      const reopen = async () => { if (await p.$eval('#sheet', (e) => e.classList.contains('off'))) await p.click('#sheetBtn'); await p.click('#tab-golden'); };   // on a phone a row closes the sheet (it slides off, so it still counts as visible)
      await reopen();
      const ids = await p.$$eval('.gold-row', (b) => b.map((x) => x.dataset.g));
      if (ids.length < 10) throw new Error(`only ${ids.length} Golden rows`);
      for (const id of ids) {
        await reopen();
        await p.click(`.gold-row[data-g="${id}"]`);
        const cuts = await p.evaluate((i) => { const a = window.__ps.GOLD.aspects.find((x) => x.id === i); return a && a.cuts ? a.cuts.length : 1; }, id);
        for (let c = 0; c < cuts; c++) {
          if (c) await p.evaluate(([i, k]) => window.__ps.selectGold(i, k, { focus: false }), [id, c]);
          await p.waitForTimeout(30);
          const ok = await p.evaluate(() => { const c = window.__ps.camera.position; return Number.isFinite(c.x + c.y + c.z) && c.length() > 0; });
          if (!ok) throw new Error(`Golden row ${id}, cut ${c + 1}: the camera is not at a finite place`);
        }
      }
      // a golden figure: labels of its own only, and its construction lines take a picked color, in the drawing and in the text
      await p.evaluate(() => window.__ps.selectGold('tet-cuts', 0, { focus: false })); await p.waitForTimeout(60);
      const fig = () => p.evaluate(() => [...document.querySelectorAll('#labels .tag')].filter((t) => t.style.display !== 'none').map((t) => t.textContent).sort().join(' ') + ' | ' + window.__ps.GC.extra + ' | ' + /purple/.test(document.querySelector('#tour').textContent));
      const f0 = await fig(); if (!/^1 1 φ φ φ² \| #\w+ \| true$/.test(f0)) throw new Error('the golden figure: ' + f0);
      await p.evaluate(() => { window.__ps.CUST.hi.extra = '#0a7f3f'; window.__ps.recolor(); window.__ps.selectGold('tet-cuts', 0, { force: true, focus: false }); });
      const f1 = await fig(); if (f1.split(' | ')[1] === f0.split(' | ')[1] || !f1.endsWith('false')) throw new Error('a picked construction color is not used: ' + f1);
      await p.evaluate(() => { delete window.__ps.CUST.hi.extra; window.__ps.recolor(); });
      // every row, picked straight after another, shows its own drawing only; Clear the highlight takes it all away, on every row
      const left = () => p.evaluate(() => { const P = window.__ps; return [P.goldGroup.children.length, P.S.gold, document.querySelectorAll('#labels .gtag').length, document.querySelector('.clearHi').getAttribute('aria-disabled'), document.querySelectorAll('.gold-row[aria-pressed="true"]').length].join(); });
      for (const id of ids) {
        await p.evaluate(() => window.__ps.selectGold('tet-cuts', 0, { force: true, focus: false })); await reopen();
        if (id === 'tet-cuts') await p.evaluate(() => window.__ps.selectGold('duals', 0, { focus: false }));
        await p.click(`.gold-row[data-g="${id}"]`); await p.waitForTimeout(30); const one = await left();
        await p.evaluate(() => window.__ps.clearHighlight()); await p.evaluate((i) => window.__ps.selectGold(i, 0, { focus: false }), id); await p.waitForTimeout(30); const alone = await left();
        if (one !== alone || +one.split(',')[0] < 2 || !one.includes(id)) throw new Error(`Golden row ${id} after another row draws ${one}, alone ${alone}`);
        await p.evaluate(() => document.querySelector('#title .clearHi').click()); await p.waitForTimeout(30);
        if ((await left()) !== '0,,0,true,0') throw new Error(`Clear the highlight after ${id} leaves ${await left()}`);
      }
      await p.evaluate(() => window.__ps.setPreset('golden'));
    });

    // Colors and cards: a picked layer color and a picked Φ color reach the model and survive a reload; the title and info cards close and open on their own, and Clear the highlight works from the bar.
    await step('colors and cards', async () => {
      if (torus) return;
      if (!(await p.$('#colorEdit'))) return;
      const pick = (sel, v) => p.$eval(sel, (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
      const must = (ok, m) => { if (!ok) throw new Error(m); };
      await p.evaluate(() => { window.__ps.setPreset('golden'); window.__ps.selectGold('octahedron-edge', 0, { force: true, focus: false }); });
      if (!(await p.$eval('#sheet', (e) => e.classList.contains('off')))) await p.click('#sheetClose');
      await p.waitForTimeout(450);
      await p.click('#titleMin');
      must((await p.isVisible('#titleShow')) && (await p.isVisible('#tour')), 'closing the title must leave its bar and the info card');
      await p.click('#tourMin');
      must((await p.isVisible('#tourShow')) && !(await p.isVisible('#tour')), 'the info card did not close');
      const sph = () => p.evaluate(() => ['sphR', 'sphM', 'sphI'].map((k) => +window.__ps.S[k]).join('') + '|' + ['#spheres', '#barSph'].map((s) => document.querySelector(s).getAttribute('aria-pressed')).join() + '|' + !document.querySelector('#barOpts').hidden);
      const seen = [await sph()];
      for (const s of ['#barSph', '[data-sph=sphR]', '[data-sph=sphI]', '[data-sph=sphM]', '#barSph', '#barSph', '#barSph']) { await p.click(`#tourBar ${s}`); seen.push(await sph()); }
      must(seen.join(' ') === '000|false,false|false 101|true,true|true 001|true,true|true 000|true,true|true 010|true,true|true 000|false,false|false 010|true,true|true 000|false,false|false', `the sphere checker on the closed info card: ${seen.join(' ')}`);
      await p.click('#titleBar .clearHi');
      must(await p.evaluate(() => window.__ps.S.gold === null), 'Clear the highlight left it on');
      // a tick per layer: follow the tour, then picked layers, the box folded and open again; every layer's outside sphere is an exact length
      await p.evaluate(() => { window.__ps.go(-1); document.querySelector('#barSph').click(); });
      const lit = () => p.$$eval('#barLayers [data-sl]', (c) => c.filter((x) => x.checked).map((x) => x.dataset.sl).join());
      must((await lit()) === 'dod1', `following the tour checks ${await lit()}, not dod1`);
      await p.click('#barLayers [data-sl=cube]'); await p.click('#barLayers [data-sl=ssd]'); await p.click('#barLayers [data-sl=dod1]');
      must((await lit()) === 'cube,ssd' && !(await p.isChecked('#barLayers [data-follow]')), `picked layers: ${await lit()}`);
      await p.click('#barFold'); must(!(await p.isVisible('#barOpts')) && (await p.evaluate(() => window.__ps.spheresOn())), 'folding must hide the options and keep the spheres');
      await p.click('#barFold'); await p.click('#barLayers [data-follow]');
      must((await lit()) === 'dod1', 'Follow the tour did not come back');
      const bad2 = await p.evaluate(() => window.__ps.checkLayers().filter((L) => { const f = window.__ps.layerFacts(L)[0]; return !f.exact || Math.abs(f.claim - f.r) > 1e-9; }).map((L) => L.key).join());
      must(!bad2, `no exact outside sphere for ${bad2}`);
      await p.click('#barSph');
      await p.click('#tourShow'); await p.click('#titleShow');
      must((await p.isVisible('#tour')) && (await p.isVisible('#title')), 'the cards did not open again');
      await p.evaluate(() => { document.querySelector('#colorEdit').click(); });
      const rows = await p.$$eval('#layers .crow', (r) => r.length);
      must(rows >= 9, `only ${rows} color rows`);
      await pick('#layers .crow:has([data-l="ico1"]) input[type=color]', '#0a7f3f'); await pick('#hiColors .crow input[type=color]', '#0050ff');
      const on = () => p.evaluate(() => [window.__ps.LAYERS.get('ico1').color, window.__ps.CUST.hi.phi, ['light', 'dark'].every((m) => { document.documentElement.dataset.theme = m; const ok = ['#ffffff', '#000000', '#ffff00', '#00007f'].every((c) => { const t = window.__ps, f = t.minRatio(t.rgbOf(t.tone(c))), d = t.minRatio(t.rgbOf(t.dimTone(c, 0.6))); return f > 3.9 && d > 3.4 && d < 4.4; }); delete document.documentElement.dataset.theme; return ok; })].join());
      must((await on()) === '#0a7f3f,#0050ff,true', `picked colors or their contrast are off: ${await on()}`);
      await p.reload({ waitUntil: 'load' }); await p.waitForSelector('#loader.done', { state: 'attached', timeout: 20000 });
      must((await on()).startsWith('#0a7f3f,#0050ff'), 'the colors were not kept');
      await p.evaluate(() => { document.querySelector('#colorEdit').click(); document.querySelector('#colorReset').click(); document.querySelector('#hiReset').click(); });
      must(await p.evaluate(() => !window.__ps.CUST.hi.phi && window.__ps.LAYERS.get('ico1').color === '#2f78c4'), 'reset did not bring the defaults back');
    });

    await step('unit', async () => {
      if (torus) return;
      await openSheet('explore');
      const before = await p.inputValue('#unitSel');
      const vals = await p.$$eval('#unitSel option', (o) => o.map((x) => x.value));
      const to = vals.find((v) => v !== before);
      if (!to) throw new Error('only one unit');
      await p.selectOption('#unitSel', to);
      await p.waitForTimeout(100);
      if ((await p.inputValue('#unitSel')) !== to) throw new Error('unit did not change');
    });

    // Keyboard: with the model focused the arrow keys turn it and + zooms, and the tour stays put; elsewhere they step the tour; between tabs they move the tab only.
    await step('keyboard', async () => {
      const must = (ok, m) => { if (!ok) throw new Error(m); };
      const T = torus ? '__to' : '__ps', at = () => p.evaluate((t) => window[t].S.i, T);
      const cam = () => p.evaluate((t) => window[t].camera.position.toArray(), T), len = (v) => Math.hypot(...v);
      if (!torus) await p.evaluate(() => window.__ps.setPreset('golden'));
      await p.evaluate((t) => window[t].go(1), T);
      if (await p.evaluate(() => document.querySelector('#spin').getAttribute('aria-pressed') === 'true')) await p.$eval('#spin', (b) => b.click());
      await p.waitForTimeout(1400);
      await p.focus('#view'); const a = await cam(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(60); const b = await cam();
      const turn = Math.acos((a[0] * b[0] + a[2] * b[2]) / Math.hypot(a[0], a[2]) / Math.hypot(b[0], b[2])) * 180 / Math.PI;
      must(Math.abs(turn - 5) < 0.5 && Math.abs(len(a) - len(b)) < 1e-6 && (await at()) === 1, `ArrowRight on the model turned it ${turn.toFixed(2)} degrees, tour step ${await at()}`);
      await p.keyboard.press('+'); await p.waitForTimeout(60); must(len(await cam()) < len(b), '+ did not zoom in');
      await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('ArrowRight'); must((await at()) === 2, 'ArrowRight did not step the tour');
      await openSheet('explore'); await p.focus('#tab-explore'); await p.keyboard.press('ArrowRight');
      must((await at()) === 2 && (await p.getAttribute('#tab-golden', 'aria-selected')) === 'true', 'ArrowRight on a tab must move the tab and leave the tour alone');
      await openSheet('explore');
    });

    // Odd links: a name every JavaScript object has (constructor) once opened as a nest and broke the page.
    await step('odd nest links', async () => {
      if (torus) return;
      await p.evaluate(() => window.__ps.go(-1));
      for (const h of ['#constructor', '#toString', '#__proto__', '#unit=constructor', '#nonsense']) {
        await p.evaluate((h) => { location.hash = h; }, h); await p.waitForTimeout(100);
        if (!(await p.evaluate(() => window.__ps.S.preset === 'golden' && document.querySelector('#tour #start')))) throw new Error(`${h} did not open the golden nest`);
      }
    });

    // Torus: the slider and golden chips change the shape, a knot and a dual torus build, the cut and style switch, and the four tabs fill.
    if (torus) {
      await step('torus controls', async () => {
        const must = (ok, m) => { if (!ok) throw new Error(m); };
        must(await p.evaluate(() => !!window.__to && window.__to.D.golden.length > 3), 'window.__to or its data is missing');
        await p.evaluate(() => { window.__to.setK(1.5); });
        must(await p.evaluate(() => window.__to.S.k === 1.5), 'setK did not set k');
        for (const g of await p.evaluate(() => window.__to.D.golden.map((x) => x.id))) {
          await p.evaluate((i) => window.__to.selectGolden(i), g);
          const ok = await p.evaluate(() => { const c = window.__to.S.k; return Number.isFinite(c) && c > 0; });
          must(ok, `golden torus ${g}: k is not a finite number`);
        }
        for (let i = 0; i < await p.evaluate(() => window.__to.D.steps.length); i++) { await p.evaluate((n) => window.__to.go(n), i); await p.waitForTimeout(30); }
        await p.evaluate(() => window.__to.go(-1));
        await openSheet('explore');
        await p.selectOption('#cutSel', 'half'); await p.selectOption('#cutSel', 'quarter'); await p.selectOption('#cutSel', 'none');
        for (const v of ['solid', 'lines', 'glass']) await p.selectOption('#style', v);
        for (const v of ['top', 'side', 'fit', 'free']) await p.$eval(`#views [data-v=${v}]`, (b) => b.click());
      });
      // Reset, on the title card and under Open title once the card is closed, brings back the default golden torus (R : r = Φ) from a dual, knot and cut view
      await step('torus reset', async () => {
        const must = (ok, m) => { if (!ok) throw new Error(m); };
        const dflt = () => p.evaluate(() => { const S = window.__to.S; return Math.abs(S.k - (1 + Math.sqrt(5)) / 2) < 1e-12 && S.i === -1 && !S.dual && S.cut === 'none' && S.style === 'glass' && !S.show.has('knot') && !location.hash && document.querySelector('#cutSel').value === 'none'; });
        const mess = () => p.evaluate(() => { window.__to.go(6); window.__to.setK(0.8); document.querySelector('#cutSel').value = 'half'; document.querySelector('#cutSel').dispatchEvent(new Event('change')); document.querySelector('#style').value = 'lines'; document.querySelector('#style').dispatchEvent(new Event('change')); window.__to.S.dual = 'double'; window.__to.build(); });
        const wasOpen = !(await p.$eval('#sheet', (e) => e.classList.contains('off')));
        if (wasOpen) await p.click('#sheetClose');
        await p.waitForTimeout(450);
        await mess(); await p.click('#title .resetTo'); await p.waitForTimeout(100);
        must(await dflt(), 'Reset on the title card did not bring back the default torus');
        await p.click('#titleMin');
        const [a, b] = await p.$$eval('#titleBar button', (bs) => bs.map((x) => x.getBoundingClientRect().top));
        must(b > a, 'Reset must sit under Open title on the closed title bar');
        await mess(); await p.click('#titleBar .resetTo'); await p.waitForTimeout(100);
        must(await dflt(), 'Reset on the closed title bar did not bring back the default torus');
        await p.click('#titleShow');
        if (wasOpen) { await p.click('#sheetBtn'); await p.waitForTimeout(450); }
      });
      // Knot colors: a picked color reaches the knot, a link gets a row a ring, and ↺ brings the default back
      await step('torus knot colors', async () => {
        const must = (ok, m) => { if (!ok) throw new Error(m); };
        await p.evaluate(() => { const t = window.__to; t.go(-1); t.setCustomKnot(2, 4, false); });
        if (await p.$eval('#sheet', (e) => e.classList.contains('off'))) await p.click('#sheetBtn');
        await p.click('#tab-knots');
        const col = () => p.evaluate(() => window.__to.O.getObjectByName('knot').children.filter((m) => m.isMesh && m.userData.draw).map((m) => '#' + m.material.color.getHexString()).join());
        must((await p.$$('#knotColors .crow')).length === 6, 'a link of two rings needs two ring rows and four more');
        await p.$eval('#knotColors .crow:nth-child(2) .hex', (e) => { e.value = '#00aa55'; e.dispatchEvent(new Event('change')); });
        await p.waitForTimeout(150);
        must((await col()) === '#c0392b,#00aa55', `ring 2 did not take the picked color: ${await col()}`);
        await p.$eval('#knotColors .crow:nth-child(2) .creset', (b) => b.click()); await p.waitForTimeout(150);
        must((await col()) === '#c0392b,#2f78c4' && (await p.evaluate(() => !localStorage.getItem('forms.torus.knotColors'))), 'reset did not bring the default back');
      });
      // Make it: every printed part is a closed, outward-facing solid, the STL downloads, and the screenshot shows the model
      await step('torus make it', async () => {
        const must = (ok, m) => { if (!ok) throw new Error(m); };
        const parts = () => p.evaluate(() => window.__to.printParts().map(([n, t]) => n + ':' + (window.__to.signedVol(t) > 0)).join());
        await p.evaluate(() => { const t = window.__to; t.go(-1); t.setK(0.618); });
        must((await parts()) === 'torus:true', `spindle: ${await parts()}`);
        await p.evaluate(() => { const t = window.__to; t.setK(1.618); t.setCustomKnot(2, 2, false); });
        must((await parts()) === 'torus:true,ring 1:true,ring 2:true', `Hopf link on the torus: ${await parts()}`);
        await p.evaluate(() => window.__to.go(-1));
        if (await p.$eval('#sheet', (e) => e.classList.contains('off'))) await p.click('#sheetBtn');
        await p.click('#tab-make');
        must(/Prints: torus/.test(await p.$eval('#printStats', (e) => e.textContent)), 'the Make it tab shows no print stats');
        const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#dlStl')]);
        must(/^torus-.*\.stl$/.test(dl.suggestedFilename()), `STL name ${dl.suggestedFilename()}`);
        const lit = await p.evaluate(() => { const c = window.__to.snapshot(), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 30) n++; return n; });
        must(lit > 1000, `the screenshot is blank (${lit} pixels off the ground)`);
      });
      // odd links: an unknown dual id or a stray % in the hash once left the page on its loader (S8); every one must open the opening, and no page error may follow
      await step('odd links', async () => {
        for (const h of ['#dual-nope', '#%', '#%E0%A4%A', '#golden-nope', '#knot-0-5', '#knot-35-3', '#step-0', '#step-999', '#nonsense']) {
          await p.evaluate((h) => { location.hash = h; }, h); await p.waitForTimeout(150);
          const n = await p.evaluate(() => ({ tour: document.querySelector('#tour').textContent.length, dual: window.__to.S.dual, k: window.__to.S.k }));
          if (!n.tour || !Number.isFinite(n.k) || (n.dual && !['nested', 'horn', 'double'].includes(n.dual))) throw new Error(`${h}: tour ${n.tour} chars, dual ${n.dual}, k ${n.k}`);
        }
        await p.evaluate(() => window.__to.go(-1));
      });
      // the Shape slider moves every dual view (the stacked pair and the double torus once ignored it), and the axis switch works with or without the sweeping circle
      await step('dual views follow the slider, axis switch', async () => {
        const must = (ok, m) => { if (!ok) throw new Error(m); };
        await p.$eval('#sheetBtn', (b) => b.click()); await p.$eval('#tab-explore', (b) => b.click());
        for (const d of ['nested', 'horn', 'double']) {
          await p.$eval(`#pane-explore [data-dual=${d}]`, (b) => b.click()); await p.waitForTimeout(300);
          const k0 = await p.evaluate(() => window.__to.S.k);
          await p.evaluate(() => { const el = document.querySelector('#kSheet'); el.value = 3; el.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(400);
          must(await p.evaluate(() => window.__to.S.k === 3), d + ': the slider did not set R : r');
          must(await p.evaluate((d) => { const T = window.__to; return d === 'double' ? T.mc.visible && T.mc.count > 0 : true; }, d), d + ': nothing drawn');
          for (const gen of [false, true]) for (const on of [true, false]) {
            for (const [key, want] of [['gen', gen], ['axis', on]]) { const sel = `#pane-explore [data-show=${key}]`; if ((await p.$eval(sel, (c) => c.checked)) !== want) await p.$eval(sel, (c) => c.click()); }
            const n = await p.evaluate(() => window.__to.O.children.filter((o) => o.material && o.material.isLineDashedMaterial).length);
            must(on ? n > 0 : n === 0, `${d}: axis ${on ? 'on' : 'off'} with the sweeping circle ${gen ? 'on' : 'off'} drew ${n} dashed lines`);
          }
        }
        for (const d of ['nested', 'horn', 'double']) {   // rings rolling round the tube: the lines move in every dual view
          await p.$eval(`#pane-explore [data-dual=${d}]`, (b) => { if (b.getAttribute('aria-pressed') !== 'true') b.click(); });
          await p.$eval('#pane-explore [data-show=roll]', (c) => { if (!c.checked) c.click(); }); await p.waitForTimeout(500);
          const a = await p.evaluate(() => window.__to.S.rollPhase); await p.waitForTimeout(500);
          must(a !== await p.evaluate(() => window.__to.S.rollPhase), d + ': the rolling rings did not move');
          await p.$eval('#pane-explore [data-show=roll]', (c) => c.click());
        }
        await p.$eval('#pane-explore [data-dual=double]', (b) => b.click());   // off again
        await p.$eval('#sheetClose', (b) => b.click());
      });
      // the knot chips keep their state in every pane (the Golden tab once kept (3, 5) lit), your own p and q redraw and read out, a typed R : r sets the shape
      await step('knot chips and your own p, q', async () => {
        const must = (ok, m) => { if (!ok) throw new Error(m); };
        const lit = (sel) => p.$$eval(sel + ' [data-knot]', (bs) => bs.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.knot));
        await openSheet('golden');
        for (const id of ['2-3', '8-13', '3-5']) { await p.click(`#pane-golden [data-knot="${id}"]`); const on = await lit('#pane-golden'); must(on.length === 1 && on[0] === id, `Golden tab: chip ${id} should be the only one lit, got ${on}`); }
        await openSheet('knots');
        must((await lit('#pane-knots')).join() === '3-5', 'Knots tab: the chip picked in the Golden tab is lit');
        await p.fill('#kP', '5'); await p.fill('#kQ', '7');
        must(await p.evaluate(() => { const K = window.__to.S.knot; return K.p === 5 && K.q === 7 && !K.rev; }), 'typing p and q sets the knot');
        must(/at least 28 in any drawing/.test(await p.textContent('#knotRead')), 'the readout gives the 5, 7 knot 28 crossings');
        must((await lit('#pane-knots')).join() === '5-7', 'the (5, 7) preset lights when p and q are typed');
        await p.check('#kCount'); await p.check('#kIO'); await p.check('#kRev');
        must(await p.evaluate(() => window.__to.S.knot.rev === true), 'the mirror box sets rev');
        await p.fill('#kP', '4'); await p.fill('#kQ', '6');
        must(/link of 2 rings/.test(await p.textContent('#knotRead')), '(4, 6) reads as a link of 2 rings');
        await p.fill('#kP', '99');
        must(/from 1 to 34/.test(await p.textContent('#knotHint')) && await p.evaluate(() => window.__to.S.knot.p === 4), 'an out-of-range p is refused and the knot stays');
        await p.uncheck('#kCount'); await p.uncheck('#kIO'); await p.uncheck('#kRev');
        await openSheet('explore'); await p.fill('#kSheetT', 'Φ²'); await p.press('#kSheetT', 'Enter');
        must(await p.evaluate(() => Math.abs(window.__to.S.k - (1 + Math.sqrt(5)) ** 2 / 4) < 1e-9), 'typing Φ² under the slider sets R : r');
      });
      for (const tab of ['golden', 'knots', 'numbers', 'sources']) {
        await step(`${tab} tab`, async () => {
          await openSheet(tab);
          await p.waitForTimeout(100);
          const n = await p.evaluate((t) => document.querySelector(`#pane-${t}`).textContent.trim().length, tab);
          if (n < 100) throw new Error('pane is nearly empty');
        });
      }
    }

    for (const tab of torus ? [] : ['numbers', 'make']) {
      await step(`${tab} tab`, async () => {
        await openSheet(tab);
        await p.waitForTimeout(100);
        const n = await p.evaluate((t) => document.querySelector(`#pane-${t}`).textContent.trim().length, tab);
        if (n < 100) throw new Error('pane is nearly empty');
        if (tab === 'make' && !(await p.$('#pane-make svg'))) throw new Error('no net drawings');
      });
    }
    await p.close();
  }
}
await browser.close();
if (problems.length) { console.error(problems.join('\n')); console.error(`\n${problems.length} problem(s).`); process.exit(1); }
console.log(`Smoke test passed: ${paths.join(', ')} at ${SIZES.map(([w]) => w).join(' and ')} px.`);
