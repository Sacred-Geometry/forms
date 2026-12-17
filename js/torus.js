// torus.js · the Torus page of the Forms site, on the shared viewer (js/viewer3d.js).
// One torus in units of its tube's radius r = 1, with k = R : r from a slider: ring, horn and spindle tori, a cut-away,
// the golden tori of data/torus.json, Villarceau circles, torus knots, flows over the surface, rings rolling round the tube,
// dual tori (nested, a horn pair, the two-holed surface) and the pictures from the sources. All text and exact values live in the data.
import { createViewer, bindShell, toast, loaded, THREE, CSS2DObject } from './viewer3d.js?v=6';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { colorField, normHex } from './color-picker.js?v=1';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const PHI = (1 + Math.sqrt(5)) / 2, phi = PHI - 1, TAU = Math.PI * 2, DEG = Math.PI / 180;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fx = (v, d = 3) => (Math.abs(v) < 1e-12 ? 0 : v).toFixed(d).replace(/\.?0+$/, '');

// exact text (Φ, φ, √, π, ², ³ …) to a float; the same grammar tools/check-torus.py reads in SymPy
function exv(t) {
  const s = String(t).replace(/−/g, '-').replace(/\s/g, ''), POW = { '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6 }; let i = 0;
  const fail = () => { throw new Error('exact text: ' + t); };
  const expr = () => { let v = term(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], w = term(); v = o === '+' ? v + w : v - w; } return v; };
  const term = () => { let v = factor(); for (;;) { const c = s[i]; if (c === '*' || c === '×' || c === '·') { i++; v *= factor(); } else if (c === '/') { i++; v /= factor(); } else if (c && /[0-9Φφπ√(]/.test(c)) v *= factor(); else return v; } };
  const factor = () => { if (s[i] === '-') { i++; return -factor(); } let v = atom(); while (POW[s[i]]) v = Math.pow(v, POW[s[i++]]); return v; };
  const atom = () => {
    const c = s[i];
    if (c === '(') { i++; const v = expr(); if (s[i++] !== ')') fail(); return v; }
    if (c === 'Φ') { i++; return PHI; } if (c === 'φ') { i++; return phi; } if (c === 'π') { i++; return Math.PI; }
    if (c === '√') { i++; if (s[i] === '(') { i++; const v = expr(); if (s[i++] !== ')') fail(); return Math.sqrt(v); } if (/[Φφπ]/.test(s[i])) return Math.sqrt(atom()); const m = /^\d+/.exec(s.slice(i)) || fail(); i += m[0].length; return Math.sqrt(+m[0]); }
    const m = /^\d+(\.\d+)?/.exec(s.slice(i)) || fail(); i += m[0].length; return +m[0];
  };
  const v = expr(); if (i !== s.length) fail(); return v;
}
// widths and measures of the torus with R = k, r = 1 (Pappus for the area and volume of a ring or horn torus)
function facts(k) {
  const f = { R: k, r: 1, W: 2 * (k + 1), T: 2, h: 2 };
  if (k >= 1) { f.H = 2 * (k - 1); f.A = 4 * Math.PI ** 2 * k; f.V = 2 * Math.PI ** 2 * k; }
  else f.lemon = 2 * Math.sqrt(1 - k * k);
  if (k > 1) { f.sin = 1 / k; f.tilt = Math.asin(1 / k) / DEG; }
  return f;
}

// ---------- state ----------
const S = { k: PHI, cut: 'none', show: new Set(['surface', 'grid']), knot: '5-8', flow: 'both', vill: 'pair', dual: null, dualDir: 'in', seedN: 6,
  style: 'glass', i: -1, playing: false, golden: null, sweep: 1, morph: null, rollPhase: 0, color: '#c9a24a' };
try { const c = normHex(localStorage.getItem('forms.torus.color')); if (c) S.color = c; } catch (e) {}
let D = null;

// ---------- viewer ----------
const V = createViewer({ fov: 38, camPos: [2.6, 2.4, 4.2], spinSpeed: 1.2 });
const { scene, renderer, camera, controls, invalidate } = V;
renderer.localClippingEnabled = true;
const G = new THREE.Group(); V.world.add(G);   // everything in units of r = 1; G is scaled so the model keeps one size
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const COL = () => ({ grid: isDark() ? '#f0dfb8' : '#5b3f1d', gen: '#7a4fc9', axis: isDark() ? '#b9b0a0' : '#5b544a', W: '#b8860b', T: '#2f78c4', H: '#1f9e89', h: '#c0392b',
  knot: '#c0392b', vill: '#2f78c4', vill2: '#1f9e89', inner: '#2f78c4', lower: '#6f93d6', vortex: '#7a4fc9', seed: isDark() ? '#d9c7ff' : '#5a37a8', ve: isDark() ? '#efe9dd' : '#1d1a16', section: '#e0553f' });

// clipping for the cut-away (world planes through the center; the model is never moved off it)
const CUTS = { none: [], quarter: [new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)], half: [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)] };
const clipMats = new Set();
function clipMat(m) { clipMats.add(m); m.clippingPlanes = CUTS[S.cut]; m.clipIntersection = S.cut === 'quarter'; return m; }
function applyCut() { clipMats.forEach((m) => { m.clippingPlanes = CUTS[S.cut]; m.clipIntersection = S.cut === 'quarter'; m.needsUpdate = true; }); }

// ---------- the torus surface (positions updated in place when k changes) ----------
const NU = 168, NV = 72;
function torusGeom() {
  const g = new THREE.BufferGeometry(), n = (NU + 1) * (NV + 1);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const idx = [];   // u-major, so a draw range sweeps the surface round the axis
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  g.setIndex(idx); return g;
}
function shapeTorus(g, k, a = 1) {
  const P = g.attributes.position.array, N = g.attributes.normal.array;
  for (let i = 0; i <= NU; i++) { const u = i / NU * TAU, cu = Math.cos(u), su = Math.sin(u);
    for (let j = 0; j <= NV; j++) { const v = j / NV * TAU, cv = Math.cos(v), sv = Math.sin(v), o = (i * (NV + 1) + j) * 3, rho = k + a * cv;
      P[o] = rho * cu; P[o + 1] = a * sv; P[o + 2] = rho * su; N[o] = cv * cu; N[o + 1] = sv; N[o + 2] = cv * su; } }
  g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.computeBoundingSphere();
}
function surfMat(color, glass) {
  return clipMat(new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0.15, clearcoat: 0.4, side: THREE.DoubleSide,
    transparent: glass, opacity: glass ? 0.42 : 1, depthWrite: !glass }));
}
const surf = new THREE.Mesh(torusGeom(), surfMat(S.color, true)); surf.renderOrder = 2; G.add(surf);
const surf2 = new THREE.Mesh(torusGeom(), surfMat('#2f78c4', false)); surf2.renderOrder = 1; G.add(surf2);   // the second torus of a dual view
let mc = null;   // the two-holed surface, built once on first use

