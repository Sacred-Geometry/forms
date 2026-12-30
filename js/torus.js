// torus.js · the Torus page of the Forms site, on the shared viewer (js/viewer3d.js).
// One torus in units of its tube's radius r = 1, with k = R : r from a slider: ring, horn and spindle tori, a cut-away,
// the golden tori of data/torus.json, Villarceau circles, torus knots, flows over the surface, rings rolling round the tube,
// dual tori (nested, a horn pair, the two-holed surface) and the pictures from the sources. All text and exact values live in the data.
import { createViewer, bindShell, toast, loaded, showFallback, THREE, CSS2DObject } from './viewer3d.js?v=7';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { colorField, normHex } from './color-picker.js?v=1';
import { PHI, phi, TAU, DEG, exv, facts, onTorus, villCircle, gcd, knotKey, knotFromId, knotPoint, knotPath, knotSteps, knotInfo, KNOT_MAX } from './torus-math.js?v=2';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fx = (v, d = 3) => (Math.abs(v) < 1e-12 ? 0 : v).toFixed(d).replace(/\.?0+$/, '');

// ---------- state ----------
const S = { k: PHI, cut: 'none', show: new Set(['surface', 'grid']), knot: knotFromId('5-8'), knotIO: false, knotCount: false, flow: 'both', vill: 'pair', dual: null, dualDir: 'in', seedN: 6,
  style: 'glass', i: -1, playing: false, golden: null, sweep: 1, morph: null, rollPhase: 0, color: '#c9a24a', pSize: 89, pDia: 2 };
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
const circleXZ = (rad, y = 0, n = 128) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU; return [rad * Math.cos(t), y, rad * Math.sin(t)]; });

// grid lines: meridians (round the tube) and parallels (round the axis); the parallels roll round the tube while the surface stays put
const gridLines = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat(COL().grid, 0.55)); G.add(gridLines);
function shapeGrid(k, phase) {   // on the single torus, both of a stacked pair, the inner one of a nested pair, and both of a double torus (minus the parts inside the other)
  const NM = 24, NP = S.show.has('roll') ? 16 : 12, SEG = 96, out = [], d = S.dual;
  const parts = d === 'horn' ? [{ y: 1 }, { y: -1, mirror: true }] : d === 'double' ? [{ x: -k, other: k }, { x: k, other: -k }] : d === 'nested' ? [{}, { a: phi }] : [{}];
  const at = (P, u, v) => { const q = onTorus(k, P.a || 1, u, v, 0.004); return [q[0] + (P.x || 0), (P.mirror ? -q[1] : q[1]) + (P.y || 0), q[2]]; };
  const free = (P, q) => P.other === undefined || Math.hypot(Math.hypot(q[0] - P.other, q[2]) - k, q[1]) - 1 > 0.01;
  const push = (P, a, b) => { if (free(P, a) && free(P, b)) out.push(...a, ...b); };
  for (const P of parts) {
    for (let i = 0; i < NM; i++) { const u = i / NM * TAU; for (let t = 0; t < SEG; t++) push(P, at(P, u, t / SEG * TAU), at(P, u, (t + 1) / SEG * TAU)); }
    for (let j = 0; j < NP; j++) { const v = j / NP * TAU + phase; for (let t = 0; t < SEG * 2; t++) push(P, at(P, t / SEG / 2 * TAU, v), at(P, (t + 1) / SEG / 2 * TAU, v)); }
  }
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
const goldOf = (k) => D && D.golden.find((g) => Math.abs(exv(g.k) - k) < 1e-9);
const kind = (k) => (Math.abs(k - 1) < 1e-9 ? 'horn' : k > 1 ? 'ring' : 'spindle');
const scaleOf = () => 2.2 / (S.dual === 'double' ? Math.max(2 * S.k + 1, 2) : S.dual === 'horn' ? Math.max(S.k + 1, 2) : S.k + 1);
const fitR = () => (S.dual === 'horn' ? 3.1 : S.show.has('marks') ? 3.0 : 2.45);

function build(light) {   // light: only the shape changed (slider drag, morph): skip the knots, flows and other heavy pieces
  const C = COL(), k = S.k, dual = S.dual, mainK = k;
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
  if (mc) mc.visible = dual === 'double' && S.show.has('surface') && S.style !== 'lines';
  if (mc) mc.material.color.set(S.color);
  if (dual === 'double') buildDouble(k);
  // grid
  gridLines.visible = (S.show.has('grid') || S.show.has('roll') || S.style === 'lines');
  gridLines.position.y = 0; gridLines.material.color.set(C.grid);
  if (gridLines.visible) shapeGrid(mainK, S.rollPhase);
  disposeAll(O);
  if (light) flows.forEach((f) => { f.k = k; }); else { flows = []; disposeAll(FX); }
  // generating circle, the ring through the tube's centers and the axis
  if (S.show.has('gen') && dual !== 'double') {
    const gen = new THREE.Group(); gen.name = 'gen';
    gen.add(tubeAlong(Array.from({ length: 96 }, (_, i) => { const v = i / 96 * TAU; return [mainK + Math.cos(v), Math.sin(v), 0]; }), 0.035, C.gen, true, false));
    gen.add(tubeAlong([[0, 0, 0], [mainK / 2, 0, 0], [mainK, 0, 0]], 0.018, C.gen, false, false, 8));
    gen.add(tubeAlong([[mainK, 0, 0], [mainK + Math.cos(Math.PI / 4) / 2, Math.sin(Math.PI / 4) / 2, 0], [mainK + Math.cos(Math.PI / 4), Math.sin(Math.PI / 4), 0]], 0.014, C.gen, false, false, 8));
    gen.add(tag('R', [mainK / 2, 0.16, 0], 'tagGen'), tag('r', [mainK + 0.62, 0.42, 0], 'tagGen'));
    gen.rotation.y = -Math.min(1, S.sweep) * TAU; gen.position.y = surf.position.y; O.add(gen);
  }
  if (S.show.has('axis')) {   // the axis and the ring through the tube's centers: one pair, or one per torus in the stacked and double views
    const dash = (g, size, gap, x, y) => { const l = g.isLineLoop || false; const o = new (l ? THREE.LineLoop : THREE.Line)(g, new THREE.LineDashedMaterial({ color: C.axis, dashSize: size, gapSize: gap })); o.computeLineDistances(); o.position.set(x, y, 0); O.add(o); };
    const axisG = () => new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -1.9, 0), new THREE.Vector3(0, 1.9, 0)]);
    const ringG = () => { const g = new THREE.BufferGeometry().setFromPoints(circleXZ(mainK).map((q) => new THREE.Vector3(...q))); g.isLineLoop = true; return g; };
    if (dual === 'double') [-mainK, mainK].forEach((x) => { dash(axisG(), 0.12, 0.08, x, 0); dash(ringG(), 0.1, 0.07, x, 0); });
    else { dash(axisG(), 0.12, 0.08, 0, 0); (dual === 'horn' ? [1, -1] : [0]).forEach((y) => dash(ringG(), 0.1, 0.07, 0, y)); }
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
  if (!light) { buildFlows(); updatePrintStats(); }   // the Make it tab's numbers follow what is shown
  syncDualUi();
  invalidate();
}

// switches a dual view does not draw: greyed (the tick is kept for the single torus) with a note saying why
function dualOff(key) {
  const d = S.dual; if (!d) return '';
  if (key === 'marks' || key === 'vill' || key === 'knot') return 'single';
  if (key === 'flow') return d === 'double' ? 'single' : 'own';
  if ((key === 'gen' || key === 'cut') && d === 'double') return 'double';
  return '';
}
const OFF_NAME = { gen: 'the sweeping circle', marks: 'the width bars', vill: 'Villarceau circles', knot: 'the torus knot', flow: 'the flow switch', cut: 'the cut-away' };
function dualOffNote() {
  if (!S.dual) return '';
  const off = [...SHOW.map(([k]) => k), 'cut'].filter(dualOff).map((k) => OFF_NAME[k]), list = off.slice(0, -1).join(', ') + ' and ' + off[off.length - 1];
  return 'Greyed here: ' + list + ' are drawn on the single torus only' + (S.dual === 'double' ? '.' : '; this pair keeps its own flow.') + ' Pick the lit dual again under Dual tori to go back.';
}
function syncDualUi() {
  $$('#exploreBody [data-show]').forEach((c) => { const off = !!dualOff(c.dataset.show); c.disabled = off; c.closest('.tog').classList.toggle('off', off); c.closest('.tog').title = off ? 'Not drawn on this dual view' : ''; });
  const cutOff = !!dualOff('cut');
  ['#cutSel', '#cutSel2'].forEach((q) => { const el = $(q); if (el) { el.disabled = cutOff; el.title = cutOff ? 'No cut on the double torus' : ''; } });
  const n = $('#dualOffNote'); if (n) { n.textContent = dualOffNote(); n.hidden = !S.dual; }
}

