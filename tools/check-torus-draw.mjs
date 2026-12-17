// Measures the Villarceau circles the Torus page draws, using the page's own code (js/torus.js), read out of the page and run here:
// for each golden ring torus of data/torus.json (R = k, r = 1) every point of villCircle(k, ±θ, rotY, ±1) must lie on the torus,
// at distance R from the circle's center (0, 0, ±r) turned by rotY, and in a plane tilted by asin(r/R) from the equator.
// Also that buildVill takes the tilt as Math.asin(1 / k) and the page text says "radius R". The exact checks are in tools/check-torus.py.
// Usage: node tools/check-torus-draw.mjs [page.js] [data.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pagePath = process.argv[2] || path.join(root, 'js/torus.js');
const dataPath = process.argv[3] || path.join(root, 'data/torus.json');
const lines = fs.readFileSync(pagePath, 'utf8').split('\n'), DATA = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const block = (head) => { const a = lines.findIndex((l) => l.startsWith(head)); if (a < 0) throw new Error('not found: ' + head);
  let b = a; while (lines[b] !== '}') b++; return lines.slice(a, b + 1).join('\n'); };
const consts = lines.find((l) => /^const PHI = /.test(l));
const page = new Function(consts + '\n' + block('function exv(') + '\n' + block('function villCircle(') + '\nreturn { exv, villCircle, PHI, TAU };')();
const { exv, villCircle, PHI, TAU } = page;
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('  FAIL ' + m); } };
const EPS = 1e-12;

for (const g of DATA.golden) {
  const k = exv(g.k); if (k <= 1) continue;
  const th = Math.asin(1 / k);
  let worstRing = 0, worstRadius = 0, worstTilt = 0;
  for (const side of [1, -1]) for (const sgn of [1, -1]) for (const rotY of [0, 1, 2.5]) {
    const pts = villCircle(k, sgn * th, rotY, side), c = Math.cos(rotY), s = Math.sin(rotY);
    ok(pts.length >= 100, g.id + ': enough points');
    const cen = [0 * c + side * s, 0, -0 * s + side * c];                       // the center (0, 0, ±r) turned about y
    // the plane's normal: (sinθ, -cosθ, 0) for tilt +θ, (-sinθ, -cosθ, 0) for -θ, turned about y
    const nn = [sgn * Math.sin(th), -Math.cos(th), 0], nrm = [nn[0] * c + nn[2] * s, nn[1], -nn[0] * s + nn[2] * c];
    for (const p of pts) {
      worstRing = Math.max(worstRing, Math.abs(Math.hypot(Math.hypot(p[0], p[2]) - k, p[1]) - 1));   // distance from the core circle = r
      worstRadius = Math.max(worstRadius, Math.abs(Math.hypot(p[0] - cen[0], p[1] - cen[1], p[2] - cen[2]) - k));
      worstTilt = Math.max(worstTilt, Math.abs((p[0] - cen[0]) * nrm[0] + (p[1] - cen[1]) * nrm[1] + (p[2] - cen[2]) * nrm[2]));
    }
    // the angle between the plane and the equator, from the normal and the y axis
    ok(Math.abs(Math.acos(Math.abs(nrm[1])) - Math.asin(1 / k)) < EPS, g.id + ': plane tilt is asin(r/R)');
  }
  ok(worstRing < 1e-12, `${g.id}: every point lies on the torus (worst ${worstRing.toExponential(1)})`);
  ok(worstRadius < 1e-12, `${g.id}: radius R = ${k.toFixed(6)} (worst ${worstRadius.toExponential(1)})`);
  ok(worstTilt < 1e-12, `${g.id}: every point lies in the plane tilted by ${(th * 180 / Math.PI).toFixed(4)}° (worst ${worstTilt.toExponential(1)})`);
  console.log(`  ${g.id}: R = ${k.toFixed(6)}, tilt ${(th * 180 / Math.PI).toFixed(4)}°, on the torus ${worstRing.toExponential(1)}, radius ${worstRadius.toExponential(1)}, plane ${worstTilt.toExponential(1)}`);
}
const bv = block('function buildVill(');
ok(/const th = Math\.asin\(1 \/ k\)/.test(bv), 'buildVill: tilt th = Math.asin(1 / k)');
ok(/villCircle\(k, th, 0, 1\)/.test(bv) && /villCircle\(k, th, 0, -1\)/.test(bv), 'buildVill: the pair is drawn with radius k = R on both sides');
ok(/radius R/.test(bv) && /radius R/.test(lines.join('\n').match(/function villNote[^\n]*/)[0]), 'the labels say "radius R"');
console.log(fails ? `\n${fails} of ${n} checks failed` : `\nall ${n} checks pass`);
process.exit(fails ? 1 : 0);