// ---------- overlays, rebuilt on change ----------
const O = new THREE.Group(); G.add(O);
const FX = new THREE.Group(); G.add(FX);   // animated pieces (grid lines, rolling rings, flow points)
const disposeAll = (grp) => { grp.traverse((o) => { if (o.element && o.element.parentNode) o.element.remove(); if (o.geometry) o.geometry.dispose(); if (o.material && !o.userData.keepMat) { clipMats.delete(o.material); o.material.dispose(); } }); grp.clear(); };
const lineMat = (color, opacity = 1, clip = true) => { const m = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }); return clip ? clipMat(m) : m; };
const tubeMat = (color, clip = true) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.1 }); return clip ? clipMat(m) : m; };
function tubeAlong(pts, radius, color, closed, clip = true, segs) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, 'centripetal');
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, segs || Math.max(64, pts.length * 2), radius, 8, closed), tubeMat(color, clip)); return m;
}
function tag(text, pos, cls = '') { const d = document.createElement('div'); d.className = 'tag ' + cls; d.textContent = text; const o = new CSS2DObject(d); o.position.set(...pos); return o; }
const onTorus = (k, a, u, v, lift = 0) => { const rho = k + (a + lift) * Math.cos(v); return [rho * Math.cos(u), (a + lift) * Math.sin(v), rho * Math.sin(u)]; };
const circleXZ = (rad, y = 0, n = 128) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU; return [rad * Math.cos(t), y, rad * Math.sin(t)]; });

// grid lines: meridians (round the tube) and parallels (round the axis); the parallels roll round the tube while the surface stays put
const gridLines = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat(COL().grid, 0.55)); G.add(gridLines);
function shapeGrid(k, phase) {
  const NM = 24, NP = S.show.has('roll') ? 16 : 12, SEG = 96, out = [];
  const push = (a, b) => out.push(...a, ...b);
  for (let i = 0; i < NM; i++) { const u = i / NM * TAU; for (let s = 0; s < SEG; s++) push(onTorus(k, 1, u, s / SEG * TAU, 0.004), onTorus(k, 1, u, (s + 1) / SEG * TAU, 0.004)); }
  for (let j = 0; j < NP; j++) { const v = j / NP * TAU + phase; for (let s = 0; s < SEG * 2; s++) push(onTorus(k, 1, s / SEG / 2 * TAU, v, 0.004), onTorus(k, 1, (s + 1) / SEG / 2 * TAU, v, 0.004)); }
  gridLines.geometry.dispose(); gridLines.geometry = new THREE.BufferGeometry(); gridLines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
}

// flow points: sets of points that move over a torus (k, a, y offset) at du round the axis and dv round the tube per second
const DOT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
let flows = [];
function addFlow({ k, a = 1, y = 0, du, dv, n = 700, colors, mirror = false }) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), c = colors.map((h) => new THREE.Color(h));
  for (let i = 0; i < n; i++) { uv[2 * i] = Math.random() * TAU; uv[2 * i + 1] = Math.random() * TAU; const cc = c[i % c.length]; col.set([cc.r, cc.g, cc.b], 3 * i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = clipMat(new THREE.PointsMaterial({ size: 0.11, map: DOT, vertexColors: true, transparent: true, depthWrite: false, alphaTest: 0.05 }));
  const pts = new THREE.Points(g, m); pts.renderOrder = 3; FX.add(pts);
  const f = { k, a, y, du, dv, n, uv, pos, g, mirror }; flows.push(f); placeFlow(f, 0); return f;
}
function placeFlow(f, dt) {
  for (let i = 0; i < f.n; i++) { let u = f.uv[2 * i] + f.du * dt, v = f.uv[2 * i + 1] + f.dv * dt; f.uv[2 * i] = u % TAU; f.uv[2 * i + 1] = v % TAU;
    const p = onTorus(f.k, f.a, u, v, 0.03); f.pos[3 * i] = p[0]; f.pos[3 * i + 1] = (f.mirror ? -p[1] : p[1]) + f.y; f.pos[3 * i + 2] = p[2]; }
  f.g.attributes.position.needsUpdate = true; f.g.computeBoundingSphere();
}

// ---------- build what S asks for ----------
const knotOf = (id) => D.knots.find((x) => x.id === id) || D.knots[0];
const goldOf = (k) => D && D.golden.find((g) => Math.abs(exv(g.k) - k) < 1e-9);
const kind = (k) => (Math.abs(k - 1) < 1e-9 ? 'horn' : k > 1 ? 'ring' : 'spindle');
const scaleOf = () => 2.2 / ((S.dual === 'double' ? 2 * PHI + 1 : S.dual === 'horn' ? 2 : S.k + 1));
const fitR = () => (S.dual === 'horn' ? 3.1 : S.show.has('marks') ? 3.0 : 2.45);

function build(light) {   // light: only the shape changed (slider drag, morph): skip the knots, flows and other heavy pieces
  const C = COL(), k = S.k, dual = S.dual, mainK = dual === 'horn' ? 1 : k;
  G.scale.setScalar(scaleOf());
  // main surface
  shapeTorus(surf.geometry, mainK, 1);
  surf.position.y = dual === 'horn' ? 1 : 0;
  surf.visible = S.show.has('surface') && S.style !== 'lines' && dual !== 'double';
  surf.geometry.setDrawRange(0, Math.round(surf.geometry.index.count * Math.min(1, S.sweep) / 6) * 6);
  const glass = S.style === 'glass' || dual === 'nested';
  Object.assign(surf.material, { transparent: glass, opacity: glass ? 0.42 : 1, depthWrite: !glass }); surf.material.color.set(S.color); surf.material.needsUpdate = true;
  // second torus of a dual view
  surf2.visible = (dual === 'nested' || dual === 'horn') && S.style !== 'lines';
  if (surf2.visible) { shapeTorus(surf2.geometry, mainK, dual === 'nested' ? phi : 1); surf2.position.y = dual === 'horn' ? -1 : 0; surf2.material.color.set(dual === 'nested' ? C.inner : C.lower);
    Object.assign(surf2.material, { transparent: dual === 'horn' && S.style === 'glass', opacity: dual === 'horn' && S.style === 'glass' ? 0.42 : 1, depthWrite: !(dual === 'horn' && S.style === 'glass') }); surf2.material.needsUpdate = true; }
  if (mc) mc.visible = dual === 'double';
  if (dual === 'double') buildDouble();
  // grid
  gridLines.visible = (S.show.has('grid') || S.show.has('roll') || S.style === 'lines') && dual !== 'double' && dual !== 'horn';
  gridLines.position.y = surf.position.y; gridLines.material.color.set(C.grid);
  if (gridLines.visible) shapeGrid(mainK, S.rollPhase);
  disposeAll(O);
  if (light) flows.forEach((f) => { if (!S.dual) f.k = k; }); else { flows = []; disposeAll(FX); }
  // generating circle, the ring through the tube's centers and the axis
  if (S.show.has('gen') && dual !== 'double') {
    const gen = new THREE.Group(); gen.name = 'gen';
    gen.add(tubeAlong(Array.from({ length: 96 }, (_, i) => { const v = i / 96 * TAU; return [mainK + Math.cos(v), Math.sin(v), 0]; }), 0.035, C.gen, true, false));
    gen.add(tubeAlong([[0, 0, 0], [mainK / 2, 0, 0], [mainK, 0, 0]], 0.018, C.gen, false, false, 8));
    gen.add(tubeAlong([[mainK, 0, 0], [mainK + Math.cos(Math.PI / 4) / 2, Math.sin(Math.PI / 4) / 2, 0], [mainK + Math.cos(Math.PI / 4), Math.sin(Math.PI / 4), 0]], 0.014, C.gen, false, false, 8));
    gen.add(tag('R', [mainK / 2, 0.16, 0], 'tagGen'), tag('r', [mainK + 0.62, 0.42, 0], 'tagGen'));
    gen.rotation.y = -Math.min(1, S.sweep) * TAU; gen.position.y = surf.position.y; O.add(gen);
  }
  if (S.show.has('axis') || S.show.has('gen')) {
    const ax = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -1.9, 0), new THREE.Vector3(0, 1.9, 0)]), new THREE.LineDashedMaterial({ color: C.axis, dashSize: 0.12, gapSize: 0.08 }));
    ax.computeLineDistances(); O.add(ax);
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circleXZ(mainK).map((p) => new THREE.Vector3(...p))), new THREE.LineDashedMaterial({ color: C.axis, dashSize: 0.1, gapSize: 0.07 }));
    ring.computeLineDistances(); ring.position.y = surf.position.y; O.add(ring);
  }
  // sections where the cut-away opens the tube
  if (S.cut !== 'none' && surf.visible && dual !== 'double') {
    const disc = (cx, cz, rotY, clipN) => { const m = new THREE.MeshStandardMaterial({ color: C.section, roughness: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.75,
      clippingPlanes: clipN ? [new THREE.Plane(new THREE.Vector3(...clipN), 0)] : [] });
      const d = new THREE.Mesh(new THREE.CircleGeometry(1, 64), m); d.position.set(cx, surf.position.y, cz); d.rotation.y = rotY; O.add(d); };
    if (S.cut === 'quarter') { disc(0, mainK, Math.PI / 2, [0, 0, 1]); disc(mainK, 0, 0, [1, 0, 0]); }
    else { disc(mainK, 0, 0); disc(-mainK, 0, 0); }
    if (dual === 'nested') { /* the inner tube's sections */
      const d2 = (cx, cz, rotY, clipN) => { const m = new THREE.MeshStandardMaterial({ color: C.inner, side: THREE.DoubleSide, clippingPlanes: clipN ? [new THREE.Plane(new THREE.Vector3(...clipN), 0)] : [] });
        const d = new THREE.Mesh(new THREE.CircleGeometry(phi, 48), m); d.position.set(cx, 0, cz); d.rotation.y = rotY; d.position.addScaledVector(new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY)), 0.004); O.add(d); };
      if (S.cut === 'quarter') { d2(0, mainK, Math.PI / 2, [0, 0, 1]); d2(mainK, 0, 0, [1, 0, 0]); } else { d2(mainK, 0, 0); d2(-mainK, 0, 0); }
    }
  }
  if (S.show.has('marks') && !dual) buildMarks();
  if (S.show.has('vill') && !dual) buildVill();
  if (S.show.has('knot') && !dual) buildKnot(light);
  if (S.show.has('vortex')) buildVortex();
  if (S.show.has('seed')) buildSeed();
  if (S.show.has('ve')) buildVE();
  if (!light) buildFlows();
  invalidate();
}