// measuring bars under the torus: outer width W, tube T, hole H, and the height h at the side
let markTags = [];
const marksNarrow = matchMedia('(max-width: 699px)');
function buildMarks() {
  const C = COL(), k = S.k, f = facts(k), g = goldOf(k), vals = g ? g.values : {}, grp = new THREE.Group(); grp.name = 'marks';
  // On a narrow screen the model is small, so the full tags would overlap: each bar gets only its letter, just left of its left end (the full text is its title; the values are in the Numbers tab)
  const narrow = marksNarrow.matches, gap = narrow ? 0.65 : 0.5;
  const bar = (x0, x1, y, color, label, key) => {
    grp.add(tubeAlong([[x0, y, 0], [(x0 + x1) / 2, y, 0], [x1, y, 0]], 0.022, color, false, false, 8));
    [x0, x1].forEach((x) => grp.add(tubeAlong([[x, y - 0.09, 0], [x, y, 0], [x, y + 0.09, 0]], 0.016, color, false, false, 4)));
    const full = label + ' = ' + (vals[key] && vals[key] !== fx(f[key]) ? vals[key] + ' ≈ ' : '') + fx(f[key]);
    const t = narrow ? tag(label, [x0 - 0.12, y, 0], 'tagMark tagEnd') : tag(full, [(x0 + x1) / 2, y - 0.2, 0], 'tagMark');
    t.element.style.setProperty('--c', color); t.element.title = full; grp.add(t);
  };
  bar(-(k + 1), k + 1, -1.35, C.W, 'W', 'W');
  bar(k - 1, k + 1, k > 1 + 1e-9 ? -1.35 - 2 * gap : -1.35 - gap, C.T, 'T', 'T');
  if (k > 1 + 1e-9) bar(-(k - 1), k - 1, -1.35 - gap, C.H, 'H', 'H');
  if (g && g.ratios.some((r) => r.a === 'h' || r.b === 'h')) {
    const x = k + 1.35; grp.add(tubeAlong([[x, -1, 0], [x, 0, 0], [x, 1, 0]], 0.022, C.h, false, false, 8));
    [-1, 1].forEach((y) => grp.add(tubeAlong([[x - 0.09, y, 0], [x, y, 0], [x + 0.09, y, 0]], 0.016, C.h, false, false, 4)));
    const t = tag(narrow ? 'h' : 'h = ' + fx(f.h), [x + (narrow ? 0.2 : 0.25), 0, 0], 'tagMark'); t.element.title = 'h = ' + fx(f.h); t.element.style.setProperty('--c', C.h); grp.add(t);
  }
  O.add(grp);
}

// Villarceau circles: radius R, centers r from the axis, in a plane through the center tilted by asin(r/R) (villCircle, js/torus-math.js)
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

// torus knots and links: p turns round the axis (clockwise, seen from above) while q turns round the tube (knotPath, js/torus-math.js);
// with g = gcd(p, q) the line has g closed parts, a knot if g = 1 and else a link of g rings
const KCOL0 = ['#c0392b', '#2f78c4', '#1f9e89', '#b8860b', '#7a4fc9', '#e0553f'], IO0 = { inside: '#2f78c4', outside: '#c0392b', rim: '#b8860b', cut: '#7a4fc9' };
// Knot colors: the defaults above, changed by the pickers in the Knots tab and kept in localStorage 'forms.torus.knotColors' ({ ring: { <i>: hex }, io: { <key>: hex } }, only what was changed)
const KCOL = [...KCOL0], IO = { ...IO0 }, KCUST = { ring: {}, io: {} };
try { const c = JSON.parse(localStorage.getItem('forms.torus.knotColors') || '{}');
  for (const [i, h] of Object.entries(c.ring || {})) if (KCOL0[+i] && normHex(h)) { KCOL[+i] = KCUST.ring[i] = normHex(h); }
  for (const [k, h] of Object.entries(c.io || {})) if (k in IO0 && normHex(h)) { IO[k] = KCUST.io[k] = normHex(h); } } catch (e) {}
const saveKnotColors = () => { try { if (Object.keys(KCUST.ring).length + Object.keys(KCUST.io).length) localStorage.setItem('forms.torus.knotColors', JSON.stringify(KCUST)); else localStorage.removeItem('forms.torus.knotColors'); } catch (e) {} };
let knotGrp = null, knotT0 = 0;
function paintIO(mesh, k) {   // color the line by where it runs: toward the hole (inside) or away from it (outside)
  const P = mesh.geometry.attributes.position, c = new Float32Array(P.count * 3), A = new THREE.Color(IO.inside), B = new THREE.Color(IO.outside);
  for (let i = 0; i < P.count; i++) { const col = Math.hypot(P.getX(i), P.getZ(i)) < k ? A : B; c[3 * i] = col.r; c[3 * i + 1] = col.g; c[3 * i + 2] = col.b; }
  mesh.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); mesh.material.vertexColors = true; mesh.material.color.set('#ffffff'); mesh.material.needsUpdate = true;
}
function buildKnot(light) {
  const K = S.knot, k = S.k, grp = new THREE.Group(); grp.name = 'knot';
  if (K.golden) {   // ratio Φ: the line never closes; 21 turns round the axis are drawn
    const turns = 21, n = Math.round(140 * turns * PHI);
    const pts = Array.from({ length: n }, (_, i) => { const t = i / n * TAU * turns; return onTorus(k, 1, t, PHI * t, 0.04); });
    const m = tubeAlong(pts, 0.03, KCOL[0], false, true, n); m.userData.draw = true; if (S.knotIO) paintIO(m, k); grp.add(m);
  } else {
    const { p, q, rev } = K, g = gcd(p, q), n = knotSteps(p, q), rad = Math.max(p, q) > 21 ? 0.028 : Math.max(p, q) > 13 ? 0.034 : 0.045;
    for (let c = 0; c < g; c++) {
      const m = tubeAlong(knotPath(k, p, q, c, rev, n), rad, KCOL[g > 1 ? c % KCOL.length : 0], true, true, n); m.userData.draw = true;
      if (S.knotIO) paintIO(m, k); grp.add(m);
    }
    if (S.knotCount) buildCount(grp, K, g);
  }
  knotGrp = grp;
  if (light) knotT0 = -1e9; else { knotT0 = performance.now(); if (!V.reduced) grp.children.forEach((m) => m.userData.draw && m.geometry.setDrawRange(0, 0)); }
  O.add(grp);
}
// Count the crossings: the line meets the outer rim (the circle v = 0 round the axis) q times and a cross-section of the tube (u = 0) p times
function buildCount(grp, K, g) {
  const { p, q, rev } = K, k = S.k, s = rev ? -1 : 1, per = TAU / g, wrap = (t) => ((t % per) + per) % per;
  const rim = Array.from({ length: 192 }, (_, i) => onTorus(k, 1, i / 192 * TAU, 0, 0.04)), sec = Array.from({ length: 96 }, (_, i) => onTorus(k, 1, 0, i / 96 * TAU, 0.04));
  grp.add(tubeAlong(rim, 0.012, IO.rim, true, false, 192), tubeAlong(sec, 0.012, IO.cut, true, false, 96));
  const dot = (t, c, color) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), tubeMat(color, false)); m.position.set(...knotPoint(k, p, q, c, rev, t)); grp.add(m); };
  for (let c = 0; c < g; c++) {
    for (let m = 0; m < q / g; m++) dot(wrap((TAU * m - TAU * c / p) / (s * q)), c, IO.rim);   // where the tube angle v is 0
    for (let j = 0; j < p / g; j++) dot(wrap(TAU * j / p), c, IO.cut);                         // where the axis angle u is 0
  }
  const a = tag(q + (q === 1 ? ' crossing' : ' crossings') + ' of the outer rim', [0, 0, k + 1.6], 'tagMark'); a.element.style.setProperty('--c', IO.rim);
  const b = tag(p + (p === 1 ? ' crossing' : ' crossings') + ' of this cross-section', [k, 1.75, 0], 'tagMark'); b.element.style.setProperty('--c', IO.cut);
  grp.add(a, b);
}

