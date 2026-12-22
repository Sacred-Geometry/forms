// Measures what the Torus page draws, using the page's own math (js/torus-math.js, imported here):
// 1. for each golden ring torus of data/torus.json (R = k, r = 1) every point of villCircle(k, ±θ, rotY, ±1) lies on the torus,
//    at distance R from the circle's center (0, 0, ±r) turned by rotY, and in a plane tilted by asin(r/R) from the equator;
// 2. for torus knots and links (the presets and a grid of others, both turns) every point of knotPath lies on the torus, each part closes,
//    the g parts are different rings, the line crosses the outer rim q times and a cross-section of the tube p times (counted on the drawn
//    points), and seen from above the drawing has q(p − 1) crossings (a braid drawing), as knotInfo says.
// Also that buildVill takes the tilt as Math.asin(1 / k) and the page text says "radius R". The exact checks are in tools/check-torus.py.
// Usage: node tools/check-torus-draw.mjs [page.js] [data.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pagePath = process.argv[2] || path.join(root, 'js/torus.js');
const dataPath = process.argv[3] || path.join(root, 'data/torus.json');
const lines = fs.readFileSync(pagePath, 'utf8').split('\n'), DATA = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const block = (head) => { const a = lines.findIndex((l) => l.startsWith(head)); if (a < 0) throw new Error('not found: ' + head);
  let b = a; while (lines[b] !== '}') b++; return lines.slice(a, b + 1).join('\n'); };
const { exv, villCircle, PHI, TAU, knotPath, knotInfo, knotFromId, knotKey, gcd, KNOT_MAX } = await import(pathToFileURL(path.join(root, 'js/torus-math.js')));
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