// measuring bars under the torus: outer width W, tube T, hole H, and the height h at the side
let markTags = [];
function buildMarks() {
  const C = COL(), k = S.k, f = facts(k), g = goldOf(k), vals = g ? g.values : {}, grp = new THREE.Group(); grp.name = 'marks';
  const bar = (x0, x1, y, color, label, key) => {
    grp.add(tubeAlong([[x0, y, 0], [(x0 + x1) / 2, y, 0], [x1, y, 0]], 0.022, color, false, false, 8));
    [x0, x1].forEach((x) => grp.add(tubeAlong([[x, y - 0.09, 0], [x, y, 0], [x, y + 0.09, 0]], 0.016, color, false, false, 4)));
    const t = tag(label + ' = ' + (vals[key] && vals[key] !== fx(f[key]) ? vals[key] + ' ≈ ' : '') + fx(f[key]), [(x0 + x1) / 2, y - 0.2, 0], 'tagMark'); t.element.style.setProperty('--c', color); grp.add(t);
  };
  bar(-(k + 1), k + 1, -1.35, C.W, 'W', 'W');
  bar(k - 1, k + 1, k > 1 + 1e-9 ? -2.3 : -1.85, C.T, 'T', 'T');
  if (k > 1 + 1e-9) bar(-(k - 1), k - 1, -1.85, C.H, 'H', 'H');
  if (g && g.ratios.some((r) => r.a === 'h' || r.b === 'h')) {
    const x = k + 1.35; grp.add(tubeAlong([[x, -1, 0], [x, 0, 0], [x, 1, 0]], 0.022, C.h, false, false, 8));
    [-1, 1].forEach((y) => grp.add(tubeAlong([[x - 0.09, y, 0], [x, y, 0], [x + 0.09, y, 0]], 0.016, C.h, false, false, 4)));
    const t = tag('h = ' + fx(f.h), [x + 0.25, 0, 0], 'tagMark'); t.element.style.setProperty('--c', C.h); grp.add(t);
  }
  O.add(grp);
}

// Villarceau circles: radius R, centers r from the axis, in a plane through the center tilted by asin(r/R)
function villCircle(k, th, rotY, side) {
  const e1 = [Math.cos(th), Math.sin(th), 0], c = [0, 0, side];
  return Array.from({ length: 144 }, (_, i) => { const t = i / 144 * TAU, p = [c[0] + k * (Math.cos(t) * e1[0]), c[1] + k * Math.cos(t) * e1[1], c[2] + k * Math.sin(t)];
    const cy = Math.cos(rotY), sy = Math.sin(rotY); return [p[0] * cy + p[2] * sy, p[1], -p[0] * sy + p[2] * cy]; });
}
function buildVill() {
  const k = S.k, C = COL(); if (k <= 1 + 1e-9) return;
  const th = Math.asin(1 / k), grp = new THREE.Group();
  if (S.vill === 'pair') {
    grp.add(tubeAlong(villCircle(k, th, 0, 1), 0.04, C.vill, true, false), tubeAlong(villCircle(k, th, 0, -1), 0.04, C.vill2, true, false));
    const pl = new THREE.Mesh(new THREE.CircleGeometry(k + 1.25, 96), new THREE.MeshBasicMaterial({ color: C.vill, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }));
    pl.rotation.set(0, 0, 0); pl.lookAt(new THREE.Vector3(Math.sin(th), -Math.cos(th), 0)); grp.add(pl);
    const t = tag('tilt ' + fx(th / DEG, 2) + '°, radius R', [k * Math.cos(th) * 0.55, k * Math.sin(th) * 0.55 + 0.25, 0], 'tagMark'); t.element.style.setProperty('--c', C.vill); grp.add(t);
  } else {
    const N = 12;
    for (let i = 0; i < N; i++) { const a = i / N * TAU; grp.add(tubeAlong(villCircle(k, th, a, 1), 0.022, C.vill, true, false, 160));
      if (S.vill === 'both') grp.add(tubeAlong(villCircle(k, -th, a, 1), 0.022, C.vill2, true, false, 160)); }
  }
  O.add(grp);
}