// the pictures from the sources
function buildVortex() {   // eight golden spirals in the middle plane, growing by Φ every quarter turn, turning clockwise outward
  const k = S.k, Rmax = k + 1, grp = new THREE.Group(); grp.name = 'vortex';
  for (let a = 0; a < 8; a++) { const pts = []; for (let t = 0; ; t += 0.04) { const rr = 0.03 * Math.pow(PHI, t / (Math.PI / 2)); if (rr > Rmax) break; const ang = a / 8 * TAU + t; pts.push(new THREE.Vector3(rr * Math.cos(ang), 0.003, rr * Math.sin(ang))); }
    grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat(COL().vortex, 0.95, false))); }
  O.add(grp);
}
function buildSeed() {   // circles of radius r with centers on the ring of radius R, and that ring, in the middle plane (at R = r with six: the seed of life's seven)
  const k = S.k, n = S.seedN, grp = new THREE.Group();
  grp.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circleXZ(k, 0.004, 192).map((p) => new THREE.Vector3(...p))), lineMat(COL().seed, 0.9, false)));
  for (let i = 0; i < n; i++) { const a = i / n * TAU, c = [k * Math.cos(a), k * Math.sin(a)];
    grp.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, j) => { const t = j / 96 * TAU; return new THREE.Vector3(c[0] + Math.cos(t), 0.004, c[1] + Math.sin(t)); })), lineMat(COL().seed, 0.9, false))); }
  O.add(grp);
}
function buildVE() {   // a cuboctahedron at the center, its corners just inside the hole's rim (on the sphere of radius r if there is no hole)
  const kk = S.k, s = (kk > 1.2 ? (kk - 1) * 0.94 : 1) / Math.SQRT2, P = [], E = [];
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
    addFlow({ k, y: 1, du: base * 0.5, dv: s * base, colors: ['#b8860b', '#e0553f', '#fff1c7'] });
    addFlow({ k, y: -1, du: -base * 0.5, dv: s * base, colors: ['#9cc3ff', '#2f78c4', '#ffffff'], mirror: true });   // the lower one is the mirror image
  } else if (S.show.has('flow') && S.dual !== 'double') {
    const F = D.flows.find((f) => f.id === S.flow) || D.flows[0], du = exv(String(F.axis)), dv = exv(String(F.tube));
    addFlow({ k, du: base * du, dv: -base * dv, colors: ['#2f78c4', '#e0553f', '#1f9e89', '#fff6df'] });   // −dv: up through the middle, down the outside
  }
}

// the two-holed surface: two tori with the slider's R : r joined smoothly (marching cubes on a signed distance); the field is rebuilt only when R : r changes
let mcK = null;
function buildDouble(k) {
  if (mcK !== null && Math.abs(mcK - k) < 1e-9) return;
  const res = 96, L = 2 * k + 2.2;
  if (!mc) { mc = new MarchingCubes(res, surfMat(S.color, false), false, false, 400000); G.add(mc); }
  mc.isolation = 0; mc.scale.setScalar(L); mcK = k;
  const sd = (x, y, z, cx) => Math.hypot(Math.hypot(x - cx, z) - k, y) - 1, smin = (a, b, h) => { const t = Math.max(h - Math.abs(a - b), 0) / h; return Math.min(a, b) - t * t * h * 0.25; };
  const half = res / 2;
  for (let z = 0; z < res; z++) for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) {
    const X = (x - half) / half * L, Y = (y - half) / half * L, Z = (z - half) / half * L;
    mc.field[x + y * res + z * res * res] = -smin(sd(X, Y, Z, -k), sd(X, Y, Z, k), 0.6);
  }
  mc.update(); mc.material.color.set(S.color);
  // smooth normals from the distance field itself (the cached ones show seams where a cell is coarse)
  const pos = mc.geometry.attributes.position, nor = mc.geometry.attributes.normal, f = (x, y, z) => smin(sd(x, y, z, -k), sd(x, y, z, k), 0.6), e = 1e-3;
  for (let i = 0; i < mc.count; i++) {
    const x = pos.getX(i) * L, y = pos.getY(i) * L, z = pos.getZ(i) * L;
    let nx = f(x + e, y, z) - f(x - e, y, z), ny = f(x, y + e, z) - f(x, y - e, z), nz = f(x, y, z + e) - f(x, y, z - e); const m = Math.hypot(nx, ny, nz) || 1;
    nor.setXYZ(i, nx / m, ny / m, nz / m);
  }
  nor.needsUpdate = true;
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
  if (S.show.has('roll') && !V.reduced && gridLines.visible) { S.rollPhase = (S.rollPhase - dt * 0.45) % TAU; shapeGrid(S.k, S.rollPhase); busy = true; }
  if (flows.length && !V.reduced) { flows.forEach((f) => placeFlow(f, dt)); busy = true; }
  if (knotGrp && knotGrp.parent && !V.reduced) { const e = Math.min(1, Math.max(0, now - knotT0) / 3200);
    knotGrp.children.forEach((m) => { if (!m.userData.draw) return; const c = Math.round(m.geometry.index.count * e / 3) * 3; if (m.geometry.drawRange.count !== c) { m.geometry.setDrawRange(0, c); busy = true; } }); }
  return busy;
});

// ---------- the panels ----------
const sw = (c) => '<span class="sw" style="background:' + c + '"></span>';
const chips = (label, items, attr, cur) => '<div class="chips" role="group" aria-label="' + esc(label) + '">' + items.map(([id, name]) => '<button type="button" data-' + attr + '="' + esc(id) + '" aria-pressed="' + (id === cur) + '">' + esc(name) + '</button>').join('') + '</div>';
const kText = (k) => 'R : r = ' + fx(k, 3) + ', ' + (goldOf(k) ? 'golden ' : '') + kind(k) + ' torus';   // the slider's aria-valuetext
const kLabel = (k) => { const m = D.marks.find((m) => Math.abs(exv(m.k) - k) < 1e-9); return fx(k, 3) + (m && m.label !== '1' ? ' (' + m.label + ')' : ''); };
function sliderHtml(id, typed) {
  return '<div class="kslide"><label for="' + id + '">R : r = <b class="kval">' + kLabel(S.k) + '</b> · <span class="kkind">' + kind(S.k) + ' torus</span></label>'
    + '<input type="range" id="' + id + '" class="kin" min="' + D.range.min + '" max="' + D.range.max + '" step="0.001" value="' + S.k + '" aria-valuetext="' + esc(kText(S.k)) + '" list="kmarks">'
    + '<div class="ticks" aria-hidden="true">' + D.marks.map((m) => '<button type="button" tabindex="-1" data-k="' + esc(m.k) + '" style="left:' + ((exv(m.k) - D.range.min) / (D.range.max - D.range.min) * 100) + '%">' + esc(m.label) + '</button>').join('') + '</div>'
    + (typed ? '<div class="ktype"><label for="' + id + 'T">Or type R : r</label><input type="text" id="' + id + 'T" class="kty" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="1.3, Φ, √5, 2Φ" aria-describedby="' + id + 'H"><span class="fine" id="' + id + 'H" role="status"></span></div>' : '') + '</div>';
}
function bindSlider(root) {
  root.querySelectorAll('.kin').forEach((el) => {
    el.oninput = () => { let k = +el.value; const m = D.marks.find((m) => Math.abs(exv(m.k) - k) < 0.02); if (m) k = exv(m.k); setK(k, true); };
    el.onchange = () => { build(); setHashFromState(); };
  });
  root.querySelectorAll('.ticks button').forEach((b) => b.onclick = () => { setK(exv(b.dataset.k)); setHashFromState(); });
  root.querySelectorAll('.kty').forEach((el) => el.onchange = () => {   // any R : r from 0.1 to 20, as a number or exact text (Φ, √5, 2Φ …)
    const hint = $('#' + el.id.slice(0, -1) + 'H'); let v = NaN;
    try { v = exv(el.value.replace(/(\d),(\d)/g, '$1.$2')); }   // a decimal comma (1,5) reads as 1.5
    catch (e) { /* not exact text */ }
    if (!(v >= 0.1 && v <= 20)) { hint.textContent = 'Try a number from 0.1 to 20, or Φ, √5, 2Φ.'; return; }
    hint.textContent = ''; setK(v); setHashFromState();
  });
}
// a dual view starts at its own R : r (stacked: 1, the horn; double: Φ, so the two holes show); the slider then changes it
function dualK() { if (S.dual === 'horn') setK(1); else if (S.dual === 'double' && S.k <= 1) setK(PHI); }
function setK(k, light) { S.k = k; S.morph = null; S.golden = (goldOf(k) || {}).id || null; syncShape(); build(light); }
function syncShape() {
  $$('.kin').forEach((el) => { if (+el.value !== S.k && document.activeElement !== el) el.value = S.k; el.setAttribute('aria-valuetext', kText(S.k)); });
  $$('.kval').forEach((el) => el.textContent = kLabel(S.k)); $$('.kkind').forEach((el) => el.textContent = kind(S.k) + ' torus');
  $$('.kty').forEach((el) => { if (document.activeElement !== el) el.value = fx(S.k, 6); });
  syncChips(); syncKnots(); renderNumbers(); renderTitleLine();
}
// every chip of one kind shows the state, wherever it stands (tour card, Explore, Golden, Knots, Sources)
function syncChips() {
  const cur = { knot: knotKey(S.knot), golden: S.golden, flow: S.flow, vill: S.vill, dual: S.dual, dir: S.dualDir, seed: String(S.seedN) };
  for (const [a, v] of Object.entries(cur)) $$('[data-' + a + ']').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[a] === v)));
  $$('.gcard[id^="g-"]').forEach((c) => c.classList.toggle('on', c.id === 'g-' + S.golden));
}
function renderTitleLine() { const g = goldOf(S.k); $('#kLine').textContent = 'R : r = ' + kLabel(S.k) + ' · ' + kind(S.k) + (g ? ' · golden' : ''); }

