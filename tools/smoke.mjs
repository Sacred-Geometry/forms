#!/usr/bin/env node
// Browser smoke test of the 3D pages. For each page in data/pages.json (or the paths given) at 1280 and 375 px wide:
// the page loads and draws (a WebGL canvas, or the #noGL fallback is not shown), then the tour is stepped with Next,
// one other nest is picked, the unit is switched, and the Numbers and Make it tabs are opened.
// Any console error, page error or failed request (other than the CDN checks below) fails the run.
//
//   node tools/smoke.mjs [platonic-solids ...]    needs Playwright and Chromium (not run in CI)
//   CHROME=/usr/bin/google-chrome node tools/smoke.mjs     to use another browser binary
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
const problems = [];

for (const path of paths) {
  for (const [w, h] of [[1280, 800], [375, 740]]) {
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
      await p.waitForSelector('#tour #start', { timeout: 20000 });
      if (await p.isVisible('#noGL')) throw new Error('#noGL fallback is showing (no WebGL)');
      await p.waitForSelector('#loader.done', { state: 'attached', timeout: 20000 }); // the loader fades out once the model is built
      if (!(await p.$('#view canvas'))) throw new Error('no canvas');
    });

    await step('tour', async () => {
      const text = () => p.textContent('#tour');
      await p.click('#tour #start'); // the opening card, then step 1
      await p.waitForSelector('#tour #next');
      const seen = new Set([await text()]);
      for (let k = 0; k < 30; k++) {
        const next = await p.$('#tour #next');
        if (!next || /Show all/.test(await next.textContent())) break;
        await next.click();
        await p.waitForTimeout(40);
        seen.add(await text());
      }
      if (seen.size < 3) throw new Error(`the tour card changed only ${seen.size} times`);
    });

    // On a phone the side panel covers the page; open it to reach the controls.
    const openSheet = async (tab) => {
      if (!(await p.isVisible('#sheet'))) await p.click('#sheetBtn');
      await p.click(`#tab-${tab}`);
      await p.waitForSelector(`#pane-${tab}:not([hidden])`);
    };

    await step('nest', async () => {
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
    });

    await step('unit', async () => {
      await openSheet('explore');
      const before = await p.inputValue('#unitSel');
      const vals = await p.$$eval('#unitSel option', (o) => o.map((x) => x.value));
      const to = vals.find((v) => v !== before);
      if (!to) throw new Error('only one unit');
      await p.selectOption('#unitSel', to);
      await p.waitForTimeout(100);
      if ((await p.inputValue('#unitSel')) !== to) throw new Error('unit did not change');
    });

    for (const tab of ['numbers', 'make']) {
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
console.log(`Smoke test passed: ${paths.join(', ')} at 1280 and 375 px.`);