// torus knots: p turns round the axis (clockwise, seen from above) while q turns round the tube
let knotMesh = null, knotT0 = 0;
function buildKnot(light) {
  const K = knotOf(S.knot), k = S.k, p = K.p, q = typeof K.q === 'string' ? exv(K.q) : K.q, turns = K.turns || 1, n = Math.round(Math.max(400, 140 * turns * Math.max(p, q)));
  const pts = Array.from({ length: n }, (_, i) => { const t = i / n * TAU * turns; return onTorus(k, 1, p * t, q * t, 0.04); });
  knotMesh = tubeAlong(pts, K.id === 'golden' ? 0.03 : 0.045, COL().knot, K.id !== 'golden', true, n);
  if (light) knotT0 = -1e9; else { knotT0 = performance.now(); if (!V.reduced) knotMesh.geometry.setDrawRange(0, 0); }
  O.add(knotMesh);
}

// the pictures from the sources
function buildVortex() {   // eight golden spirals in the middle plane, growing by Φ every quarter turn, turning clockwise outward
  const k = S.dual === 'horn' ? 1 : S.k, Rmax = k + 1, grp = new THREE.Group(); grp.name = 'vortex';
  for (let a = 0; a < 8; a++) { const pts = []; for (let t = 0; ; t += 0.04) { const rr = 0.03 * Math.pow(PHI, t / (Math.PI / 2)); if (rr > Rmax) break; const ang = a / 8 * TAU + t; pts.push(new THREE.Vector3(rr * Math.cos(ang), 0.003, rr * Math.sin(ang))); }
    grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat(COL().vortex, 0.95, false))); }
  O.add(grp);
}
function buildSeed() {   // circles of radius r with centers on the ring of radius R, and that ring, in the middle plane (at R = r with six: the seed of life's seven)
  const k = S.dual === 'horn' ? 1 : S.k, n = S.seedN, grp = new THREE.Group();
  grp.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circleXZ(k, 0.004, 192).map((p) => new THREE.Vector3(...p))), lineMat(COL().seed, 0.9, false)));
  for (let i = 0; i < n; i++) { const a = i / n * TAU, c = [k * Math.cos(a), k * Math.sin(a)];
    grp.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, j) => { const t = j / 96 * TAU; return new THREE.Vector3(c[0] + Math.cos(t), 0.004, c[1] + Math.sin(t)); })), lineMat(COL().seed, 0.9, false))); }
  O.add(grp);
}
function buildVE() {   // a cuboctahedron at the center, its corners just inside the hole's rim (on the sphere of radius r if there is no hole)
  const kk = S.dual === "horn" ? 1 : S.k, s = (kk > 1.2 ? (kk - 1) * 0.94 : 1) / Math.SQRT2, P = [], E = [];
  for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = [0, 0, 0]; p[i] = a * s; p[j] = b * s; P.push(p); }
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1], P[i][2] - P[j][2]); if (Math.abs(d - s * Math.SQRT2) < 1e-9) E.push([P[i], P[j]]); }
  const grp = new THREE.Group(); E.forEach(([a, b]) => grp.add(tubeAlong([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], 0.02, COL().ve, false, false, 4)));
  P.forEach((p) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), tubeMat(COL().ve, false)); m.position.set(...p); grp.add(m); });
  O.add(grp);
}

// flows
function buildFlows() {
  const C = COL(), base = V.reduced ? 0 : 0.55, k = S.k;
  if (S.dual === 'nested') {   // outer clockwise, inner counterclockwise, both winding round the tube
    addFlow({ k, a: 1, du: base * phi, dv: -base, colors: ['#b8860b', '#e0553f', '#fff1c7'] });
    addFlow({ k, a: phi, du: -base * phi, dv: base, n: 420, colors: ['#9cc3ff', '#2f78c4', '#ffffff'] });
  } else if (S.dual === 'horn') {   // in at the poles, out at the equator (or the reverse); the two turn opposite ways round the axis
    const s = S.dualDir === 'in' ? 1 : -1;
    addFlow({ k: 1, y: 1, du: base * 0.5, dv: s * base, colors: ['#b8860b', '#e0553f', '#fff1c7'] });
    addFlow({ k: 1, y: -1, du: -base * 0.5, dv: s * base, colors: ['#9cc3ff', '#2f78c4', '#ffffff'], mirror: true });   // the lower one is the mirror image
  } else if (S.show.has('flow') && S.dual !== 'double') {
    const F = D.flows.find((f) => f.id === S.flow) || D.flows[0], du = exv(String(F.axis)), dv = exv(String(F.tube));
    addFlow({ k, du: base * du, dv: -base * dv, colors: ['#2f78c4', '#e0553f', '#1f9e89', '#fff6df'] });   // −dv: up through the middle, down the outside
  }
}

// the two-holed surface: two tori with R : r = Φ joined smoothly (marching cubes on a signed distance)
function buildDouble() {
  if (mc) return;
  const res = 88, L = 2 * PHI + 1.3;
  mc = new MarchingCubes(res, surfMat(S.color, false), false, false, 120000); mc.isolation = 0; mc.scale.setScalar(L); G.add(mc);
  const sd = (x, y, z, cx) => Math.hypot(Math.hypot(x - cx, z) - PHI, y) - 1, smin = (a, b, h) => { const t = Math.max(h - Math.abs(a - b), 0) / h; return Math.min(a, b) - t * t * h * 0.25; };
  const half = res / 2;
  for (let z = 0; z < res; z++) for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) {
    const X = (x - half) / half * L, Y = (y - half) / half * L, Z = (z - half) / half * L;
    mc.field[x + y * res + z * res * res] = -smin(sd(X, Y, Z, -PHI), sd(X, Y, Z, PHI), 0.6);
  }
  mc.update(); mc.material.color.set(S.color);
}

// ---------- animation ----------
let last = performance.now(), morphT0 = 0, sweepT0 = 0;
V.onFrame((now) => {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; let busy = false;
  if (S.sweepOn) { S.sweep = Math.min(1, Math.max(0, now - sweepT0) / 2600); if (S.sweep >= 1) S.sweepOn = false;
    surf.geometry.setDrawRange(0, Math.round(surf.geometry.index.count * S.sweep / 6) * 6); const g = O.getObjectByName('gen'); if (g) g.rotation.y = -S.sweep * TAU; busy = true; }
  if (S.morph) {   // run k through the morph's values: 1.6 s each, 0.7 s held
    const seg = 2.3, t = Math.max(0, now - morphT0) / 1000, i = Math.floor(t / seg), M = S.morph;
    if (i >= M.length - 1) { S.k = M.at(-1); S.morph = null; syncShape(); build(); }
    else { const e = Math.min(1, (t - i * seg) / 1.6), s = e < 0.5 ? 2 * e * e : 1 - (-2 * e + 2) ** 2 / 2; S.k = M[i] + (M[i + 1] - M[i]) * s; syncShape(); build(true); }
    busy = true;
  }
  if (S.show.has('roll') && !V.reduced && gridLines.visible) { S.rollPhase = (S.rollPhase - dt * 0.45) % TAU; shapeGrid(S.dual === 'horn' ? 1 : S.k, S.rollPhase); busy = true; }
  if (flows.length && !V.reduced) { flows.forEach((f) => placeFlow(f, dt)); busy = true; }
  if (knotMesh && knotMesh.parent && !V.reduced) { const n = knotMesh.geometry.index.count, k = Math.min(1, Math.max(0, now - knotT0) / 3200), c = Math.round(n * k / 3) * 3;
    if (knotMesh.geometry.drawRange.count !== c) { knotMesh.geometry.setDrawRange(0, c); busy = true; } }
  return busy;
});