function goldChips() { return chips('Golden tori', D.golden.map((g) => [g.id, g.name]), 'golden', S.golden); }
function knotChips(group) { const g = D.knotGroups.find((x) => x.id === group); return chips(g ? g.name : 'Torus knots', D.knots.filter((k) => !group || k.group === group).map((k) => [k.id, k.name]), 'knot', knotKey(S.knot)); }
function flowChips() { return chips('Flow', D.flows.map((f) => [f.id, f.name]), 'flow', S.flow); }
function villChips() { return chips('Villarceau circles', [['pair', 'One plane'], ['family', 'A family'], ['both', 'Both families']], 'vill', S.vill); }
function dualChips() { return chips('Dual tori', D.duals.map((d) => [d.id, d.name]), 'dual', S.dual); }
function bindChips(root) {
  root.querySelectorAll('[data-golden]').forEach((b) => b.onclick = () => selectGolden(b.dataset.golden));
  root.querySelectorAll('[data-knot]').forEach((b) => b.onclick = () => selectKnot(knotFromId(b.dataset.knot)));
  root.querySelectorAll('[data-open]').forEach((b) => b.onclick = () => { setSheet(true, { focus: true }); setTab(b.dataset.open); });
  root.querySelectorAll('[data-flow]').forEach((b) => b.onclick = () => { S.flow = b.dataset.flow; S.show.add('flow'); refresh(); });
  root.querySelectorAll('[data-vill]').forEach((b) => b.onclick = () => { S.vill = b.dataset.vill; S.show.add('vill'); S.dual = null; if (S.k <= 1) setK(PHI); refresh(); });
  root.querySelectorAll('[data-dual]').forEach((b) => b.onclick = () => { S.dual = S.dual === b.dataset.dual ? null : b.dataset.dual; dualK(); refresh(); V.fitTo(fitR()); setHash(S.dual ? 'dual-' + S.dual : ''); });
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
  if (set.knot) extra += knotChips('fib') + '<p class="note knotNote">' + esc(knotNote()) + '</p><p class="fine"><button type="button" data-open="knots">More knots, and your own p and q ›</button></p>';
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
const knotLabel = (K) => (K.golden ? 'golden winding' : '(' + K.p + ', ' + K.q + ')' + (K.rev ? ', mirrored' : ''));
function knotNote() {
  const K = S.knot; if (K.golden) return 'Turn ratio Φ ≈ 1.618034: the line never closes; 21 turns round the axis are drawn.';
  const I = knotInfo(K.p, K.q), hi = Math.max(K.p, K.q), lo = Math.min(K.p, K.q);
  return 'Turn ratio ' + (hi === lo ? '1' : hi + ' ÷ ' + lo + ' = ' + fx(I.ratio, 6) + ', ' + fx(Math.abs(I.diff), 6) + ' ' + (I.diff > 0 ? 'above' : 'below') + ' Φ') + '.';
}
function dualNote() { const d = D.duals.find((x) => x.id === S.dual); if (!d) return ''; return '<p class="note always">' + esc(d.text) + '</p>' + (d.id === 'horn' ? chips('Flow direction', [['in', 'In at the poles, out at the equator'], ['out', 'Out at the poles, in at the equator']], 'dir', S.dualDir) : ''); }

function apply(set) {
  S.cut = set.cut || 'none'; S.show = new Set(set.show || ['surface', 'grid']); S.dual = set.dual || null;
  if (set.knot) S.knot = knotFromId(set.knot) || S.knot; if (set.flow) S.flow = set.flow; if (set.vill) S.vill = set.vill;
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
// Reset (title card and its closed bar): back to the default golden torus, R : r = Φ, as the page opens. The torus color and spin direction are kept (they have their own controls).
function resetAll() {
  stopPlay();
  Object.assign(S, { knot: knotFromId('5-8'), knotIO: false, knotCount: false, flow: 'both', vill: 'pair', dual: null, dualDir: 'in', seedN: 6, golden: null, rollPhase: 0 });
  setStyle('glass'); V.setSpinSpeed(1.2); V.setSpin(!V.reduced);
  $$('#views button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === 'free')));
  go(-1); opening(); setHash('');
  const t = TABS.find((k) => $('#tab-' + k).getAttribute('aria-selected') === 'true');
  if (t === 'golden') renderGolden(); if (t === 'knots') renderKnots(); if (t === 'numbers') renderNumbers(); if (t === 'sources') renderSources(); if (t === 'make') renderMake();
  toast('Back to the golden torus, R : r = Φ');
}
function opening() { S.i = -1; apply({ k: 'Φ', show: ['surface', 'grid', 'gen', 'axis'], sweep: true }); build(); renderTour(); renderExplore(); syncShape(); }

// Explore pane
const SHOW = [['surface', 'Surface'], ['grid', 'Lines round the tube and the axis'], ['gen', 'The circle that sweeps it, R and r'], ['axis', 'The axis and the ring of centers'], ['marks', 'Width bars (W, T, H)'],
  ['vill', 'Villarceau circles'], ['knot', 'Torus knot'], ['flow', 'Flow over the surface'], ['roll', 'Rings rolling round the tube']];
function renderExplore() {
  const p = $('#exploreBody');
  p.innerHTML = '<details class="sec" open><summary>Shape <span>' + esc(kind(S.k)) + '</span></summary><div class="secBody">' + sliderHtml('kSheet', true)
      + '<p class="fine">Drag, or pick a mark. The slider snaps to the marked proportions. Every length is in units of r = 1.</p></div></details>'
    + '<details class="sec" open><summary>Show <span>' + S.show.size + ' on</span></summary><div class="secBody">'
      + SHOW.map(([k, l]) => '<label class="tog"><input type="checkbox" data-show="' + k + '"' + (S.show.has(k) ? ' checked' : '') + '> ' + esc(l) + '</label>').join('')
      + '<p class="fine dualOff" id="dualOffNote" hidden></p>'
      + '<label class="field"><span>Cut away</span><select id="cutSel2"><option value="none">Nothing</option><option value="quarter">A quarter</option><option value="half">The front half</option></select></label></div></details>'
    + '<details class="sec"' + (S.show.has('vill') ? ' open' : '') + '><summary>Villarceau circles</summary><div class="secBody">' + villChips() + '<p class="fine">' + esc(villNote()) + '</p></div></details>'
    + '<details class="sec"' + (S.show.has('knot') ? ' open' : '') + '><summary>Torus knots <span>' + esc(knotLabel(S.knot)) + '</span></summary><div class="secBody">' + knotChips('fib') + '<p class="fine">' + esc(D.knotText) + '</p><p class="fine knotNote">' + esc(knotNote()) + '</p><p class="fine"><button type="button" data-open="knots">More knots, and your own p and q ›</button></p></div></details>'
    + '<details class="sec"' + (S.show.has('flow') || S.show.has('roll') ? ' open' : '') + '><summary>Flow</summary><div class="secBody">' + flowChips() + '<p class="fine">Round the tube the points rise through the middle and fall down the outside; round the axis they turn clockwise, seen from above. Rings rolling round the tube move the lines of the surface the same way; the torus itself keeps its shape.</p></div></details>'
    + '<details class="sec"' + (S.dual ? ' open' : '') + '><summary>Dual tori <span>' + (S.dual ? esc(D.duals.find((d) => d.id === S.dual).name) : 'off') + '</span></summary><div class="secBody">' + dualChips() + dualNote() + '<p class="fine">Pick the lit one again to go back to the single torus.</p></div></details>'
    + '<details class="sec"><summary>Look</summary><div class="secBody"><label class="field"><span>Style</span><select id="style2"><option value="glass">Glass</option><option value="solid">Solid</option><option value="lines">Lines only</option></select></label>'
      + '<div class="crow" id="colorRow"><span class="cname">Torus color</span><button type="button" class="creset" id="colorReset" aria-label="Back to the default color" title="Back to the default">↺</button></div>'
      + '<label class="field"><span>Spin direction</span><select class="spinDir" id="spinDir2"><option value="cw">↻ Clockwise, seen from above</option><option value="ccw">↺ Counterclockwise</option></select></label>'
      + '<label class="field"><span>Spin speed</span><select id="spinSpeed"><option value="0.5">Slow</option><option value="1.2" selected>Gentle</option><option value="3">Brisk</option></select></label></div></details>';
  $('#cutSel2').value = S.cut; $('#style2').value = S.style;
  $('#cutSel2').onchange = (e) => setCut(e.target.value); $('#style2').onchange = (e) => setStyle(e.target.value);
  p.querySelectorAll('[data-show]').forEach((c) => c.onchange = () => { c.checked ? S.show.add(c.dataset.show) : S.show.delete(c.dataset.show); if (c.dataset.show === 'marks' && c.checked) V.fitTo(fitR()); build(); renderNumbers(); });
  const cf = colorField({ label: 'Torus color', value: S.color, onInput: (h) => { S.color = h; surf.material.color.set(h); if (mc) mc.material.color.set(h); invalidate(); }, onCommit: (h) => { try { localStorage.setItem('forms.torus.color', h); } catch (e) {} } });
  $('#colorRow').insertBefore(cf.el, $('#colorReset'));
  $('#colorReset').onclick = () => { S.color = '#c9a24a'; cf.set(S.color); surf.material.color.set(S.color); if (mc) mc.material.color.set(S.color); try { localStorage.removeItem('forms.torus.color'); } catch (e) {} invalidate(); };
  p.querySelectorAll('select.spinDir').forEach((el) => { el.value = V.spinDir(); el.onchange = () => { V.setSpinDir(el.value); if (!controls.autoRotate) V.setSpin(true); }; });
  $('#spinSpeed').onchange = (e) => V.setSpinSpeed(e.target.value);
  bindChips(p); syncDualUi();
}
function setCut(c) { S.cut = c; $('#cutSel').value = c; const c2 = $('#cutSel2'); if (c2) c2.value = c; applyCut(); build(); }
function setStyle(s) { S.style = s; $('#style').value = s; const s2 = $('#style2'); if (s2) s2.value = s; build(); }

// Golden tab
function renderGolden() {
  $('#pane-golden').innerHTML = '<h2>Golden tori</h2><p>Proportions where two of the widths stand in a golden ratio. Lengths are in units of the tube\'s radius r = 1; W is the outer width, T the tube\'s width, H the hole\'s and h the height. The list holds the ones found so far.</p><div class="box">' + esc(D.limitless.tori) + '</div>'
    + D.golden.map((g) => '<div class="gcard' + (g.id === S.golden ? ' on' : '') + '" id="g-' + esc(g.id) + '"><button type="button" data-golden="' + esc(g.id) + '" aria-pressed="' + (g.id === S.golden) + '"><b>' + esc(g.name) + '</b><small>' + esc(g.line) + '</small></button>'
      + '<p>' + esc(g.text) + '</p><ul class="readout">' + g.ratios.map((r) => '<li style="--c:#b8860b">' + r.a + ' : ' + r.b + ' = <b>' + esc(r.is) + '</b> <span class="fine">≈ ' + fx(exv(r.is), 6) + '</span></li>').join('') + '</ul><p class="fine">' + esc(g.tilt) + '</p></div>').join('')
    + '<h3>A family</h3><p class="fine">' + esc(D.family) + '</p>'
    + '<h3>Fibonacci knots</h3><p class="fine">' + esc(D.knotText) + '</p>' + knotChips('fib') + '<p class="fine knotNote">' + esc(knotNote()) + '</p><p class="fine"><button type="button" data-open="knots">More knots, and your own p and q ›</button></p>'
    + '<p class="fine">Each value is worked out exactly in the data, recomputed here to 1e-12, and checked in SymPy by tools/check-torus.py.</p>';
  bindChips($('#pane-golden'));
}
function selectGolden(id) {
  const g = D.golden.find((x) => x.id === id); if (!g) return;
  S.golden = id; S.dual = null; S.morph = null; S.show.add('surface'); S.show.add('marks'); S.k = exv(g.k);
  build(); syncShape(); renderTour(); renderExplore(); if ($('#tab-golden').getAttribute('aria-selected') === 'true') renderGolden();
  V.setSpin(false); V.fitTo(fitR(), false, [0, 0.12, 1]); setHash('golden-' + id);
}

// Knots tab: presets by family, your own p and q, what is known about the line, and Dan Winter's seven and five
function selectKnot(K) {
  if (!K) return;
  S.knot = K; S.show.add('surface'); S.show.add('knot'); S.dual = null;
  refresh(); setHash('knot-' + knotKey(K));
}
// your own p and q: while typing or dragging only the line is rebuilt (no draw-on, the rest of the page stays put)
function setCustomKnot(p, q, rev) {
  const K = { p, q, rev: !!rev }, full = S.dual || !S.show.has('knot') || S.knot.golden;
  S.knot = K; S.show.add('surface'); S.show.add('knot'); S.dual = null;
  if (full) refresh(); else { build(true); syncShape(); }
  setHash('knot-' + knotKey(K));
}
function knotReadHtml() {
  const K = S.knot;
  if (K.golden) return '<p><b>Golden winding.</b> The line turns Φ times round the tube for each turn round the axis. Φ is not a ratio of whole numbers, so the line never closes: it is no knot or link, but an endless line that comes as close as you like to any point of the surface (a line of irrational slope on a torus is dense). Drawn here for 21 turns round the axis.</p>';
  const I = knotInfo(K.p, K.q), known = (D.knots.find((x) => x.id === knotKey(K)) || {}).known;
  const head = I.unknot ? 'A plain circle.' : I.g === 1 ? 'A knot' + (known ? ': ' + known + '.' : '.') : 'A link of ' + I.g + ' rings' + (known ? ': ' + known : '') + '.';
  const li = [];
  li.push('<b>Turns:</b> p = ' + K.p + ' round the axis, q = ' + K.q + ' round the tube' + (K.rev ? ', the other way round the tube (the mirror image)' : '') + '.');
  li.push('<b>Counts:</b> the line crosses the outer rim ' + K.q + (K.q === 1 ? ' time' : ' times') + ' and any cross-section of the tube ' + K.p + (K.p === 1 ? ' time' : ' times') + '.');
  li.push('<b>Turn ratio:</b> ' + knotNote().replace(/^Turn ratio /, ''));
  if (K.p !== 1 || K.q !== 1) li.push('<b>Lists:</b> ' + (I.seq ? 'neighboring ' + I.seq + ' numbers' + (I.unknot ? ', where the list starts' : '') + '.' : 'not neighbors in the Fibonacci or Lucas lists, so not one of the golden pairs.'));
  if (I.unknot) li.push('With p or q equal to 1 the line can be loosened into a plain circle: it is the unknot.');
  else if (I.g === 1) li.push('<b>Crossings:</b> at least ' + I.crossings + ' in any drawing of this knot (the formula pq − max(p, q), from Murasugi), and the braid drawing has ' + I.drawn + '. <b>Genus:</b> ' + I.genus + ' (the simplest two-sided surface with this knot as its only edge has that many handles).');
  else li.push('<b>Rings:</b> each is a ' + (I.a === 1 || I.b === 1 ? 'plain circle' : '(' + I.a + ', ' + I.b + ') torus knot') + ', and any two link ' + I.linking + (I.linking === 1 ? ' time' : ' times') + '. The braid drawing has ' + I.drawn + ' crossings.');
  if (K.p !== K.q) li.push('(' + K.q + ', ' + K.p + ') is the same ' + (I.g === 1 ? 'knot' : 'link') + ', drawn with the turns swapped.');
  const note = (D.knots.find((x) => x.id === knotKey(K)) || {}).note;
  return '<p><b>' + esc(head) + '</b></p><ul class="plain">' + li.map((x) => '<li>' + x.replace(/&/g, '&amp;') + '</li>').join('') + '</ul>' + (note ? '<p class="fine">' + esc(note) + '</p>' : '');
}
function syncKnots() {
  $$('.knotNote').forEach((el) => el.textContent = knotNote());
  $$('#exploreBody .sec summary span').forEach((el) => { if (el.parentElement.textContent.startsWith('Torus knots')) el.textContent = knotLabel(S.knot); });
  if (!$('#knotRead')) return;
  const K = S.knot, act = document.activeElement;
  for (const [id, v] of [['kP', K.golden ? 1 : K.p], ['kQ', K.golden ? 2 : K.q]]) { const n = $('#' + id), r = $('#' + id + 'R'); if (act !== n && !K.golden) n.value = v; if (act !== r && !K.golden) r.value = v; }
  $('#kRev').checked = !!K.rev; $('#kIO').checked = S.knotIO; $('#kCount').checked = S.knotCount && !K.golden; $('#kCount').disabled = !!K.golden;
  $('#knotRead').innerHTML = knotReadHtml();
  renderKnotColors();
}
const ioSw = (k) => '<span class="sw kSw" data-io="' + k + '" style="background:' + IO[k] + '"></span>';
let kcFrame = 0;
const kcRedraw = () => { if (!kcFrame) kcFrame = requestAnimationFrame(() => { kcFrame = 0; if (S.show.has('knot') && !S.dual) build(true); }); };
function renderKnotColors() {   // one picker a ring drawn (one for a knot, g for a link of g rings), then the hole coloring and the crossing marks
  const box = $('#knotColors'); if (!box) return;
  const K = S.knot, g = K.golden ? 1 : Math.min(gcd(K.p, K.q), KCOL.length);
  const rows = Array.from({ length: g }, (_, i) => ['ring', i, g > 1 ? 'Ring ' + (i + 1) : 'Knot']).concat([['io', 'inside', 'Toward the hole'], ['io', 'outside', 'Away from the hole'], ['io', 'rim', 'Outer rim marks'], ['io', 'cut', 'Cross-section marks']]);
  if (box.dataset.sig === String(g)) return; box.dataset.sig = String(g); box.innerHTML = '';
  for (const [kind, key, name] of rows) {
    const cur = () => (kind === 'ring' ? KCOL[key] : IO[key]), base = kind === 'ring' ? KCOL0[key] : IO0[key];
    const row = document.createElement('div'); row.className = 'crow';
    row.innerHTML = '<span class="cname">' + esc(name) + '</span><button type="button" class="creset" aria-label="' + esc(name) + ': back to the default color" title="Back to the default">↺</button>';
    const rs = row.querySelector('.creset'), mark = () => rs.classList.toggle('none', cur() === base);
    const put = (h) => { if (kind === 'ring') KCOL[key] = h; else { IO[key] = h; $$('.kSw[data-io="' + key + '"]').forEach((e) => e.style.background = h); } mark(); knotColorState(); kcRedraw(); };
    const cf = colorField({ label: name + ' color', value: cur(), onInput: put,
      onCommit: (h) => { put(h); const bag = KCUST[kind]; if (h === base) delete bag[key]; else bag[key] = h; saveKnotColors(); knotColorState(); } });
    rs.onclick = () => { cf.set(base); put(base); delete KCUST[kind][key]; saveKnotColors(); knotColorState(); };
    row.insertBefore(cf.el, rs); mark(); box.appendChild(row);
  }
  knotColorState();
}
const knotColorState = () => { const n = Object.keys(KCUST.ring).length + Object.keys(KCUST.io).length, el = $('#knotColorState'); if (el) el.textContent = n ? n + ' changed' : 'defaults'; };
function renderKnots() {
  const pane = $('#pane-knots'); if (!D) return;
  if ($('#knotRead')) { syncKnots(); return; }
  const max = D.knotMax || KNOT_MAX, W = D.winter, v = 7 * Math.PI / (5 * Math.E);
  const spin = (id, sym, label) => '<div class="spin"><label for="' + id + '">' + label + ', <b>' + sym + '</b></label><div class="spinRow">'
    + '<input type="number" id="' + id + '" min="1" max="' + max + '" step="1" inputmode="numeric" value="1" aria-describedby="knotHint">'
    + '<input type="range" id="' + id + 'R" min="1" max="' + max + '" step="1" value="1" aria-label="' + esc(label) + ' (slider)"></div></div>';
  pane.innerHTML = '<h2>Torus knots</h2><p>' + esc(D.knotLead) + '</p><div class="box">' + esc(D.limitless.knots) + '</div>'
    + '<h3>Make your own</h3><p class="fine">Whole numbers from 1 to ' + max + '. Type one, drag, or use the arrow keys; the line redraws as you go.</p>'
    + spin('kP', 'p', 'Turns round the axis') + spin('kQ', 'q', 'Turns round the tube')
    + '<label class="tog"><input type="checkbox" id="kRev"> Mirror image: turn the other way round the tube</label>'
    + '<div class="row"><button type="button" id="kSwap">Swap p and q</button></div><p class="fine" id="knotHint" role="status"></p>'
    + '<div class="knotRead" id="knotRead" aria-live="polite"></div>'
    + '<label class="tog"><input type="checkbox" id="kIO"> <span>Color by where the line runs: toward the hole ' + ioSw('inside') + ' or away from it ' + ioSw('outside') + '</span></label>'
    + '<label class="tog"><input type="checkbox" id="kCount"> <span>Count the crossings: the outer rim ' + ioSw('rim') + ' and one cross-section ' + ioSw('cut') + '</span></label>'
    + '<details class="sec" id="knotColorSec"><summary>Knot colors <span id="knotColorState"></span></summary><div class="secBody"><div id="knotColors"></div><p class="fine">Your colors are kept in this browser.</p></div></details>'
    + '<h3>Presets</h3><p class="fine">' + esc(D.knotText) + '</p>'
    + D.knotGroups.map((g) => '<h4>' + esc(g.name) + '</h4><p class="fine">' + esc(g.text) + '</p>' + knotChips(g.id)).join('')
    + '<details class="sec"' + (S.knot.p === 5 && S.knot.q === 7 ? ' open' : '') + '><summary>' + esc(W.name) + ' <span>as his claim</span></summary><div class="secBody">'
      + W.text.map((t, i) => '<p class="fine">' + esc(t) + (i === 2 ? ' 7π ÷ 5e = ' + fx(v, 6) + ' and Φ = ' + fx(PHI, 6) + '; they differ by ' + fx(Math.abs(v - PHI), 6) + ', about ' + fx(Math.abs(v - PHI) / PHI * 100, 3) + '%.' : '') + '</p>').join('')
      + '<ul class="plain">' + W.sources.map((x) => '<li><a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.title) + '</a> <span class="fine">· ' + esc(x.by) + '</span></li>').join('') + '</ul></div></details>';
  const num = (id, key) => {
    const n = $('#' + id), r = $('#' + id + 'R'), other = () => (key === 'p' ? (S.knot.golden ? 2 : S.knot.q) : (S.knot.golden ? 1 : S.knot.p));   // the other number is the knot's own, not a half-typed box
    const take = (raw) => { const x = Number(raw); if (!Number.isInteger(x) || x < 1 || x > max) { $('#knotHint').textContent = 'Whole numbers from 1 to ' + max + '.'; return; }
      $('#knotHint').textContent = ''; r.value = x; n.value = raw === '' ? '' : x; const rev = $('#kRev').checked; setCustomKnot(key === 'p' ? x : other(), key === 'q' ? x : other(), rev); };
    n.oninput = () => { if (n.value !== '') take(n.value); }; n.onchange = () => { if (n.value === '' || !Number.isInteger(+n.value)) { $('#knotHint').textContent = ''; syncKnots(); } };
    r.oninput = () => take(r.value);
  };
  num('kP', 'p'); num('kQ', 'q');
  $('#kRev').onchange = (e) => { if (S.knot.golden) return; setCustomKnot(S.knot.p, S.knot.q, e.target.checked); };
  $('#kSwap').onclick = () => { if (!S.knot.golden) setCustomKnot(S.knot.q, S.knot.p, S.knot.rev); };
  $('#kIO').onchange = (e) => { S.knotIO = e.target.checked; build(true); };
  $('#kCount').onchange = (e) => { S.knotCount = e.target.checked; S.show.add('knot'); build(true); };
  bindChips(pane); syncKnots(); syncChips();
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
  if (!$('#numBody')) { pane.innerHTML = '<h2>Checker</h2><p>The measures of the torus on the slider, in units of the tube\'s radius r = 1 (areas in r², volumes in r³). On a golden torus the exact values come from the data and are recomputed here; elsewhere move the slider to a mark for them.</p>' + sliderHtml('kNum', true) + '<div id="numBody"></div>'; bindSlider(pane); }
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
    if (p.dual) { S.dual = c.checked ? p.dual : null; dualK(); build(); V.fitTo(fitR()); }
    else if (c.checked) { S.dual = null; S.cut = 'none'; applyCut(); $('#cutSel').value = 'none'; if (p.k) { S.k = exv(p.k); S.golden = null; } S.show = new Set(p.show || ['surface', p.id]); V.fitTo(fitR(), false, p.view === 'top' ? [0.05, 1, 0.3] : [0.5, 0.45, 0.8]); }
    else S.show.delete(p.id);
    build(); syncShape(); renderExplore(); renderSources(); });
  bindChips($('#pane-sources'));
}

// ---------- Make it tab: an STL of what is shown, and a screenshot (the Platonic Solids page's dlBlob, saveMsg, snapshot) ----------
// The STL is in millimeters, z up, standing on the bed. The surface is printed as a closed solid: a ring torus as it is; a horn or spindle torus as its outer
// surface (the apple), since the inner lemon is hidden inside it. A knot is a tube sunk partly into the surface, or a free-standing tube when the surface is off.
const LATHE_N = 144, PROF_N = 72;
function trisOf(geo, f = (x, y, z) => [x, y, z]) {   // a BufferGeometry as a flat list of triangles (9 numbers each), each point mapped by f
  const P = geo.attributes.position, I = geo.index, n = I ? I.count : (geo.drawRange.count !== Infinity ? Math.min(geo.drawRange.count, P.count) : P.count), out = [];
  for (let i = 0; i < n; i++) { const j = I ? I.getX(i) : i; out.push(...f(P.getX(j), P.getY(j), P.getZ(j))); }
  return out;
}
function signedVol(t) { let v = 0; for (let i = 0; i < t.length; i += 9) v += t[i] * (t[i + 4] * t[i + 8] - t[i + 5] * t[i + 7]) - t[i + 1] * (t[i + 3] * t[i + 8] - t[i + 5] * t[i + 6]) + t[i + 2] * (t[i + 3] * t[i + 7] - t[i + 4] * t[i + 6]); return v / 6; }
function outward(t) { if (signedVol(t) < 0) for (let i = 0; i < t.length; i += 9) for (let j = 0; j < 3; j++) { const a = t[i + 3 + j]; t[i + 3 + j] = t[i + 6 + j]; t[i + 6 + j] = a; } return t; }
function shellTris(k, y0) {   // the solid's surface for R : r = k (r = 1), its center at height y0
  let prof;
  if (k > 1 + 1e-9) prof = Array.from({ length: PROF_N + 1 }, (_, i) => { const v = -Math.PI / 2 + i / PROF_N * TAU; return new THREE.Vector2(k + Math.cos(v), Math.sin(v)); });
  else { const v0 = Math.acos(-k), hh = Math.sqrt(Math.max(0, 1 - k * k));   // the outer arc, from the bottom point on the axis round to the top one
    prof = Array.from({ length: PROF_N + 1 }, (_, i) => { const v = -v0 + i / PROF_N * 2 * v0; return new THREE.Vector2(Math.max(0, k + Math.cos(v)), Math.sin(v)); });
    prof[0].set(0, -hh); prof[PROF_N].set(0, hh); }
  const g = new THREE.LatheGeometry(prof, LATHE_N), t = outward(trisOf(g, (x, y, z) => [x, y + y0, z])); g.dispose(); return t;
}
function tubeTris(pts, rad, closed) {   // a tube round a line on the torus, with flat ends when it is open
  const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), closed, 'centripetal');
  const g = new THREE.TubeGeometry(curve, Math.max(96, Math.min(pts.length * 2, 6000)), rad, 12, closed), t = trisOf(g);
  if (!closed) for (const end of [0, 1]) {   // fan caps from the end ring's own points
    const P = g.attributes.position, ring = 13, base = end ? P.count - ring : 0, c = curve.getPointAt(end);
    for (let i = 0; i < ring - 1; i++) { const a = base + i, b = base + i + 1, A = [P.getX(a), P.getY(a), P.getZ(a)], B = [P.getX(b), P.getY(b), P.getZ(b)];
      t.push(...(end ? [c.x, c.y, c.z, ...B, ...A] : [c.x, c.y, c.z, ...A, ...B])); }
  }
  g.dispose(); return outward(t);
}
function printParts() {   // [name, triangles in model units (r = 1, y up)] for what is showing
  const parts = [], k = S.k, dual = S.dual, onSurf = S.show.has('surface') && S.style !== 'lines';
  if (onSurf && dual !== 'double') {
    parts.push(['torus', shellTris(k, dual === 'horn' ? 1 : 0)]);
    if (dual === 'horn') parts.push(['lower torus', shellTris(k, -1)]);   // the nested inner torus lies inside the outer one, so it is left out
  }
  if (onSurf && dual === 'double') { buildDouble(k); const L = mc.scale.x; parts.push(['double torus', outward(trisOf(mc.geometry, (x, y, z) => [x * L, y * L, z * L]))]); }
  if (S.show.has('knot') && !dual) {
    const K = S.knot, rad = Math.max(onSurf ? 0.07 : 0.1, S.pDia / 2 / printScale()), lift = onSurf ? rad * 0.35 : 0;
    if (K.golden) { const turns = 21, n = Math.round(140 * turns * PHI); parts.push(['golden winding', tubeTris(Array.from({ length: n }, (_, i) => { const t = i / n * TAU * turns; return onTorus(k, 1, t, PHI * t, lift); }), rad, false)]); }
    else { const g = gcd(K.p, K.q), n = knotSteps(K.p, K.q); for (let c = 0; c < g; c++) parts.push([g > 1 ? 'ring ' + (c + 1) : 'knot', tubeTris(knotPath(k, K.p, K.q, c, K.rev, n, lift), rad, true)]); }
  }
  return parts;
}
function modelBox() {   // the extent of what is printed, in model units, before the knot's own thickness
  const k = S.k, d = S.dual, onSurf = S.show.has('surface') && S.style !== 'lines', w = 2 * (k + 1);
  if (onSurf && d === 'double') return Math.max(4 * k + 2, 2);
  if (onSurf && d === 'horn') return Math.max(w, 4);
  return Math.max(w, 2);
}
const printScale = () => S.pSize / modelBox();   // millimeters per model unit (r = 1)
function printMesh() {   // triangles in millimeters, z up, standing on the bed
  const parts = printParts(); if (!parts.length) return null;
  const sc = printScale(), all = []; let mnY = Infinity;
  for (const [, t] of parts) for (let i = 1; i < t.length; i += 3) mnY = Math.min(mnY, t[i]);
  for (const [, t] of parts) for (let i = 0; i < t.length; i += 3) all.push(t[i] * sc, -t[i + 2] * sc, (t[i + 1] - mnY) * sc);
  return { tris: all, n: all.length / 9, names: parts.map((x) => x[0]), scale: sc, mb: (84 + 50 * all.length / 9) / 1048576 };
}
function stlBinary(m) {
  const n = m.n, buf = new ArrayBuffer(84 + 50 * n), dv = new DataView(buf), t = m.tris;
  new Uint8Array(buf, 0, 80).set(new TextEncoder().encode('Torus, golden section. Units: mm'));
  dv.setUint32(80, n, true);
  for (let i = 0; i < n; i++) {
    const o = 84 + 50 * i, j = 9 * i, ux = t[j + 3] - t[j], uy = t[j + 4] - t[j + 1], uz = t[j + 5] - t[j + 2], vx = t[j + 6] - t[j], vy = t[j + 7] - t[j + 1], vz = t[j + 8] - t[j + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1;
    [nx / L, ny / L, nz / L, t[j], t[j + 1], t[j + 2], t[j + 3], t[j + 4], t[j + 5], t[j + 6], t[j + 7], t[j + 8]].forEach((x, q) => dv.setFloat32(o + 4 * q, x, true));
  }
  return buf;
}
function stlAscii(m) {
  const t = m.tris, f = (a) => a.map((x) => x.toFixed(4)).join(' '), lines = ['solid torus'];
  for (let i = 0; i < m.n; i++) { const j = 9 * i; lines.push(' facet normal 0 0 0', '  outer loop', '   vertex ' + f(t.slice(j, j + 3)), '   vertex ' + f(t.slice(j + 3, j + 6)), '   vertex ' + f(t.slice(j + 6, j + 9)), '  endloop', ' endfacet'); }
  lines.push('endsolid torus'); return lines.join('\n');
}
let DL = null;   // the host's save service where there is one (the artifact viewer); resolved in the background
try { if (typeof claude !== 'undefined' && claude.use) claude.use('downloads').then((d) => { DL = d || null; }, () => {}); } catch (e) {}
function dlBlob(blob, name) {   // resolves to 'saved', 'declined' or 'failed'
  if (DL) return DL.save({ filename: name, data: blob }).then(() => 'saved', (e) => (e && e.code === 'declined' ? 'declined' : 'failed'));
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  return Promise.resolve('saved');
}
const saveMsg = (r, ok) => r === 'saved' ? ok : r === 'declined' ? 'Not saved.' : 'Could not save here. Try Copy STL text, or open the page in a browser.';
const fileStem = () => 'torus-' + (S.dual ? 'dual-' + S.dual : (goldOf(S.k) ? 'golden-' + goldOf(S.k).id : 'k' + fx(S.k, 3).replace('.', '_'))) + (S.show.has('knot') && !S.dual ? '-knot-' + knotKey(S.knot) : '');
function snapshot() {   // the canvas as drawn now, without the view offset the panels cause, on a flat page-colored ground
  camera.clearViewOffset(); camera.updateProjectionMatrix(); renderer.render(scene, camera);
  const w = renderer.domElement.width, h = renderer.domElement.height, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = isDark() ? '#12131a' : '#f4efe4'; g.fillRect(0, 0, w, h); g.drawImage(renderer.domElement, 0, 0);
  invalidate(); return c;
}
function updatePrintStats() {
  const el = $('#printStats'); if (!el || $('#pane-make').hidden) return;
  const parts = printParts();
  if (!parts.length) { el.innerHTML = '<li style="--c:#c43c2a">Nothing to print is showing. Switch the surface or a torus knot on under Explore.</li>'; return; }
  const n = parts.reduce((a, [, t]) => a + t.length / 9, 0), sc = printScale(), k = S.k, onSurf = parts.some(([nm]) => /torus/.test(nm));
  const lis = ['<li>Prints: ' + esc(parts.map((x) => x[0]).join(', ')) + '</li>', '<li>Scale: r = 1 is ' + fx(sc, 2) + ' mm, so the tube is ' + fx(2 * sc, 1) + ' mm wide · about ' + n.toLocaleString() + ' triangles, ' + fx((84 + 50 * n) / 1048576, 1) + ' MB</li>'];
  const warn = [];
  if (onSurf && Math.abs(k - 1) < 1e-9) warn.push('A horn torus closes to a point at the center, which prints as a thin pinch.');
  else if (onSurf && k < 1) warn.push('A spindle torus overlaps itself; the print is its outer surface, with the inner lemon inside it.');
  if (onSurf && k > 1 && 2 * (k - 1) * sc < 3) warn.push('The hole is under 3 mm across; it may close up in print.');
  if (S.show.has('knot') && !S.dual && S.pDia < 1) warn.push('A knot thinner than about 1 mm often fails to print; that depends on the material and the printer.');
  if (S.pSize > 200) warn.push('Longer than the build volume of many desktop printers, which is often around 200 mm. Check yours.');
  el.innerHTML = lis.join('') + warn.map((x) => '<li style="--c:#c43c2a">' + esc(x) + '</li>').join('');
}
function renderMake() {
  const pane = $('#pane-make');
  pane.innerHTML = '<h2>Print or capture what is on screen</h2><p>The STL is the torus as it is shown now: the surface as a closed solid, and a torus knot as a tube set into it (or on its own when the surface is off). Lines, flows, bars and labels are left out, and the cut-away is not cut. Sizes are in millimeters.</p>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="field"><span>Longest side (mm)</span><input id="pSize" type="number" min="10" max="400" step="1" value="' + S.pSize + '"></label><label class="field"><span>Knot thickness (mm)</span><input id="pDia" type="number" min="0.2" max="10" step="0.1" value="' + S.pDia + '"></label></div>'
    + '<ul class="readout" id="printStats"></ul>'
    + '<div class="btnrow"><button id="dlStl">Download STL</button><button id="cpStl" title="For when a download is blocked">Copy STL text</button><button id="snap">Screenshot</button></div><div id="snapOut"></div>'
    + '<p class="fine">Printers have limits: about 1 mm is a common minimum for a thin part, and it depends on the material and process. The model also has to fit the build volume, often around 200 mm on a side for desktop printers. Where a knot crosses itself or meets the surface, the slicer normally merges the parts. Labels are not in the screenshot.</p>'
    + '<p class="foot">By Giacomo Aureo. Made with AI.</p>';
  $('#pSize').onchange = (e) => { const v = parseFloat(e.target.value); if (v > 0) S.pSize = v; updatePrintStats(); };
  $('#pDia').onchange = (e) => { const v = parseFloat(e.target.value); if (v > 0) S.pDia = v; updatePrintStats(); };
  $('#dlStl').onclick = () => { const m = printMesh(); if (!m) return toast('Nothing to print is showing.'); dlBlob(new Blob([stlBinary(m)], { type: 'model/stl' }), fileStem() + '.stl').then((r) => toast(saveMsg(r, 'STL saved: ' + m.n.toLocaleString() + ' triangles, ' + fx(m.mb, 1) + ' MB.'))); };
  $('#cpStl').onclick = () => { const m = printMesh(); if (!m) return toast('Nothing to print is showing.'); try { navigator.clipboard.writeText(stlAscii(m)).then(() => toast('STL text copied. Paste it into a file ending in .stl.'), () => toast('Copy was blocked here.')); } catch (e) { toast('Copy was blocked here.'); } };
  $('#snap').onclick = () => {
    const c = snapshot(), url = c.toDataURL('image/png');
    $('#snapOut').innerHTML = '<div class="snapBox"><img alt="Screenshot of the torus as shown" src="' + url + '" style="display:block;width:100%;height:auto;border-radius:8px"><div class="btnrow" style="margin:8px 0 0"><button id="dlPng">Download PNG</button><button id="cpPng">Copy image</button></div></div>';
    $('#dlPng').onclick = () => c.toBlob((b) => dlBlob(b, fileStem() + '.png').then((r) => toast(saveMsg(r, 'Screenshot saved.'))));
    $('#cpPng').onclick = () => c.toBlob((b) => { try { navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(() => toast('Image copied.'), () => toast('Copy was blocked here.')); } catch (e) { toast('Copy was blocked here.'); } });
  };
  updatePrintStats();
}

const TABS = ['explore', 'golden', 'knots', 'numbers', 'sources', 'make'];
// ---------- hash: #step-n, #golden-<id>, #knot-<p>-<q>[m], #knot-golden, #dual-<id>, #explore, #golden, #knots, #numbers, #sources ----------
let hashBusy = false;
function setHash(h) { hashBusy = true; try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (e) {} setTimeout(() => hashBusy = false, 0); }
function setHashFromState() { const g = goldOf(S.k); if (g && S.show.has('marks')) setHash('golden-' + g.id); else if (/^#golden-/.test(location.hash)) setHash(''); }   // off a golden torus, the old #golden- link no longer fits
function fromHash() {
  let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch (e) { /* a stray % in the link: read it as typed */ } let m;
  const stepWith = (key) => Math.max(0, D.steps.findIndex((s) => s.set[key]));   // the tour step that shows knots (set.knot) or dual tori (set.dual)
  if ((m = /^step-(\d+)$/.exec(h))) return go(+m[1] - 1);
  if ((m = /^golden-([\w-]+)$/.exec(h))) { go(-1); return selectGolden(m[1]); }
  if ((m = /^knot-([\w-]+)$/.exec(h)) && knotFromId(m[1])) { go(stepWith('knot')); S.knot = knotFromId(m[1]); refresh(); return setHash(h); }
  if ((m = /^dual-(\w+)$/.exec(h)) && D.duals.some((d) => d.id === m[1])) { go(stepWith('dual')); S.dual = m[1]; dualK(); refresh(); V.fitTo(fitR()); return setHash(h); }   // an unknown id falls through to the opening
  if (TABS.includes(h)) { go(-1); setSheet(true); setTab(h); return setHash(h); }   // go(-1) first: the info card must show its opening text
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
  let why = 'the request did not get through';   // what went wrong, for the still page that stands in
  try { const r = await fetch(new URL('../data/torus.json?v=7', import.meta.url)); why = 'the server answered ' + r.status; if (!r.ok) throw new Error(r.status); why = 'the file is damaged'; D = await r.json(); }
  catch (e) { console.error('Torus data not loaded:', e); $('#dataWhy').textContent = why; $('#noGLWhy').hidden = true; $('#dataNote').hidden = false; $('#dataRetry').onclick = () => location.reload(); showFallback(); loaded('__toReady'); return; }
  ({ setSheet, setTab } = bindShell(V, { tabs: TABS, fitR, onTab: (t) => { if (t === 'golden') renderGolden(); if (t === 'knots') { if (!S.show.has('knot') || S.dual) { S.show.add('surface'); S.show.add('knot'); S.dual = null; refresh(); } renderKnots(); } if (t === 'numbers') renderNumbers(); if (t === 'sources') renderSources(); if (t === 'make') renderMake(); } }));
  const dl = document.createElement('datalist'); dl.id = 'kmarks'; dl.innerHTML = D.marks.map((m) => '<option value="' + exv(m.k) + '">').join(''); document.body.appendChild(dl);
  $$('#views button').forEach((b) => b.onclick = () => views(b.dataset.v));
  $('#cutSel').onchange = (e) => setCut(e.target.value);
  addEventListener('keydown', (e) => {   // the arrow keys step the tour, as on Platonic Solids; the tabs, sliders and the focused model use them themselves
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest('input,select,textarea'))) return;
    if (e.key === 'ArrowRight' && S.i < D.steps.length - 1) go(S.i + 1); else if (e.key === 'ArrowLeft' && S.i >= 0) go(S.i - 1);
  });
  $('#style').onchange = (e) => setStyle(e.target.value);
  $$('.resetTo').forEach((b) => b.onclick = resetAll);
  marksNarrow.addEventListener('change', () => { if (S.show.has('marks')) build(); });
  const mq = matchMedia('(prefers-color-scheme: dark)'); const recolor = () => build(); mq.addEventListener('change', recolor);
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  addEventListener('hashchange', () => { if (!hashBusy) fromHash(); });
  renderExplore();
  fromHash();
  V.fitTo(fitR(), true); V.start(); loaded('__toReady');
}
main();
window.__to = { camera, S, exv, KCOL, IO, KCUST, printParts, printMesh, stlBinary, signedVol, fileStem, snapshot, facts, go, selectGolden, selectKnot, setCustomKnot, knotInfo, setK, build, O, G, get mc() { return mc; }, get D() { return D; } };