// ---- torus knots and links ----
const K_ID = (p, q, rev) => knotKey({ p, q, rev });
const cases = new Set(DATA.knots.filter((x) => x.id !== 'golden').map((x) => x.id));
for (const [p, q] of [[1, 1], [1, 5], [2, 7], [3, 7], [6, 9], [6, 4], [9, 6], [12, 8], [13, 21], [34, 21], [34, 34]]) cases.add(p + '-' + q);
const topCrossings = (parts) => {   // proper crossings of the polylines seen from above (x, z)
  const segs = []; for (const P of parts) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; segs.push([a[0], a[2], b[0], b[2]]); }
  const ccw = (ax, ay, bx, by, cx, cy) => (cy - ay) * (bx - ax) - (by - ay) * (cx - ax); let cnt = 0;
  for (let i = 0; i < segs.length; i++) for (let j = i + 2; j < segs.length; j++) { const [a, b, c, d] = segs[i], [e, f, g, h] = segs[j];
    if (ccw(a, b, c, d, e, f) * ccw(a, b, c, d, g, h) < 0 && ccw(e, f, g, h, a, b) * ccw(e, f, g, h, c, d) < 0) cnt++; }
  return cnt;
};
let nKnots = 0;
for (const id of cases) for (const rev of [false, true]) {
  const K = knotFromId(id + (rev ? 'm' : '')); ok(!!K, 'knotFromId reads ' + id); if (!K) continue;
  ok(K_ID(K.p, K.q, K.rev) === id + (rev ? 'm' : ''), id + ': knotKey round-trips');
  const { p, q } = K, g = gcd(p, q), k = PHI, n = 4000, parts = Array.from({ length: g }, (_, c) => knotPath(k, p, q, c, rev, n, 0.04));
  let worst = 0, rimCross = 0, secCross = 0;
  for (const P of parts) {
    for (const x of P) worst = Math.max(worst, Math.abs(Math.hypot(Math.hypot(x[0], x[2]) - k, x[1]) - 1.04));
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n];
      if ((a[1] < 0) !== (b[1] < 0) && Math.hypot(a[0], a[2]) > k) rimCross++;   // through the plane y = 0 on the outer half: the outer rim (a sample exactly on the plane counts as above it)
      if ((a[2] < 0) !== (b[2] < 0) && a[0] > 0 && b[0] > 0) secCross++; }        // through the plane z = 0 at x > 0: the cross-section at u = 0
  }
  ok(worst < 1e-12, `(${p}, ${q})${rev ? ' mirrored' : ''}: every point on the torus (worst ${worst.toExponential(1)})`);
  ok(rimCross === q, `(${p}, ${q})${rev ? ' mirrored' : ''}: ${rimCross} crossings of the outer rim, q = ${q}`);
  ok(secCross === p, `(${p}, ${q})${rev ? ' mirrored' : ''}: ${secCross} crossings of a cross-section, p = ${p}`);
  let minGap = Infinity; for (let a = 0; a < g; a++) for (let b = a + 1; b < g; b++) for (let i = 0; i < n; i += 7) for (let j = 0; j < n; j += 7) {
    const x = parts[a][i], y = parts[b][j]; minGap = Math.min(minGap, Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])); }
  ok(g === 1 || minGap > 0.05, `(${p}, ${q}): the ${g} rings are different curves (gap ${minGap.toFixed(3)})`);
  if (!rev && p * q <= 130) {   // the top-view count, on the smaller cases (the pair test is slow on dense ones); a sample count that is not round keeps two strands' vertices from landing on the same point, where a crossing would not register
    const m = Math.max(613, 41 * Math.max(p, q) / g + 1), ps = Array.from({ length: g }, (_, c) => knotPath(k, p, q, c, rev, m, 0));
    const c = topCrossings(ps); ok(c === q * (p - 1), `(${p}, ${q}): ${c} crossings seen from above, q(p − 1) = ${q * (p - 1)}`);
    ok(knotInfo(p, q).drawn === Math.min(q * (p - 1), p * (q - 1)), `(${p}, ${q}): knotInfo drawn = min(q(p − 1), p(q − 1))`);
  }
  nKnots++;
}
// the facts the page prints
const I = (p, q) => knotInfo(p, q);
ok(I(2, 3).crossings === 3 && I(2, 3).genus === 1, 'trefoil: 3 crossings, genus 1');
ok(I(2, 5).crossings === 5 && I(2, 5).genus === 2, 'cinquefoil: 5 crossings, genus 2');
ok(I(3, 4).crossings === 8 && I(3, 5).crossings === 10, '(3, 4) has 8 crossings (8₁₉) and (3, 5) has 10 (10₁₂₄)');
ok(I(4, 6).g === 2 && I(4, 6).a === 2 && I(4, 6).b === 3 && I(4, 6).linking === 6, '(4, 6): two (2, 3) rings linked 6 times');
ok(I(2, 2).linking === 1 && I(2, 2).g === 2, '(2, 2): the Hopf link, linking number 1');
ok(I(1, 7).unknot && I(7, 1).unknot && !I(2, 3).unknot, 'p or q = 1 is the unknot');
ok(I(5, 8).seq === 'Fibonacci' && I(3, 4).seq === 'Lucas' && I(5, 7).seq === null && I(4, 7).seq === 'Lucas', 'Fibonacci, Lucas and neither');
ok(I(1, 2).seq === 'Fibonacci' && I(2, 1).seq === 'Fibonacci' && I(1, 3).seq === 'Lucas' && I(1, 5).seq === null && I(4, 6).seq === null, 'the lists start at 1, 2 and 1, 3; a link is in neither');
ok(KNOT_MAX === DATA.knotMax, 'KNOT_MAX matches data knotMax');
console.log(`  knots and links: ${nKnots} (p, q) pairs, each plain and mirrored`);

const bv = block('function buildVill(');
ok(/const th = Math\.asin\(1 \/ k\)/.test(bv), 'buildVill: tilt th = Math.asin(1 / k)');
ok(/villCircle\(k, th, 0, 1\)/.test(bv) && /villCircle\(k, th, 0, -1\)/.test(bv), 'buildVill: the pair is drawn with radius k = R on both sides');
ok(/radius R/.test(bv) && /radius R/.test(lines.join('\n').match(/function villNote[^\n]*/)[0]), 'the labels say "radius R"');
console.log(fails ? `\n${fails} of ${n} checks failed` : `\nall ${n} checks pass`);
process.exit(fails ? 1 : 0);