// ---------- the panels ----------
const sw = (c) => '<span class="sw" style="background:' + c + '"></span>';
const chips = (label, items, attr, cur) => '<div class="chips" role="group" aria-label="' + esc(label) + '">' + items.map(([id, name]) => '<button type="button" data-' + attr + '="' + esc(id) + '" aria-pressed="' + (id === cur) + '">' + esc(name) + '</button>').join('') + '</div>';
const kText = (k) => 'R : r = ' + fx(k, 3) + ', ' + (goldOf(k) ? 'golden ' : '') + kind(k) + ' torus';   // the slider's aria-valuetext
const kLabel = (k) => { const m = D.marks.find((m) => Math.abs(exv(m.k) - k) < 1e-9); return fx(k, 3) + (m && m.label !== '1' ? ' (' + m.label + ')' : ''); };
function sliderHtml(id) {
  return '<div class="kslide"><label for="' + id + '">R : r = <b class="kval">' + kLabel(S.k) + '</b> · <span class="kkind">' + kind(S.k) + ' torus</span></label>'
    + '<input type="range" id="' + id + '" class="kin" min="' + D.range.min + '" max="' + D.range.max + '" step="0.001" value="' + S.k + '" aria-valuetext="' + esc(kText(S.k)) + '" list="kmarks">'
    + '<div class="ticks" aria-hidden="true">' + D.marks.map((m) => '<button type="button" tabindex="-1" data-k="' + esc(m.k) + '" style="left:' + ((exv(m.k) - D.range.min) / (D.range.max - D.range.min) * 100) + '%">' + esc(m.label) + '</button>').join('') + '</div></div>';
}
function bindSlider(root) {
  root.querySelectorAll('.kin').forEach((el) => {
    el.oninput = () => { let k = +el.value; const m = D.marks.find((m) => Math.abs(exv(m.k) - k) < 0.02); if (m) k = exv(m.k); setK(k, true); };
    el.onchange = () => { build(); setHashFromState(); };
  });
  root.querySelectorAll('.ticks button').forEach((b) => b.onclick = () => { setK(exv(b.dataset.k)); setHashFromState(); });
}
function setK(k, light) { S.k = k; S.morph = null; S.golden = (goldOf(k) || {}).id || null; syncShape(); build(light); }
function syncShape() {
  $$('.kin').forEach((el) => { if (+el.value !== S.k && document.activeElement !== el) el.value = S.k; el.setAttribute('aria-valuetext', kText(S.k)); });
  $$('.kval').forEach((el) => el.textContent = kLabel(S.k)); $$('.kkind').forEach((el) => el.textContent = kind(S.k) + ' torus');
  $$('[data-golden]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.golden === S.golden)));
  renderNumbers(); renderTitleLine();
}
function renderTitleLine() { const g = goldOf(S.k); $('#kLine').textContent = 'R : r = ' + kLabel(S.k) + ' · ' + kind(S.k) + (g ? ' · golden' : ''); }

function goldChips() { return chips('Golden tori', D.golden.map((g) => [g.id, g.name]), 'golden', S.golden); }
function knotChips() { return chips('Torus knots', D.knots.map((k) => [k.id, k.name]), 'knot', S.knot); }
function flowChips() { return chips('Flow', D.flows.map((f) => [f.id, f.name]), 'flow', S.flow); }
function villChips() { return chips('Villarceau circles', [['pair', 'One plane'], ['family', 'A family'], ['both', 'Both families']], 'vill', S.vill); }
function dualChips() { return chips('Dual tori', D.duals.map((d) => [d.id, d.name]), 'dual', S.dual); }
function bindChips(root) {
  root.querySelectorAll('[data-golden]').forEach((b) => b.onclick = () => selectGolden(b.dataset.golden));
  root.querySelectorAll('[data-knot]').forEach((b) => b.onclick = () => { S.knot = b.dataset.knot; S.show.add('knot'); S.dual = null; refresh(); setHash('knot-' + S.knot); });
  root.querySelectorAll('[data-flow]').forEach((b) => b.onclick = () => { S.flow = b.dataset.flow; S.show.add('flow'); refresh(); });
  root.querySelectorAll('[data-vill]').forEach((b) => b.onclick = () => { S.vill = b.dataset.vill; S.show.add('vill'); S.dual = null; if (S.k <= 1) setK(PHI); refresh(); });
  root.querySelectorAll('[data-dual]').forEach((b) => b.onclick = () => { S.dual = S.dual === b.dataset.dual ? null : b.dataset.dual; refresh(); V.fitTo(fitR()); setHash(S.dual ? 'dual-' + S.dual : ''); });
  root.querySelectorAll('[data-dir]').forEach((b) => b.onclick = () => { S.dualDir = b.dataset.dir; refresh(); });
  root.querySelectorAll('[data-seed]').forEach((b) => b.onclick = () => { S.seedN = +b.dataset.seed; S.show.add("seed"); refresh(); if (!$("#pane-sources").hidden) renderSources(); });
  bindSlider(root);
}
function refresh() { build(); renderTour(); renderExplore(); syncShape(); }

function renderTour() {
  const t = $('#tour'), n = D.steps.length;
  if (S.i < 0) {
    t.innerHTML = '<div class="tk">' + sw(S.color) + '<span>The torus · ' + n + ' steps</span></div><h2>' + esc(D.intro.title) + '</h2><p class="val">' + esc(D.intro.val) + '</p>'
      + D.intro.text.map((p) => '<p>' + esc(p) + '</p>').join('') + sliderHtml('kTour')
      + '<div class="nav"><button id="replay" title="Play the opening again">↻ Replay</button><button id="start">Start the tour ›</button></div>' + dotsHtml();
    $('#start').onclick = () => go(0); $('#replay').onclick = opening; bindDots(); bindSlider(t); return;
  }
  const s = D.steps[S.i], set = s.set;
  let extra = '';
  if (set.morph) extra += sliderHtml('kTour');
  if (set.golden) extra += goldChips() + goldNote();
  if (set.vill) extra += villChips() + '<p class="note">' + esc(villNote()) + '</p>';
  if (set.knot) extra += knotChips() + '<p class="note">' + esc(knotNote()) + '</p>';
  if (set.flow) extra += flowChips();
  if (set.dual) extra += dualChips() + dualNote();
  t.innerHTML = '<div class="tk">' + sw(S.color) + '<span>Step ' + (S.i + 1) + ' of ' + n + ' · the torus</span></div><h2>' + esc(s.title) + '</h2>'
    + '<p class="val">R : r = <span class="kval">' + kLabel(S.k) + '</span> <small class="kkind">' + kind(S.k) + ' torus</small></p>'
    + '<p>' + esc(s.text) + '</p>' + extra
    + '<div class="nav"><button id="back">‹ Back</button><button id="play" aria-pressed="' + S.playing + '" aria-label="' + (S.playing ? 'Pause' : 'Play') + '">' + (S.playing ? '❚❚' : '▶') + '</button><button id="next">' + (S.i >= n - 1 ? 'Explore ›' : 'Next ›') + '</button></div>' + dotsHtml();
  $('#back').onclick = () => go(S.i - 1); $('#next').onclick = () => (S.i >= n - 1 ? (stopPlay(), setSheet(true, { focus: true })) : go(S.i + 1)); $('#play').onclick = togglePlay;
  bindChips(t); bindDots();
}
const dotsHtml = () => '<div class="dots" role="group" aria-label="Steps">' + D.steps.map((s, i) => '<button type="button" data-i="' + i + '" class="' + (i < S.i ? 'past' : '') + '" aria-pressed="' + (i === S.i) + '" title="' + esc(s.title) + '">' + (i + 1) + '</button>').join('') + '</div>';
function bindDots() { $$('#tour .dots button').forEach((b) => b.onclick = () => go(+b.dataset.i)); }
function goldNote() { const g = D.golden.find((x) => x.id === S.golden); return g ? '<p class="note always"><b>' + esc(g.line) + '.</b> ' + esc(g.text) + '</p>' : ''; }
function villNote() { const k = S.k; return k > 1 ? 'Here the planes tilt by ' + fx(Math.asin(1 / k) / DEG, 2) + '° (sin = r/R = ' + fx(1 / k, 4) + '); each circle has radius R = ' + fx(k) + '.' : 'Villarceau circles need a ring torus (R > r); pick a golden ring above.'; }
function knotNote() { const K = knotOf(S.knot); if (K.id === 'golden') return 'Turn ratio Φ ≈ 1.618034: the line never closes; 21 turns round the axis are drawn.'; const r = K.q / K.p; return 'Turn ratio ' + K.q + ' ÷ ' + K.p + ' = ' + fx(r, 6) + ', ' + fx(Math.abs(r - PHI), 6) + ' ' + (r > PHI ? 'above' : 'below') + ' Φ.'; }
function dualNote() { const d = D.duals.find((x) => x.id === S.dual); if (!d) return ''; return '<p class="note always">' + esc(d.text) + '</p>' + (d.id === 'horn' ? chips('Flow direction', [['in', 'In at the poles, out at the equator'], ['out', 'Out at the poles, in at the equator']], 'dir', S.dualDir) : ''); }

function apply(set) {
  S.cut = set.cut || 'none'; S.show = new Set(set.show || ['surface', 'grid']); S.dual = set.dual || null;
  if (set.knot) S.knot = set.knot; if (set.flow) S.flow = set.flow; if (set.vill) S.vill = set.vill;
  S.golden = set.golden || null; S.morph = null; S.sweepOn = false; S.sweep = 1;
  S.k = exv(set.k || 'Φ');
  if (set.morph && !V.reduced) { S.morph = set.morph.map(exv); S.k = S.morph[0]; morphT0 = performance.now(); }
  if (set.sweep && !V.reduced) { S.sweep = 0; S.sweepOn = true; sweepT0 = performance.now(); }
  $('#cutSel').value = S.cut; applyCut();
  if (S.show.has('marks')) { V.setSpin(false); V.fitTo(fitR(), false, [0, 0.12, 1]); }
  else if (S.show.has('vill') && S.k > 1) { const th = Math.asin(1 / S.k); V.setSpin(false); V.fitTo(fitR(), false, [-Math.sin(th) * 0.8, Math.cos(th) * 0.8, 0.75]); }   // face the cutting plane
  else V.fitTo(fitR());
}
function go(i) {
  S.i = Math.max(-1, Math.min(D.steps.length - 1, i));
  if (S.i >= 0) apply(D.steps[S.i].set); else { apply({ k: 'Φ', show: ['surface', 'grid'] }); }
  build(); renderTour(); renderExplore(); syncShape(); setHash(S.i >= 0 ? 'step-' + (S.i + 1) : '');
}
let playT = 0;
function togglePlay() { S.playing ? stopPlay() : (S.playing = true, schedule(), renderTour()); }
function schedule() { clearTimeout(playT); if (S.playing) playT = setTimeout(() => { if (S.i >= D.steps.length - 1) { stopPlay(); return; } go(S.i + 1); schedule(); }, 9000); }
function stopPlay() { S.playing = false; clearTimeout(playT); if ($('#play')) renderTour(); }
function opening() { S.i = -1; apply({ k: 'Φ', show: ['surface', 'grid', 'gen', 'axis'], sweep: true }); build(); renderTour(); renderExplore(); syncShape(); }

// Explore pane
const SHOW = [['surface', 'Surface'], ['grid', 'Lines round the tube and the axis'], ['gen', 'The circle that sweeps it, R and r'], ['axis', 'The axis and the ring of centers'], ['marks', 'Width bars (W, T, H)'],
  ['vill', 'Villarceau circles'], ['knot', 'Torus knot'], ['flow', 'Flow over the surface'], ['roll', 'Rings rolling round the tube']];
function renderExplore() {
  const p = $('#exploreBody');
  p.innerHTML = '<details class="sec" open><summary>Shape <span>' + esc(kind(S.k)) + '</span></summary><div class="secBody">' + sliderHtml('kSheet')
      + '<p class="fine">Drag, or pick a mark. The slider snaps to the marked proportions. Every length is in units of r = 1.</p></div></details>'
    + '<details class="sec" open><summary>Show <span>' + S.show.size + ' on</span></summary><div class="secBody">'
      + SHOW.map(([k, l]) => '<label class="tog"><input type="checkbox" data-show="' + k + '"' + (S.show.has(k) ? ' checked' : '') + '> ' + esc(l) + '</label>').join('')
      + '<div class="field"><span>Cut away</span><select id="cutSel2"><option value="none">Nothing</option><option value="quarter">A quarter</option><option value="half">The front half</option></select></div></div></details>'
    + '<details class="sec"' + (S.show.has('vill') ? ' open' : '') + '><summary>Villarceau circles</summary><div class="secBody">' + villChips() + '<p class="fine">' + esc(villNote()) + '</p></div></details>'
    + '<details class="sec"' + (S.show.has('knot') ? ' open' : '') + '><summary>Torus knots</summary><div class="secBody">' + knotChips() + '<p class="fine">' + esc(D.knotText) + '</p><p class="fine">' + esc(knotNote()) + '</p></div></details>'
    + '<details class="sec"' + (S.show.has('flow') || S.show.has('roll') ? ' open' : '') + '><summary>Flow</summary><div class="secBody">' + flowChips() + '<p class="fine">Round the tube the points rise through the middle and fall down the outside; round the axis they turn clockwise, seen from above. Rings rolling round the tube move the lines of the surface the same way; the torus itself keeps its shape.</p></div></details>'
    + '<details class="sec"' + (S.dual ? ' open' : '') + '><summary>Dual tori <span>' + (S.dual ? esc(D.duals.find((d) => d.id === S.dual).name) : 'off') + '</span></summary><div class="secBody">' + dualChips() + dualNote() + '<p class="fine">Pick the lit one again to go back to the single torus.</p></div></details>'
    + '<details class="sec"><summary>Look</summary><div class="secBody"><div class="field"><span>Style</span><select id="style2"><option value="glass">Glass</option><option value="solid">Solid</option><option value="lines">Lines only</option></select></div>'
      + '<div class="crow" id="colorRow"><span class="cname">Torus color</span><button type="button" class="creset" id="colorReset" aria-label="Back to the default color" title="Back to the default">↺</button></div>'
      + '<div class="field"><span>Spin direction</span><select class="spinDir" id="spinDir2"><option value="cw">↻ Clockwise, seen from above</option><option value="ccw">↺ Counterclockwise</option></select></div>'
      + '<div class="field"><span>Spin speed</span><select id="spinSpeed"><option value="0.5">Slow</option><option value="1.2" selected>Gentle</option><option value="3">Brisk</option></select></div></div></details>'
    + '<p class="foot">By Giacomo Aureo</p>';
  $('#cutSel2').value = S.cut; $('#style2').value = S.style;
  $('#cutSel2').onchange = (e) => setCut(e.target.value); $('#style2').onchange = (e) => setStyle(e.target.value);
  p.querySelectorAll('[data-show]').forEach((c) => c.onchange = () => { c.checked ? S.show.add(c.dataset.show) : S.show.delete(c.dataset.show); if (c.dataset.show === 'marks' && c.checked) V.fitTo(fitR()); build(); renderNumbers(); });
  const cf = colorField({ label: 'Torus color', value: S.color, onInput: (h) => { S.color = h; surf.material.color.set(h); if (mc) mc.material.color.set(h); invalidate(); }, onCommit: (h) => { try { localStorage.setItem('forms.torus.color', h); } catch (e) {} } });
  $('#colorRow').insertBefore(cf.el, $('#colorReset'));
  $('#colorReset').onclick = () => { S.color = '#c9a24a'; cf.set(S.color); surf.material.color.set(S.color); if (mc) mc.material.color.set(S.color); try { localStorage.removeItem('forms.torus.color'); } catch (e) {} invalidate(); };
  p.querySelectorAll('select.spinDir').forEach((el) => { el.value = V.spinDir(); el.onchange = () => { V.setSpinDir(el.value); if (!controls.autoRotate) V.setSpin(true); }; });
  $('#spinSpeed').onchange = (e) => V.setSpinSpeed(e.target.value);
  bindChips(p);
}
function setCut(c) { S.cut = c; $('#cutSel').value = c; const c2 = $('#cutSel2'); if (c2) c2.value = c; applyCut(); build(); }
function setStyle(s) { S.style = s; $('#style').value = s; const s2 = $('#style2'); if (s2) s2.value = s; build(); }

// Golden tab
function renderGolden() {
  $('#pane-golden').innerHTML = '<h2>Golden tori</h2><p>Proportions where two of the widths stand in a golden ratio. Lengths are in units of the tube\'s radius r = 1; W is the outer width, T the tube\'s width, H the hole\'s and h the height. The list holds the ones found so far.</p>'
    + D.golden.map((g) => '<div class="gcard' + (g.id === S.golden ? ' on' : '') + '" id="g-' + esc(g.id) + '"><button type="button" data-golden="' + esc(g.id) + '" aria-pressed="' + (g.id === S.golden) + '"><b>' + esc(g.name) + '</b><small>' + esc(g.line) + '</small></button>'
      + '<p>' + esc(g.text) + '</p><ul class="readout">' + g.ratios.map((r) => '<li style="--c:#b8860b">' + r.a + ' : ' + r.b + ' = <b>' + esc(r.is) + '</b> <span class="fine">≈ ' + fx(exv(r.is), 6) + '</span></li>').join('') + '</ul><p class="fine">' + esc(g.tilt) + '</p></div>').join('')
    + '<h3>A family</h3><p class="fine">' + esc(D.family) + '</p>'
    + '<h3>Fibonacci knots</h3><p class="fine">' + esc(D.knotText) + '</p>' + knotChips()
    + '<p class="fine">Each value is worked out exactly in the data, recomputed here to 1e-12, and checked in SymPy by tools/check-torus.py.</p>';
  bindChips($('#pane-golden'));
}
function selectGolden(id) {
  const g = D.golden.find((x) => x.id === id); if (!g) return;
  S.golden = id; S.dual = null; S.morph = null; S.show.add('surface'); S.show.add('marks'); S.k = exv(g.k);
  build(); syncShape(); renderTour(); renderExplore(); if ($('#tab-golden').getAttribute('aria-selected') === 'true') renderGolden();
  V.setSpin(false); V.fitTo(fitR(), false, [0, 0.12, 1]); setHash('golden-' + id);
}

// Numbers tab: the checker
function renderNumbers() {
  const pane = $('#pane-numbers'); if (pane.hidden) return;
  const k = S.k, f = facts(k), g = goldOf(k), ex = g ? g.values : {};
  const rows = [['R', 'Ring radius (axis to the tube\'s center)', g ? g.k : null], ['r', 'Tube radius', '1'], ['W', 'Outer width 2(R + r)'], ['T', 'Tube width 2r'], ['H', 'Hole width 2(R − r)'], ['h', 'Height 2r'], ['lemon', 'Inner lemon\'s height 2√(r² − R²)'],
    ['A', 'Surface area 4π²Rr'], ['V', 'Volume 2π²Rr²'], ['sin', 'Villarceau tilt: sin = r/R']];
  let checked = 0, worst = 0;
  const tr = rows.filter(([key]) => f[key] !== undefined).map(([key, what, e]) => {
    const exact = e || ex[key]; let ok = '';
    if (exact) { const d = Math.abs(exv(exact) - f[key]); worst = Math.max(worst, d); checked++; ok = d < 1e-12 ? ' <span class="ok" title="exact value recomputed to 1e-12">✓</span>' : ' <span style="color:#e0553f">✗</span>'; }
    return '<tr><td><b>' + key + '</b> <span class="fine">' + esc(what) + '</span></td><td>' + (exact ? esc(exact) + ok : '') + '</td><td class="num">' + fx(f[key], 6) + (key === 'sin' ? ' <span class="fine">(' + fx(f.tilt, 3) + '°)</span>' : '') + '</td></tr>';
  }).join('');
  const pairs = [['W', 'T'], ['W', 'H'], ['T', 'H'], ['H', 'T'], ['W', 'h']].filter(([a, b]) => f[a] > 1e-9 && f[b] > 1e-9);
  const pw = [[PHI ** 3, 'Φ³'], [PHI ** 2, 'Φ²'], [PHI, 'Φ'], [phi, 'φ'], [phi ** 2, 'φ²'], [Math.sqrt(5), '√5'], [2 * PHI, '2Φ'], [2 * phi, '2φ'], [PHI * Math.sqrt(5), 'Φ√5'], [2 * PHI ** 2, '2Φ²']];
  const rr = pairs.map(([a, b]) => { const v = f[a] / f[b], m = pw.find(([x]) => Math.abs(x - v) < 1e-9); return '<li style="--c:' + (m ? '#b8860b' : 'var(--line)') + '">' + a + ' : ' + b + ' = ' + fx(v, 6) + (m ? ' = <b>' + m[1] + '</b>' : '') + '</li>'; }).join('');
  if (!$('#numBody')) { pane.innerHTML = '<h2>Checker</h2><p>The measures of the torus on the slider, in units of the tube\'s radius r = 1 (areas in r², volumes in r³). On a golden torus the exact values come from the data and are recomputed here; elsewhere move the slider to a mark for them.</p>' + sliderHtml('kNum') + '<div id="numBody"></div>'; bindSlider(pane); }
  $('#numBody').innerHTML = (g ? '<p class="fine">This is a golden torus: <b>' + esc(g.name) + '</b>.</p>' : '')
    + '<div class="scroll"><table><thead><tr><th>Measure</th><th>Exact</th><th class="num">Value</th></tr></thead><tbody>' + tr + '</tbody></table></div>'
    + (checked ? '<p class="fine">' + checked + ' exact values recomputed; largest difference ' + worst.toExponential(1) + (worst < 1e-12 ? ', within 1e-12.' : '.') + '</p>' : '')
    + '<h3>Ratios</h3><ul class="readout">' + rr + '</ul>'
    + (k < 1 ? '<p class="fine">A spindle torus overlaps itself, so Pappus\'s area and volume, which count the inner lemon twice, are left out.</p>' : '')
    + '<h3>Terms</h3><ul class="plain"><li><b>Ring torus</b>: R &gt; r, a hole in the middle.</li><li><b>Horn torus</b>: R = r, the hole closes to a point.</li><li><b>Spindle torus</b>: R &lt; r, the surface passes through the axis and closes over itself.</li><li><b>Villarceau circles</b>: the two circles a plane through the center cuts from a ring torus when it touches the torus twice.</li><li><b>(p, q) torus knot</b>: a closed line on the torus that turns p times round the axis and q times round the tube.</li></ul>'
    + '<div class="box"><b>Φ and φ.</b> Phi (Φ, φ) is the 21st letter of the Greek alphabet. Here Φ = (1 + √5)/2 ≈ 1.618034 is the golden ratio and φ = 1/Φ = Φ − 1 ≈ 0.618034.</div>';
}

// Sources tab
function renderSources() {
  $('#pane-sources').innerHTML = '<h2>Sources and pictures</h2><p class="fine">' + esc(D.sourceNote) + '</p>'
    + '<h3>Pictures from the sources</h3>' + D.pictures.map((p) => '<div class="gcard"><label class="tog"><input type="checkbox" data-pic="' + esc(p.id) + '"' + ((p.dual ? S.dual === p.dual : S.show.has(p.id)) ? ' checked' : '') + '> <b>' + esc(p.name) + '</b></label><p class="fine">' + esc(p.text) + '</p>'
      + (p.id === 'seed' ? chips('Circles', [['6', '6'], ['12', '12'], ['24', '24'], ['48', '48']], 'seed', String(S.seedN)) : '') + '</div>').join('')
    + '<h3>Reading</h3><ul class="plain">' + D.sources.map((s) => '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a> <span class="fine">· ' + esc(s.by) + (s.note ? ', ' + esc(s.note) : '') + '</span></li>').join('') + '</ul>';
  $$('#pane-sources [data-pic]').forEach((c) => c.onchange = () => { const p = D.pictures.find((x) => x.id === c.dataset.pic);
    if (p.dual) { S.dual = c.checked ? p.dual : null; V.fitTo(fitR()); }
    else if (c.checked) { S.dual = null; S.cut = 'none'; applyCut(); $('#cutSel').value = 'none'; if (p.k) { S.k = exv(p.k); S.golden = null; } S.show = new Set(p.show || ['surface', p.id]); V.fitTo(fitR(), false, p.view === 'top' ? [0.05, 1, 0.3] : [0.5, 0.45, 0.8]); }
    else S.show.delete(p.id);
    build(); syncShape(); renderExplore(); renderSources(); });
  bindChips($('#pane-sources'));
}

// ---------- hash: #step-n, #golden-<id>, #knot-<id>, #dual-<id>, #numbers, #golden, #sources ----------
let hashBusy = false;
function setHash(h) { hashBusy = true; try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (e) {} setTimeout(() => hashBusy = false, 0); }
function setHashFromState() { const g = goldOf(S.k); if (g && S.show.has('marks')) setHash('golden-' + g.id); }
function fromHash() {
  const h = decodeURIComponent(location.hash.slice(1)); let m;
  if ((m = /^step-(\d+)$/.exec(h))) return go(+m[1] - 1);
  if ((m = /^golden-([\w-]+)$/.exec(h))) { go(-1); return selectGolden(m[1]); }
  if ((m = /^knot-([\w-]+)$/.exec(h))) { go(6); S.knot = m[1]; refresh(); return setHash(h); }
  if ((m = /^dual-(\w+)$/.exec(h))) { go(9); S.dual = m[1]; refresh(); V.fitTo(fitR()); return setHash(h); }
  if (['numbers', 'golden', 'sources', 'explore'].includes(h)) { setSheet(true); return setTab(h); }
  go(-1); opening();
}

// ---------- shell ----------
let setSheet, setTab;
function views(v) {
  $$('#views button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
  if (v === 'top') { V.setSpin(false); V.fitTo(fitR(), false, [0.0001, 1, 0.0001]); }
  else if (v === 'side') { V.setSpin(false); V.fitTo(fitR(), false, [0, 0.0001, 1]); }
  else V.fitTo(fitR(), false, v === 'fit' ? null : [0.5, 0.45, 0.8]);
}
async function main() {
  try { const r = await fetch(new URL('../data/torus.json?v=3', import.meta.url)); if (!r.ok) throw new Error(r.status); D = await r.json(); }
  catch (e) { console.error('Torus data not loaded:', e); $('#dataNote').hidden = false; $('#dataRetry').onclick = () => location.reload(); loaded('__toReady'); return; }
  ({ setSheet, setTab } = bindShell(V, { tabs: ['explore', 'golden', 'numbers', 'sources'], fitR, onTab: (t) => { if (t === 'golden') renderGolden(); if (t === 'numbers') renderNumbers(); if (t === 'sources') renderSources(); } }));
  const dl = document.createElement('datalist'); dl.id = 'kmarks'; dl.innerHTML = D.marks.map((m) => '<option value="' + exv(m.k) + '">').join(''); document.body.appendChild(dl);
  $$('#views button').forEach((b) => b.onclick = () => views(b.dataset.v));
  $('#cutSel').onchange = (e) => setCut(e.target.value);
  $('#style').onchange = (e) => setStyle(e.target.value);
  const mq = matchMedia('(prefers-color-scheme: dark)'); const recolor = () => build(); mq.addEventListener('change', recolor);
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  addEventListener('hashchange', () => { if (!hashBusy) fromHash(); });
  renderExplore();
  fromHash();
  V.fitTo(fitR(), true); V.start(); loaded('__toReady');
}
main();
window.__to = { S, exv, facts, go, selectGolden, setK, build, get D() { return D; } };
