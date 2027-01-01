// archimedean-solids.js · the Archimedean Solids page of the Forms site, on the shared viewer (js/viewer3d.js).
// One of the 13 solids at a time, built by js/archimedean-math.js from the exact text in data/archimedean-solids.json:
// the picker, sliders that cut, expand and twist a Platonic solid into them (with what holds still while it moves), a map of the same positions, three looks, a color for each kind of face, the center point, the unit switch, views onto a face, a corner or an edge, and the numbers.
import { createViewer, bindShell, toast, loaded, showFallback, THREE } from './viewer3d.js?v=7';
import { colorField, normHex } from './color-picker.js?v=1';
import { exact, constantsOf, solidFor, familyOf, shapeAt, factsAt, normalOf, routeIn, toMap, fromMap, turnOf, snubOf } from './archimedean-math.js?v=1';
import { initLayers, LAYER_DEFAULTS } from './archimedean-layers.js?v=3';
import { initGolden } from './archimedean-golden.js?v=11';
import { initSpace } from './archimedean-space.js?v=2';
import { initMake } from './archimedean-make.js?v=3';
import { capTurned } from './archimedean-forms.js?v=1';
import { add, mul, len, unit, dot, uniq, solidOf } from './polyhedra.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dec = (v, d = 4) => v.toFixed(d);
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };

// ---------- names and settings ----------
const POLY = { 3: ['triangle', 'triangles'], 4: ['square', 'squares'], 5: ['pentagon', 'pentagons'], 6: ['hexagon', 'hexagons'], 8: ['octagon', 'octagons'], 10: ['decagon', 'decagons'] };
const sidesN = Object.keys(POLY).map(Number);
const LOOKS = ['glass', 'solid', 'struts'];
// a unit is a length of the solid shown that counts as 1; `of` gives it in edges
const UNITS = {
  edge: { label: 'The edge', line: 'edge = 1', of: () => 1 },
  corner: { label: 'The radius of the sphere through the corners', line: 'corner radius = 1', of: (e) => num(e.cornerRadius) },
  mid: { label: 'The radius of the sphere touching the edges', line: 'edge-sphere radius = 1', of: (e) => num(e.edgeRadius) },
};
const DEFAULTS = { look: 'glass', unit: 'edge', center: true, hold: 'start', ghost: true, corners: false, ...LAYER_DEFAULTS };
// id: the Archimedean solid shown, null at a Platonic solid or between stops. from, move, u: the slide's Platonic solid, its route (data routes) and the position on it, 0 to 1. w: a place on the map off every slider (three weights), else null. hand: of the snubs.
// sliding: false shows the solid on its own, filling the screen; true draws the slide (its ghost, its held size).
const S = { id: null, last: null, from: null, move: 'cut', u: 0, w: null, hand: 'left', sliding: false, ...DEFAULTS, faceTurn: -1 };
let D = null, NAMES = {};
const num = (t) => exact(t, NAMES);
const entryOf = (id) => D.solids.find((e) => e.id === id);
const at = () => entryOf(S.id);
const platonic = (id) => D.platonic.find((e) => e.id === id);

// ---------- viewer ----------
const V = createViewer({ fov: 38, camPos: [2.6, 1.9, 5.2], spinSpeed: 1.2 });
const { camera, invalidate, strutMatrices, ballMatrices, CYL, BALL } = V;
const G = new THREE.Group(); V.world.add(G);
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const SIZE = 2.2;   // every solid is drawn with its corners on a sphere of this radius, so all 13 fill the screen alike
const fitR = () => SIZE * (S.sliding && cornersOn() ? 1.18 : 1.04) * (LY ? LY.reach() : 1);
let LY = null, GO = null, SP = null, MK = null;   // the layers, the Golden, Space and Make tabs, once the data is here

// ---------- colors: one for each kind of face, the edges and the center point ----------
const BASE = { 3: '#d9a93a', 4: '#2f78c4', 5: '#c8452f', 6: '#1f9e89', 8: '#7a4fc9', 10: '#b8437c', center: '#e0553f', gLong: '#e0a010', gShort: '#d23b2a', gMid: '#2f78c4', gExtra: '#8a3fc9', gPoint: '#2b2118' };   // g…: what the Golden tab draws
const baseColor = (k) => (k === 'edge' ? (isDark() ? '#e6d6b4' : '#4a3621') : BASE[k]);
const CUST = {};   // only what the visitor changed, kept in this browser; not part of a link
try { for (const [k, v] of Object.entries(JSON.parse(store.get('forms.archimedean.colors') || '{}'))) if ((k in BASE || k === 'edge') && normHex(v)) CUST[k] = normHex(v); } catch (e) {}
const GOLD_ROWS = [['gLong', 'Longer part'], ['gShort', 'Shorter part'], ['gMid', 'Middle and guide lines'], ['gExtra', 'Construction lines'], ['gPoint', 'Points']];
const colorOf = (k) => CUST[k] || baseColor(k);
const saveColors = () => store.set('forms.archimedean.colors', Object.keys(CUST).length ? JSON.stringify(CUST) : null);
function paint() {   // colors alone, so a pick shows while it is dragged
  for (const n of sidesN) document.documentElement.style.setProperty('--f' + n, colorOf(n));
  for (const [k] of GOLD_ROWS) document.documentElement.style.setProperty('--' + k, colorOf(k)); if (GO && LY) GO.recolor();
  for (const m of faceMeshes) {
    const [a, b, w] = m.userData.mix || [m.userData.n, 0, 0], c = new THREE.Color(colorOf(a)); if (w) c.lerp(new THREE.Color(colorOf(b)), w);
    for (const o of [m, ...m.children]) o.material.color.copy(c);
  }
  if (edgeMat) edgeMat.color.set(colorOf('edge'));
  centerMat.color.set(colorOf('center')); if (ghostMat) ghostMat.color.set(colorOf('edge')); invalidate();
}
// a small regular polygon in its face color, one side level at the bottom
const polyPts = (n) => Array.from({ length: n }, (_, i) => { const a = Math.PI / 2 + Math.PI / n + i / n * 2 * Math.PI; return (10 + 8.6 * Math.cos(a)).toFixed(2) + ',' + (10 + 8.6 * Math.sin(a)).toFixed(2); }).join(' ');
const glyph = (n) => '<svg class="poly" viewBox="0 0 20 20" aria-hidden="true"><polygon points="' + polyPts(n) + '" style="fill:var(--f' + n + ')"/></svg>';
const cfgHtml = (e) => '<span class="cfg" aria-hidden="true">' + e.config.split('.').map(glyph).join('') + '</span>';

// ---------- the model ----------
const built = new Map();   // each solid is built once
const modelOf = (id) => { const e = entryOf(id), key = e.chiral ? id + ' ' + S.hand : id; if (!built.has(key)) built.set(key, e.chiral ? snubOf(e, NAMES, S.hand) : solidFor(e, NAMES)); return built.get(key); };
let faceMeshes = [], edgeMat = null, ghostMat = null, model = null;
const centerMat = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true });   // drawn last, so it shows through solid faces too
const centerMark = new THREE.Mesh(BALL, centerMat); centerMark.scale.setScalar(0.055); centerMark.renderOrder = 10; V.world.add(centerMark);
function clearModel() {
  G.traverse((o) => { if (o.isMesh || o.isLineSegments) { if (o.geometry !== CYL && o.geometry !== BALL) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); o.material.dispose(); } }); G.clear();
  faceMeshes = []; ghostMat = null; cut = null;
}
// faces of one kind: a near side and, in glass, a fainter far side, so a near face keeps its own color
function faceMesh(g) {
  const glass = S.look === 'glass', mat = (side, opacity) => new THREE.MeshStandardMaterial({ roughness: glass ? 0.45 : 0.7, metalness: 0.05, envMapIntensity: 0.45, side, transparent: opacity < 1, opacity, depthWrite: opacity === 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const m = new THREE.Mesh(g, mat(THREE.FrontSide, glass ? 0.72 : 1)); m.renderOrder = 2;
  if (glass) { const far = new THREE.Mesh(g, mat(THREE.BackSide, 0.4)); far.renderOrder = 1; m.add(far); }
  G.add(m); return m;
}
const geoOf = (n) => { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 9), 3)); return g; };   // n triangles
const LOOK_R = { struts: 1, glass: 0.5, solid: 0.36 };
function build() {
  clearModel(); centerMark.visible = S.center && !S.fill;
  if (S.fill) { model = modelOf(S.id); shownR = SIZE; const b = SP.build(); faceMeshes = b.meshes; edgeMat = b.edge; paint(); LY.draw(); return; }
  if (S.sliding) { buildCut(); place(); return; }
  if (S.near !== null) {
    const { k, segs, meshes, pts } = LY.buildNear(); model = LY.nearSolid(); shownR = SIZE; faceMeshes = meshes;
    edgeMat = new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.4 }); const r = Math.min(0.055, 0.075 * k) * LOOK_R[S.look], a = new THREE.InstancedMesh(CYL, edgeMat, segs.length), b = new THREE.InstancedMesh(BALL, edgeMat, pts.length);
    strutMatrices(a, segs, r); ballMatrices(b, pts, r * 1.45); G.add(a, b); paint(); LY.draw(); return;
  }
  model = modelOf(S.id);
  const k = SIZE / len(model.V[0]), P = model.V.map((p) => mul(p, k));
  shownR = SIZE;
  if (S.look !== 'struts') faceMeshes = at().faces.map(({ n }) => {
    const F = model.F.filter((f) => f.idx.length === n), g = geoOf(F.length * (n - 2)); let i = 0;
    for (const f of F) for (let j = 1; j < n - 1; j++) for (const q of [0, j, j + 1]) { g.attributes.position.setXYZ(i, ...P[f.idx[q]]); g.attributes.normal.setXYZ(i++, ...f.n); }
    const m = faceMesh(g); m.userData.n = n; return m;
  });
  const r = Math.min(0.055, 0.075 * k) * LOOK_R[S.look];   // k is also the drawn edge length
  edgeMat = new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.4 });
  const struts = new THREE.InstancedMesh(CYL, edgeMat, model.E.length), joints = new THREE.InstancedMesh(BALL, edgeMat, P.length);
  strutMatrices(struts, model.E.map(([a, b]) => [P[a], P[b]]), r); ballMatrices(joints, P, r * 1.45);
  G.add(struts, joints); paint(); LY.draw();
}

// ---------- the slides: one fixed set of corners, faces and edges for each kind of move, moved in place ----------
const HOLD_C = '#7a4fc9';
const fams = new Map(), routes = new Map();
const everything = () => [...D.solids, ...D.platonic];
const routeInfo = (move) => D.routes.find((r) => r.id === move);
function famOf(from) {
  if (!fams.has(from)) {
    const P = solidFor(platonic(from), NAMES), fam = familyOf(P), dual = platonic(from).dual, cutTo = (a) => D.cuts.find((c) => c.from === a && c.t !== '1/2').to, by = (how) => everything().find((e) => (e.from || []).some(([a, h]) => a === from && h === how)).id;
    // the solid at each named point of the triangle
    fam.ids = { v: from, e: D.cuts.find((c) => c.from === from && c.t === '1/2').to, f: dual, cutP: cutTo(from), cutQ: cutTo(dual), expand: by('expand'), both: by('cut both'), snub: by('expand and twist') };
    fam.whole = factsAt(fam, [1, 0, 0]); fam.dual = dual;
    // how large each held size may be drawn, so that every shape of the family stays on screen; one scale for all its sliders, so they can be compared
    const seen = Object.values(fam.at).map((w) => factsAt(fam, w)), N = 16; seen.push(factsAt(fam, fam.at.snub, 'left'));
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) seen.push(factsAt(fam, fromMap(fam, [i / N, j / N, (N - i - j) / N])));
    fam.most = {}; for (const h in HELD) fam.most[h] = SIZE / Math.max(...seen.map((f) => f.corner / HELD[h](f, fam)));
    fams.set(from, fam);
  }
  return fams.get(from);
}
const HELD = { start: (f, fam) => fam.whole.corner, edge: (f) => f.longest, mid: (f) => f.nearest, corner: (f) => f.corner };
const routeOf = (from, move) => {
  const key = move + ' ' + from;
  if (!routes.has(key)) {
    const fam = famOf(from), r = routeIn(fam, move), info = routeInfo(move);
    const stops = r.keys.map((k, i) => { const cut = move === 'cut' && D.cuts.find((c) => c.to === fam.ids[k] && c.from === (r.us[i] > 0.5 ? fam.dual : from)); return { u: r.us[i], key: k, id: fam.ids[k] || null, t: cut ? cut.t : '0', cut: cut && r.us[i] <= 0.5 ? cut : null }; });
    const say = (t) => t.replace(/\{(\w+)\}/g, (_, k) => low(nameOf(fam.ids[k === 'mid' ? 'e' : k === 'from' ? 'v' : k])));
    const line = [...Array(201)].map((_, i) => { const u = i / 200; return [u, toMap(fam, r.at(u))]; });
    // the place on this route nearest a place on the map
    const near = (m) => { const d = (x) => gapOn(toMap(fam, r.at(x)), m); let u = line.reduce((a, b) => (gapOn(b[1], m) < gapOn(a[1], m) ? b : a))[0], h = 1 / 200; for (let i = 0; i < 24; i++) { h /= 1.6; for (const x of [u - h, u + h]) if (x >= 0 && x <= 1 && d(x) < d(u)) u = x; } return { u, d: d(u) }; };
    routes.set(key, { ...r, move, fam, stops, near, name: info.name, going: say(info.going), between: say(info.between) });
  }
  return routes.get(key);
};
const route = () => routeOf(S.from, S.move), fam = () => famOf(S.from);
const stopAt = (u = S.u) => (S.w ? undefined : route().stops.find((x) => Math.abs(x.u - u) < 1e-9));
const nameOf = (id) => (entryOf(id) || platonic(id)).name;
const mark = (st) => (st.id ? nameOf(st.id) : nameOf(fam().ids.e) + ', cut plainly');
const turnNow = () => (route().turned ? turnOf(fam(), S.hand) : '');
// where the slide is: weights, corners, facts, and which kinds of edge there are
let hereKey = '', hereIs = null;
function here() {
  const w = S.w || route().at(S.u), turn = turnNow(), key = S.from + turn + w.join();
  if (key !== hereKey) { const f = factsAt(fam(), w, turn), has = {}; for (const k in f.edges) has[k] = f.edges[k].length > 1e-9; hereKey = key; hereIs = { w, turn, f, has, flat: turn && f.flat > 1 - 1e-9 }; }
  return hereIs;
}
let cut = null, shownR = SIZE;   // cut: the meshes of the slide; shownR: the corners' distance from the center as drawn
const REAL = ['v', 'e', 'f'];   // the kinds of edge; d, across a snub's pair of triangles, stands apart
function buildCut() {
  const F = fam(), { topo } = shapeAt(F, here().w, here().turn), k0 = F.most.start / F.whole.corner, still = (m) => { m.frustumCulled = false; m.children.forEach(still); return m; };
  cut = { turn: here().turn, meshes: S.look === 'struts' ? [] : topo.groups.map((g) => { const m = still(faceMesh(geoOf(g.faces.length * g.faces[0].idx.length))); m.userData = { group: g }; return m; }) };
  edgeMat = new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.4 });
  const E = topo.edges; cut.list = REAL.flatMap((k) => E[k] || []); cut.struts = new THREE.InstancedMesh(CYL, edgeMat, cut.list.length); cut.joints = new THREE.InstancedMesh(BALL, edgeMat, topo.ids.length); G.add(cut.struts, cut.joints);
  if (E.d) { cut.folds = new THREE.InstancedMesh(CYL, edgeMat, E.d.length); G.add(cut.folds); }
  if (S.hold === 'start' && S.ghost) {
    ghostMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 }); const g = new THREE.BufferGeometry(), k = k0 * F.whole.corner / len(F.P.V[0]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(F.P.E.flatMap(([a, b]) => [...mul(F.P.V[a], k), ...mul(F.P.V[b], k)]), 3)); G.add(new THREE.LineSegments(g, ghostMat));
  }
  if (S.hold === 'mid' || S.hold === 'corner') {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(F.most[S.hold], 64, 40), new THREE.MeshStandardMaterial({ color: HOLD_C, transparent: true, opacity: S.hold === 'mid' ? 0.4 : 0.16, depthWrite: false, roughness: 0.6 }));
    ball.renderOrder = 3; G.add(ball);
  }
  if (S.hold === 'edge') { cut.mark = new THREE.InstancedMesh(CYL, new THREE.MeshStandardMaterial({ color: HOLD_C, emissive: HOLD_C, emissiveIntensity: 0.3, roughness: 0.4 }), 1); G.add(cut.mark); }
  if (cornersOn() && !cut.turn) {   // the pieces cut away: a pyramid at each corner of the starting solid, moved out a little
    const g = geoOf(4 * F.P.E.length); cut.pieces = still(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#b9a88a', roughness: 0.7, side: THREE.DoubleSide, flatShading: true }))); G.add(cut.pieces);
  }
}
const cornersOn = () => S.corners && S.hold === 'start' && S.move === 'cut';
const ratio = (a, b) => (Math.max(a, b) < 1e-9 ? 0 : Math.min(a, b) / Math.max(a, b));
function place() {   // move everything to where the slide is
  const F = fam(), { w, turn, f, has } = here(), { topo, V: raw } = shapeAt(F, w, turn), k = F.most[S.hold] / HELD[S.hold](f, F), V = raw.map((p) => mul(p, k)), L = (x) => f.edges[x].length;
  shownR = f.corner * k; model = null;
  // a face with two kinds of side takes the color of the regular face with twice the sides, fully where the two kinds are equal; a flat pair of triangles is a square
  const mix = (g) => { if (g.pair) return [g.n, 2 * g.n, ratio(L(g.pair[0]), L(g.pair[1]))]; if (g.kind !== 't') return [g.n, 0, 0]; const bent = factsAt(F, F.at.snub, turn).flat; return [3, 4, Math.max(0, (f.flat - bent) / (1 - bent))]; };
  cut.meshes.forEach((m) => {
    const g = m.userData.group; m.visible = f.faces[topo.groups.indexOf(g)].area > 1e-12; if (!m.visible) return;
    const p = m.geometry.attributes.position, q = m.geometry.attributes.normal; let i = 0;
    for (const face of g.faces) { const n = normalOf(V, face), c = mul(n, dot(n, V[face.idx[0]])), N = face.idx.length, mid = g.kind === 't' ? V[face.idx[0]] : c; for (let j = 0; j < N; j++) for (const x of [mid, V[face.idx[j]], V[face.idx[(j + 1) % N]]]) { q.setXYZ(i, ...n); p.setXYZ(i++, ...x); } }
    p.needsUpdate = q.needsUpdate = true; m.userData.mix = mix(g);
  });
  faceMeshes = cut.meshes;
  const thick = Math.min(0.055, 0.075 * f.longest * k) * LOOK_R[S.look];
  strutMatrices(cut.struts, cut.list.map(([a, b]) => [V[a], V[b]]), thick); ballMatrices(cut.joints, V, thick * 1.45);
  if (cut.folds) { cut.folds.visible = has.v && has.f && !here().flat; strutMatrices(cut.folds, topo.edges.d.map(([a, b]) => [V[a], V[b]]), thick * Math.min(1, 40 * (1 - f.flat))); }
  if (cut.mark) { const kind = REAL.filter((x) => f.edges[x]).sort((a, b) => L(b) - L(a))[0], best = topo.edges[kind].map(([a, b]) => [V[a], V[b]]).sort((x, y) => dot(add(...y), DEFAULT_DIR) - dot(add(...x), DEFAULT_DIR))[0]; strutMatrices(cut.mark, [best], thick * 1.9); }
  if (cut.pieces) {
    const on = !S.w && S.u <= 0.5 && S.u > 1e-6; cut.pieces.visible = on;   // past the middle the cuts overlap, so the pieces no longer come apart
    if (on) { const p = cut.pieces.geometry.attributes.position; let i = 0;
      topo.groups[1].faces.forEach((face, a) => { const tip = mul(F.P.V[a], k), out = mul(unit(tip), 0.14 * SIZE), v = face.idx.map((j) => add(V[j], out)), top = add(tip, out); v.forEach((x, j) => { for (const y of [top, x, v[(j + 1) % v.length]]) p.setXYZ(i++, ...y); }); });
      p.needsUpdate = true; cut.pieces.geometry.computeVertexNormals(); }
  }
  paint(); LY.draw();
}
// the solid as drawn now, in solidOf's form (a slide's is worked out only when a view asks for it)
const modelNow = () => model || (model = solidOf(uniq(shapeAt(fam(), here().w, here().turn).V), 'cut'));

// moving: a slide to a stop or the Play button runs through one animation; a change of size (what holds still, the start of a slide) eases through G.scale
let glide = null, ease = null, pause = 0;
const showing = () => shownR * G.scale.x;
V.onFrame(() => { if (LY) LY.L.scale.copy(G.scale); return false; });
function resized(before) { if (V.reduced || Math.abs(before / shownR - 1) < 0.005) { G.scale.setScalar(1); ease = null; return; } G.scale.setScalar(before / shownR); ease = { from: before / shownR, s: performance.now() }; invalidate(); }
V.onFrame((now) => {
  let busy = false;
  if (ease) { const k = Math.min(1, (now - ease.s) / 450), e = 1 - (1 - k) ** 3; G.scale.setScalar(ease.from + (1 - ease.from) * e); if (k >= 1) ease = null; busy = true; }
  if (glide) { const k = Math.max(0, Math.min(1, (now - glide.s) / glide.dur)), e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2, g = glide; if (k >= 1) glide = null; g.go(k >= 1 ? 1 : e); if (k >= 1 && g.then) g.then(); busy = true; }
  return busy;
});
const halt = () => { glide = null; clearTimeout(pause); if (S.playing) { S.playing = false; syncPlay(); } };
function moved(was) { S.near = null; if (S.gold) GO.unlight(); S.fill = '';   // after the position changed: rebuild only when the kind of shape did
  const st = stopAt(); if (st) S.u = st.u; S.id = st && st.id && entryOf(st.id) ? st.id : null; if (S.id) S.last = S.id;
  if (!S.sliding || cut.turn !== turnNow() || !!cut.pieces !== (cornersOn() && !turnNow())) { const start = !S.sliding; S.sliding = true; build(); if (start) resized(was); } else place();
  sync();
}
function slideTo(u, move = S.move) { const was = showing(); S.move = move; S.w = null; S.u = Math.max(0, Math.min(1, u)); moved(was); }   // the one way the position on a slider changes
function placeAt(w) { const was = showing(); S.w = w; S.u = route().near(toMap(fam(), w)).u; moved(was); }   // a place on the map off every slider; the slider waits at its nearest point
function glideTo(u, dur, then) { if (V.reduced || (!S.w && Math.abs(u - S.u) < 1e-9)) { slideTo(u); if (then) then(); return; } if (S.w) { glideMap(u, S.move, dur, then); return; } const a = S.u; glide = { go: (k) => slideTo(k === 1 ? u : a + (u - a) * k), s: performance.now(), dur, then }; invalidate(); }
function glideMap(u, move, dur, then) {   // straight across the map to a point of another slider
  const r = routeOf(S.from, move); if (V.reduced || !S.sliding || r.turned !== route().turned || r.turned) { slideTo(u, move); if (then) then(); return; }
  const a = toMap(fam(), here().w), b = toMap(fam(), r.at(u)); glide = { go: (k) => (k === 1 ? slideTo(u, move) : placeAt(fromMap(fam(), a.map((x, i) => x + (b[i] - x) * k)))), s: performance.now(), dur, then }; invalidate();
}
const nextStop = (d) => { const l = route().stops.filter((x) => (d > 0 ? x.u > S.u + 1e-9 : x.u < S.u - 1e-9)); return d > 0 ? l[0] : l[l.length - 1]; };
const goStop = (x) => { halt(); if (x) glideTo(x.u, 700, setHash); };
function play() {
  if (S.playing) { halt(); setHash(); return; }
  halt(); if (S.w || S.u > 1 - 1e-9) slideTo(S.w ? S.u : 0); S.playing = true; syncPlay();
  const on = () => { const x = nextStop(1); if (!x || !S.playing) { halt(); setHash(); return; } glideTo(x.u, 1200 + 7000 * (x.u - S.u), () => { pause = setTimeout(on, V.reduced ? 1600 : 1000); }); };
  on();
}
// start a slide: another Platonic solid at its beginning, or another move from the same one, staying put where the two share a stop
function startCut(from, move = S.move) {
  S.tour = -1; leave(); halt(); const was = showing(), st = S.from === from && S.from && stopAt(), r = routeOf(from, move), i = st ? r.keys.indexOf(st.key) : -1;
  S.from = from; S.move = move; S.w = null; S.u = i < 0 ? 0 : r.us[i]; const x = stopAt(); S.id = x.id && entryOf(x.id) ? x.id : null; S.sliding = true; build(); resized(was); sync(); setHash();
}
const leave = () => { S.near = null; if (S.gold) GO.unlight(); S.fill = ''; };   // what a new solid or slide ends
function setHand(h) { if (S.gold) GO.unlight(); halt(); S.hand = h === 'right' ? 'right' : 'left'; build(); sync(); setHash(); }

// ---------- the map: the triangle every solid of the family sits in ----------
// Its corners are the Platonic solid, the midpoint solid and the dual. The sliders are lines across it; the snub needs the twist as well, so it has its own mark, off to one side.
const MAP = { v: [44, 116], e: [120, 30], f: [196, 116] }, CENTER_KEYS = ['v', 'e', 'f', 'cutP', 'cutQ', 'expand', 'both'];
const xy = (m) => [0, 1].map((i) => m[0] * MAP.v[i] + m[1] * MAP.e[i] + m[2] * MAP.f[i]);
const gapOn = (a, b) => { const p = xy(a), q = xy(b); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
const DEF_ROUTE = { expand: 'expand', both: 'both', plain: 'trim', snub: 'turn' };
const mapOf = (key) => toMap(fam(), fam().at[key]);
function fromXY([x, y]) {   // the nearest place inside the triangle
  const [a, b, c] = [MAP.v, MAP.e, MAP.f], D2 = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]), e = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / D2, f = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / D2, m = [1 - e - f, e, f];
  if (m.every((t) => t >= 0)) return m;
  const on = [[0, 1], [1, 2], [0, 2]].map(([i, j]) => { const P = [a, b, c], p = P[i], q = P[j], t = Math.max(0, Math.min(1, ((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1])) / ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2))), o = [0, 0, 0]; o[i] = 1 - t; o[j] = t; return { o, d: Math.hypot(p[0] + t * (q[0] - p[0]) - x, p[1] + t * (q[1] - p[1]) - y) }; });
  return on.sort((p, q) => p.d - q.d)[0].o;
}
function goNamed(key) { halt(); const move = route().keys.includes(key) ? S.move : DEF_ROUTE[key] || 'cut', r = routeOf(S.from, move); glideMap(r.us[r.keys.indexOf(key)], move, 600, setHash); }
const TURNED = ['turn', 'twist'], FLAT_MOVES = ['cut', 'expand', 'both', 'trim'];
function setMap(m, snap) {   // a place on the map: onto a slider's line or a stop where one is close, else free. With the twist on, only along the two dashed lines
  const turned = route().turned, list = (turned ? TURNED : FLAT_MOVES).map((k) => ({ k, ...routeOf(S.from, k).near(m) })), cur = list.find((x) => x.k === S.move);
  let best = list.reduce((a, b) => (b.d < a.d - 1e-6 ? b : a), cur); if (!turned && cur.d < snap) best = cur;
  if (!turned && best.d >= snap) return placeAt(fromMap(fam(), m));
  const r = routeOf(S.from, best.k), st = r.stops.find((x) => gapOn(toMap(fam(), r.at(x.u)), toMap(fam(), r.at(best.u))) < snap); slideTo(st ? st.u : best.u, best.k);
}
function renderMap() {
  const F = fam(), g = (id, x, y, s = 13) => { const kinds = kindsOf(id), W = kinds.length * s; return kinds.map((n, i) => '<svg x="' + (x - W / 2 + i * s) + '" y="' + (y - s / 2) + '" width="' + s + '" height="' + s + '" viewBox="0 0 20 20"><polygon points="' + polyPts(n) + '" style="fill:var(--f' + n + ')"/></svg>').join(''); };
  const OFF = { v: [-20, 6], f: [20, 6], e: [0, -15], cutP: [-22, -8], cutQ: [24, -3], expand: [0, 14], both: [0, -13] }, pts = (keys) => keys.map((k) => xy(mapOf(k)).map((x) => x.toFixed(1)).join()).join(' '), sn = xy(mapOf('snub'));
  $('#map').innerHTML = '<polygon class="mTri" points="' + pts(['v', 'e', 'f']) + '"/><polyline class="mRoute" id="mRoute"/><polyline class="mRoute" id="mRoute2"/>'
    + '<g data-key="snub"><title>' + esc(nameOf(F.ids.snub)) + ', with a twist</title><line class="mLead" x1="' + sn[0] + '" y1="' + sn[1] + '" x2="208" y2="34"/><path class="mSnub" d="M' + sn[0] + ' ' + (sn[1] - 4.5) + 'l4.5 4.5l-4.5 4.5l-4.5 -4.5z"/>' + g(F.ids.snub, 212, 25) + '<text x="212" y="12">twist</text></g>'
    + CENTER_KEYS.map((k) => { const [x, y] = xy(mapOf(k)); return '<g data-key="' + k + '"><title>' + esc(nameOf(F.ids[k])) + '</title><circle class="mDot" cx="' + x + '" cy="' + y + '" r="3"/>' + g(F.ids[k], x + OFF[k][0], y + OFF[k][1]) + '</g>'; }).join('')
    + '<circle class="mAt" id="mAt" r="6.5"/>';
  $('#map').dataset.from = S.from;
}
function syncMap() {
  if ($('#map').dataset.from !== S.from) renderMap();
  const r = route(), pts = (k) => routeOf(S.from, k).keys.map((x) => xy(mapOf(x)).join()).join(' '), [x, y] = xy(toMap(fam(), here().w));
  $('#mRoute').setAttribute('points', pts(S.move)); $('#mRoute2').setAttribute('points', r.turned ? pts(S.move === 'turn' ? 'twist' : 'turn') : ''); $('#map').classList.toggle('turned', r.turned);
  $('#mAt').setAttribute('cx', x); $('#mAt').setAttribute('cy', y);
}
function bindMap() {
  const el = $('#map'); let id = null;
  const spot = (e) => { const b = el.getBoundingClientRect(), k = 240 / b.width; return [(e.clientX - b.left) * k, (e.clientY - b.top) * k]; };
  el.onpointerdown = (e) => {
    if (e.button) return; e.preventDefault(); el.focus({ preventScroll: true }); halt();
    const p = spot(e), g = e.target.closest('[data-key]'), near = [...CENTER_KEYS, 'snub'].map((k) => { const q = xy(mapOf(k)); return { k, d: Math.hypot(q[0] - p[0], q[1] - p[1]) }; }).sort((a, b) => a.d - b.d)[0];
    id = e.pointerId; el.setPointerCapture(id);
    if (g && near.d > 9) goNamed(g.dataset.key); else if (near.d < 9) goNamed(near.k); else setMap(fromXY(p), 4);
    el.dataset.x = e.clientX; el.dataset.y = e.clientY;
  };
  el.onpointermove = (e) => { if (e.pointerId !== id || Math.hypot(e.clientX - el.dataset.x, e.clientY - el.dataset.y) < 5) return; el.dataset.x = el.dataset.y = -99; halt(); setMap(fromXY(spot(e)), 4); };
  el.onpointerup = el.onpointercancel = (e) => { if (e.pointerId !== id) return; id = null; if (!glide) setHash(); };
  el.onkeydown = (e) => {
    const d = { ArrowRight: [5, 0], ArrowLeft: [-5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key]; if (!d || e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault(); halt();
    const p = xy(toMap(fam(), here().w)); setMap(fromXY([p[0] + d[0], p[1] + d[1]]), 2.4); setHash();
  };
}


// ---------- views ----------
const DEFAULT_DIR = [0.45, 0.33, 0.9];
// of several directions, the one nearest the default view (never straight up or down, where the orbit camera would spin on the spot)
const nearest = (dirs) => dirs.map(unit).filter((d) => Math.abs(d[1]) < 0.97).sort((a, b) => dot(b, unit(DEFAULT_DIR)) - dot(a, unit(DEFAULT_DIR)))[0];
function view(v) {
  $$('#views button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
  if (v === 'fit') return V.fitTo(fitR());
  if (v === 'free') return V.fitTo(fitR(), false, DEFAULT_DIR);
  V.setSpin(false); let dirs;
  if (v === 'face') {   // the face with the most sides first, then the other kinds
    const kinds = [...new Set(modelNow().F.map((f) => f.idx.length))].sort((a, b) => b - a); S.faceTurn = (S.faceTurn + 1) % kinds.length;
    const n = kinds[S.faceTurn]; dirs = modelNow().F.filter((f) => f.idx.length === n).map((f) => f.n); toast('Looking straight at ' + article(POLY[n][0]) + '.');
  } else dirs = v === 'corner' ? modelNow().V : modelNow().E.map(([a, b]) => add(model.V[a], model.V[b]));
  V.fitTo(fitR(), false, nearest(dirs));
}

// ---------- what the layers need to know ----------
const lengthText = (r, t) => { const u = UNITS[S.unit], e = at(); if (!e) return dec(r, 3); return S.unit === 'edge' && t ? (/^\d+$/.test(t) ? t : t.length < 16 ? t + ' = ' + dec(r, 3) : dec(r, 3)) : dec(r / u.of(e), 3); };
// The corner radius in the unit the layers count in: the solid's own edge at any of the 13 (a stop on a slide too), the slide's own unit between them.
const unitR = () => (at() ? num(at().cornerRadius) : here().f.corner);
const inEdges = (m) => { const k = unitR() / len(m.V[0]); return Math.abs(k - 1) < 1e-9 ? m : { ...m, V: m.V.map((p) => mul(p, k)) }; };   // face normals and indexes stay
// The truncated tetrahedron cut from the dual tetrahedron stands a quarter turn from the one the dual and the other layers are worked out on.
const turnedOver = () => { if (!S.sliding || !at() || at().chiral) return false; const a = modelOf(S.id).V, b = modelNow().V, p = unit(a[0]); return !b.some((q) => dot(unit(q), p) > 1 - 1e-9); };
const kindSides = () => {   // on a slide: the sides and distance of each kind of face there is; of two kinds with the same number of sides, the nearer
  const { f, has, turn, flat } = here(), [n, k] = fam().sides, N = { f: turn ? has.v * n : (has.v + has.e) * n, v: turn ? has.f * k : (has.e + has.f) * k, e: 4, t: flat ? 4 : 3 }, out = new Map();
  for (const x of f.faces) if (x.area > 1e-12 && N[x.kind] > 2) { const o = out.get(N[x.kind]), d = x.distance, two = !!o && (o.two || Math.abs(o.distance - d) > 1e-9); out.set(N[x.kind], { n: N[x.kind], distance: o ? Math.min(o.distance, d) : d, two }); } return [...out.values()].sort((a, b) => a.n - b.n);
};
// ---------- the tour: each step is a link of the page (data `tour`), opened as if it had been followed ----------
function tourTo(i) {
  if (i < 0 || i >= D.tour.length) { S.tour = -1; sync(); setHash(); $('#tourGo').focus({ preventScroll: true }); return; }
  const keep = { look: S.look, unit: S.unit, center: S.center }; follow(D.tour[i].go); Object.assign(S, keep); S.tour = i; tourLink = linkNow(); rebuild(); view(S.fill ? 'fit' : 'free');
}
function openStop(from, move, key) { startCut(from, move); slideTo(route().stops.find((x) => x.key === key).u, move); }
function openColors() { setSheet(true); setTab('explore'); $('#sec-colors').open = true; const h = $('#goldLines'); h.scrollIntoView({ block: 'start' }); h.nextElementSibling.querySelector('input').focus({ preventScroll: true }); }
// Clear the highlight: on the title card, on the bar it leaves when closed, on the info card and in the Golden tab. The solid (and which of its two hands) and the view stay.
function clearGold() {
  if (!S.gold) return; const hand = S.hand, was = fitR(); GO.unlight(); S.hand = hand;
  ease = null; G.scale.setScalar(1); build(); if (Math.abs(fitR() - was) > 1e-6) V.fitTo(fitR()); sync(); setHash();   // refit only when the row had drawn something larger round the solid
}
function rebuild() { ease = null; G.scale.setScalar(1); build(); V.fitTo(fitR()); sync(); setHash(); }
// every shape on show, for the STL
function shapesNow() {
  if (S.fill) return SP.solidsNow();
  if (S.near !== null) {
    const s = modelOf(D.nearMiss.of); if (S.near === 0 || S.near === 45) return [LY.nearShape()];
    const ring = s.V.map((p, i) => i).filter((i) => Math.abs(s.V[i][1] - 0.5) < 1e-9).sort((a, b) => Math.atan2(s.V[a][2], s.V[a][0]) - Math.atan2(s.V[b][2], s.V[b][0]));
    return capTurned(s, S.near).map((p, i) => ({ ...p, F: [...p.F, { idx: i ? [...ring].reverse() : ring }] }));
  }
  const k = shownR / unitR(), up = (m, x = 0) => ({ ...m, V: m.V.map((p) => add(mul(p, k), [x, 0, 0])) }), e = at(), out = e && S.dual === 'alone' ? [] : [up(inEdges(modelNow()))], quarter = (m) => (turnedOver() ? { ...m, V: m.V.map(([x, y, z]) => [z, y, -x]) } : m);
  if (e && S.dual !== 'off') out.push(up(quarter(LY.dualFor(S.id)))); if (e && e.chiral && S.pair !== 'off') out.push(up(snubOf(e, NAMES, S.hand === 'left' ? 'right' : 'left'), S.pair === 'side' ? 2.3 * SIZE : 0)); return out;
}
const stem = () => (S.fill ? 'space-' + S.fill : S.near ? 'near-miss' : S.id ? S.id + (S.dual === 'alone' ? '-dual' : '') : S.move + '-' + S.from + '-' + Math.round(S.u * 100));
function relayer() { LY.draw(); invalidate(); V.fitTo(fitR()); sync(); setHash(); }
function setNear(deg) { halt(); if (deg !== null) { if (S.id !== D.nearMiss.of || S.sliding || S.fill || S.gold) { S.near = null; pick(D.nearMiss.of); } S.near = deg; } else S.near = null; ease = null; G.scale.setScalar(1); build(); sync(); }

// ---------- text ----------
const article = (name) => (/^[aeiou]/i.test(name) ? 'an ' : 'a ') + name;
const facesText = (e) => e.faces.map((f) => f.count + ' ' + POLY[f.n][1]);
const madeOf = (e) => e.from.map(([p, how]) => { const c = D.cuts.find((x) => x.from === p && x.to === e.id); return D.moves[how].replace('{a}', article(p)).replace('{t}', c ? c.t : ''); });
const faceCount = (e) => e.faces.reduce((a, f) => a + f.count, 0);
const order = () => D.families.flatMap((f) => f.solids);
// the faces shown now, from which kinds of edge there are: [sides, count] of P's faces, of those at its corners, and of those along its edges
function facesNow() {
  if (at()) return at().faces; const { has, turn, flat } = here(), P = fam().P, [n, k] = fam().sides, E = P.E.length, all = new Map();
  const put = (sides, count) => { if (sides > 2) all.set(sides, (all.get(sides) || 0) + count); };
  put(turn ? has.v * n : (has.v + has.e) * n, P.F.length); put(turn ? has.f * k : (has.e + has.f) * k, P.V.length); if (has.v && has.f) turn && !flat ? put(3, 2 * E) : put(4, E);
  return [...all].map(([x, count]) => ({ n: x, count })).sort((a, b) => a.n - b.n);
}
const pct = (v) => (v * 100).toFixed(1) + '%';
const low = (s) => s.toLowerCase();
const degrees = (v) => v.toFixed(1) + '°';
function slideText() {   // the name, the place on the slider and the readout
  const r = route(), F = fam(), { f, has, turn, flat } = here(), st = stopAt(), whole = st && ['v', 'f'].includes(st.key), L = (k) => f.edges[k].length, from = low(nameOf(S.from));
  const name = S.w ? 'Between the solids' : st ? mark(st) : r.move === 'cut' && S.u > 0.5 ? 'Partly cut ' + low(nameOf(F.dual)) : r.between;   // one line, so the card holds still under a drag
  const part = st && st.cut, share = (v, t) => pct(v) + (t ? ' = ' + t : ''), out = { name, f, volume: share(f.volume / F.whole.volume, part && part.volumeLeft), area: share(f.area / F.whole.area, part && part.areaLeft) };
  if (S.w) return { ...out, depth: '', what: 'Set on the map, off the sliders. Move this one to come back to it.', read: kindsText() };
  if (r.move === 'cut') {
    const base = S.u > 0.5 ? F.dual : S.from, t = Math.min(S.u, 1 - S.u);
    return { ...out, base, depth: whole ? '0' : st ? st.t : dec(t, 3), what: whole ? 'the whole ' + low(nameOf(st.id)) : 'of each ' + low(nameOf(base)) + ' edge, both ends', read: t < 1e-9 ? 'No edge is cut.' : t > 0.5 - 1e-9 ? 'The cuts meet in the middle of each edge.' : 'Each edge splits 1 : ' + fmt((1 - 2 * t) / t) + ' : 1.' };
  }
  const b = r.stops[r.stops.length - 1], turned = turn && !whole ? ', turned ' + degrees(r.move === 'twist' && S.u === 0 ? 0 : f.twist) : '';
  const trim = r.move === 'trim' && S.u > 0 && ratio(L('v'), L('f'));
  return { ...out, depth: Math.round(S.u * 100) + '%', what: 'of the way to ' + low(nameOf(b.id)) + turned, read: trim ? (trim > 1 - 1e-9 ? 'The cuts leave squares.' : 'The cuts leave rectangles, 1 : ' + (st ? D.trims.find((x) => x.of === F.ids.e).sides : fmt(1 / trim)) + '.') : kindsText() };
}
function kindsText() {   // how the kinds of edge compare
  const { f, has, flat } = here(), l = Object.keys(f.edges).filter((k) => has[k] && !(k === 'd' && (flat || !has.v || !has.f))).map((k) => f.edges[k].length).sort((a, b) => b - a);
  return l.length < 2 || l[0] - l[l.length - 1] < 1e-9 ? 'All edges are equal.' : 'The ' + (l.length === 2 ? 'two' : 'three') + ' kinds of edge are ' + l.map((x) => fmt(x / l[0])).join(' : ') + '.';
}
// what to know about the move in use
function moveText() {
  const r = route(), t = r.move === 'trim' && D.trims.find((x) => x.of === fam().ids.e);
  if (t) return t.sides === '1' ? 'Cutting the corners off an octahedron, a third of each edge from each end, leaves squares: the truncated octahedron.' : 'A plain cut, a third of each edge from each end, leaves rectangles with sides 1 : ' + t.sides + ', not squares. The last part of the slider shifts the cuts until they are squares, so “' + low(nameOf(t.to)) + '” is a loose name.';
  return routeInfo(r.move).text + (r.move === 'twist' && S.from === D.twistCut.from ? ' ' + D.twistCut.text : '');
}
const looseName = (id) => { const t = D.trims.find((x) => x.to === id && x.sides !== '1'); return t ? ['The name is loose: cutting the corners off the ' + low(nameOf(t.of)) + ' plainly leaves rectangles, 1 : ' + t.sides + ', which then have to be made square.'] : []; };
const fmt = (v) => (Math.abs(v) < 1e-9 ? '0' : Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(3));
const holdSelect = (id) => '<label class="field"><span>Hold still</span><select id="' + id + '" data-hold>' + D.holds.map((h) => '<option value="' + h.id + '">' + esc(h.name) + '</option>').join('') + '</select></label>';
const handSelect = () => '<label class="field"><span>Hand</span><select data-hand><option value="left">Left-handed</option><option value="right">Right-handed</option></select></label>';
function renderTour() {   // the card once; syncCard() fills it, so a drag on the slider never loses its handle
  $('#tour').innerHTML = '<div id="cTour" hidden><p class="tk"><span id="tNum"></span></p><h2 id="tTitle" tabindex="-1"></h2><p id="tText" aria-live="polite"></p><button type="button" id="tEnd">End the tour</button></div><div class="tk" id="cKind"><span id="cFam"></span><span class="cnt" id="cNum"></span></div><h2 id="cName" aria-live="polite"></h2>'
    + '<div id="cGold" hidden><p id="cGoldT"></p><button type="button" class="clearGold">Clear the highlight</button></div>'
    + '<div id="cSlide"><label class="moveRow"><span>Move</span><select id="move">' + D.routes.map((r) => '<option value="' + r.id + '">' + esc(r.name) + '</option>').join('') + '</select></label><div class="kslide"><label for="cutU"><b class="kval" id="slDepth"></b> <span class="kkind" id="slWhat"></span></label><input type="range" class="kin" id="cutU" min="0" max="1" step="0.001"><div class="ticks" id="slTicks"></div></div>'
    + '<p class="fine" id="slRead"></p><details id="mapBox"' + (innerWidth > 820 ? ' open' : '') + '><summary>Map</summary><svg id="map" viewBox="0 0 240 140" tabindex="0" role="application" aria-label="Map of the solids between a Platonic solid, its midpoint solid and its dual. The arrow keys move the point."></svg></details>'
    + '<div id="slHold">' + holdSelect('hold') + '</div></div><div id="cHand">' + handSelect() + '</div>'
    + '<p class="val" id="cCfg"></p><ul class="faces" id="cFaces"></ul><p id="cCounts"></p><ul class="made" id="cMade"></ul>'
    + '<button type="button" id="slideEnd" hidden>Back to the solids</button><div class="nav"><button type="button" id="back"></button><button type="button" id="play" aria-label="Play the slide" title="Play the slide">▶</button><button type="button" id="next"></button></div>';
  $('#tEnd').onclick = () => tourTo(-1); $('#tour .clearGold').onclick = clearGold; $('#back').onclick = () => step(-1); $('#next').onclick = () => step(1); $('#play').onclick = play; $('#slideEnd').onclick = endSlide; $('#move').onchange = (e) => startCut(S.from, e.target.value); bindMap();
  const el = $('#cutU');
  el.oninput = () => { halt(); const u = +el.value, near = route().stops.find((x) => Math.abs(x.u - u) < 0.014); slideTo(near ? near.u : u); };
  el.onchange = () => setHash();
  // keys: arrows move by 0.01 and never skip a stop, Page Up and Page Down go from stop to stop, Home and End to the ends
  el.onkeydown = (e) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key], page = { PageUp: 1, PageDown: -1 }[e.key]; let u;
    if (d) { const x = nextStop(d); u = S.u + d * 0.01; if (x && d * (x.u - u) < 0) u = x.u; } else if (page) { const x = nextStop(page); u = x ? x.u : S.u; } else if (e.key === 'Home') u = 0; else if (e.key === 'End') u = 1; else return;
    e.preventDefault(); halt(); slideTo(u); setHash();
  };
  bindHold($('#tour')); $$('[data-hand]').forEach((x) => { x.onchange = () => setHand(x.value); });
}
function syncCard() {
  const T = S.tour >= 0 && D.tour[S.tour], g = S.gold && GO.aspect(); $('#cTour').hidden = !T; document.body.classList.toggle('touring', !!T); document.body.classList.toggle('lit', !!(g || S.fill)); if (T) { $('#tNum').textContent = 'Tour, ' + (S.tour + 1) + ' of ' + D.tour.length; $('#tTitle').textContent = T.title; if ($('#tText').textContent !== T.text) $('#tText').textContent = T.text; }
  $('#cGold').hidden = !g; if (g) $('#cGoldT').innerHTML = '<b>' + esc(g.title) + (g.title.includes(g.ratio) ? '' : ' · ' + esc(g.ratio)) + '</b>' + (T ? '' : '<br>' + GO.say(g.text));
  if (S.fill) return syncFill();
  const nearT = S.near !== null && (S.near === 45 ? D.nearMiss.name : S.near === 0 ? '' : 'Cap turned ' + S.near + '°');
  const e = at(), all = order(), family = e && D.families.find((f) => f.id === e.family), sl = S.from && slideText(), st = S.from && stopAt(), name = e ? e.name : sl.name, faces = facesNow(), text = (id, t) => { const el = $(id); if (el.textContent !== t) el.textContent = t; };
  text('#cFam', S.sliding ? route().going : family.name); $('#cNum').hidden = S.sliding; text('#cNum', S.sliding ? '' : (all.indexOf(e.id) + 1) + ' of ' + all.length); text('#cName', nearT || name);
  $('#cSlide').hidden = !S.from || S.near !== null; $('#cMade').classList.toggle('none', S.near !== null); $('#play').hidden = !S.from || S.near !== null; $('#slHold').hidden = $('#slideEnd').hidden = !S.sliding;
  if (S.from) {
    const r = route(), el = $('#cutU'); if (Math.abs(+el.value - S.u) > 6e-4) el.value = S.u; el.setAttribute('aria-valuetext', [sl.depth, sl.what, low(name)].filter(Boolean).join(', ')); $('#move').value = S.move; syncMap();
    text('#slDepth', sl.depth); text('#slWhat', sl.what); text('#slRead', sl.read + ' Left of the ' + low(nameOf(S.from)) + ': volume ' + sl.volume + ', area ' + sl.area + '.');
    if ($('#slTicks').dataset.from !== S.move + S.from) {
      $('#slTicks').dataset.from = S.move + S.from; $('#slTicks').innerHTML = r.stops.map((x) => '<button type="button" data-u="' + x.u + '" style="left:' + x.u * 100 + '%" title="' + esc(mark(x)) + '" aria-label="' + esc(mark(x)) + '">' + tickMark(x) + '</button>').join('');
      $$('#slTicks button').forEach((b) => b.onclick = () => goStop(r.stops.find((x) => x.u === +b.dataset.u)));
    }
    $$('#slTicks button').forEach((b) => b.setAttribute('aria-current', String(!S.w && S.u === +b.dataset.u)));
  }
  const regular = e || (st && st.id), cfg = e ? e.config : regular ? Array(platonicAround(st.id)).fill(faces[0].n).join('.') : cornerNow().join('.');
  const key = cfg + (regular ? '' : '~') + (S.near > 0 && S.near < 45); if ($('#cCfg').dataset.key !== key) { $('#cCfg').dataset.key = key; $('#cCfg').innerHTML = '<span class="cfg" aria-hidden="true">' + cfg.split('.').map((n) => glyph(+n)).join('') + '</span> ' + cfg + ' <small>' + (S.near > 0 && S.near < 45 ? 'at 0° and 45°' : regular ? 'round every corner' : 'edges not all equal') + '</small>'; $('#cFaces').innerHTML = faces.map((f) => '<li>' + glyph(f.n) + f.count + ' ' + POLY[f.n][1] + '</li>').join(''); }
  const c = countsNow(); text('#cCounts', c.corners + ' corners, ' + c.edges + ' edges, ' + c.faces + ' faces.');
  $('#cMade').hidden = S.sliding; $('#cMade').innerHTML = S.sliding ? '' : [...madeOf(e), ...looseName(e.id)].map((t) => '<li>' + esc(t) + '</li>').join('');
  $('#cHand').hidden = !(e && e.chiral) && !(S.sliding && route().turned && !(st && ['v', 'e', 'f', 'expand'].includes(st.key))); $$('[data-hand]').forEach((x) => { x.value = S.hand; });
  navText(S.sliding && !T, T ? 'step of the tour' : S.sliding ? 'stop' : 'solid');
}
function navText(stops, what) { for (const [id, d, w, t] of [['#back', -1, 'Previous', stops ? '‹ Stop' : '‹ Back'], ['#next', 1, 'Next', stops ? 'Stop ›' : 'Next ›']]) { const el = $(id), end = S.tour === D.tour.length - 1 && d > 0, say = end ? 'Finish' : t; if (el.textContent !== say) el.textContent = say; el.setAttribute('aria-label', end ? 'Finish the tour' : w + ' ' + what); el.disabled = stops ? !nextStop(d) : S.tour === 0 && d < 0; } }
const many = (n, name) => n + ' ' + (n === 1 ? low(name) : name === 'Octahedron' || name.endsWith('hedron') ? low(name).replace(/hedron$/, 'hedra') : low(name) + 's');
function syncFill() {   // the card while a block of solids shows
  const f = SP.fill(); $('#cFam').textContent = 'Filling space'; $('#cNum').hidden = false; $('#cNum').textContent = (D.space.fills.indexOf(f) + 1) + ' of ' + D.space.fills.length; $('#cName').textContent = f.name; $('#cCfg').dataset.key = ''; $('#cCfg').innerHTML = ''; $('#cMade').innerHTML = '';
  $('#cFaces').innerHTML = SP.facts().map((x) => '<li>' + many(x.n, x.name) + '</li>').join('') + '<li>in one repeat</li>'; $('#cCounts').textContent = f.text; for (const id of ['#cSlide', '#cHand', '#play', '#slHold']) $(id).hidden = true; $('#slideEnd').hidden = false; navText(false, S.tour >= 0 ? 'step of the tour' : 'filling');
}
const platonicAround = (id) => famOf(id).sides[1];   // faces round a corner
const kindsOf = (id) => { const e = entryOf(id); return e ? [...new Set(e.config.split('.'))].map(Number) : [platonic(id).faces[0].n]; };
const tickMark = (x) => (x.id ? kindsOf(x.id).map(glyph).join('') : '<svg class="poly" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 5.5h16v9H2z" style="fill:var(--f4)"/></svg>');
function cornerNow() {   // the faces round a corner between stops
  const { has, turn, flat } = here(), [n, k] = fam().sides;
  if (turn && !flat) return [n, 3, k, 3, 3]; if (turn || !has.e) return [n, 4, k, 4];
  return !has.v ? [n, 2 * k, 2 * k] : !has.f ? [k, 2 * n, 2 * n] : [4, 2 * k, 2 * n];
}
function countsNow() {
  const e = at(); if (e) return { corners: e.corners, edges: e.edges, faces: faceCount(e) };
  const { has, turn } = here(), P = fam().P, E = P.E.length, faces = facesNow().reduce((a, f) => a + f.count, 0), kinds = REAL.filter((k) => has[k]), st = stopAt();
  const corners = st && st.key === 'v' ? P.V.length : st && st.key === 'f' ? P.F.length : st && st.key === 'e' ? E : turn || kinds.length < 3 ? 2 * E : 4 * E;
  return { corners, edges: corners + faces - 2, faces };
}
function syncPlay() { const b = $('#play'); b.textContent = S.playing ? '❚❚' : '▶'; b.setAttribute('aria-label', S.playing ? 'Pause' : 'Play the slide'); b.title = S.playing ? 'Pause' : 'Play the slide'; }
function endSlide() { pick(S.id || S.last || D.start); $('#next').focus({ preventScroll: true }); }
function step(d) { if (S.tour >= 0) return tourTo(S.tour + d); if (S.fill) return SP.nextFill(d); if (S.sliding) return goStop(nextStop(d)); const all = order(); pick(all[(all.indexOf(S.id) + d + all.length) % all.length]); }
// what holds still: the card's list and the one under Explore show the same choice
function bindHold(root) { root.querySelectorAll('[data-hold]').forEach((el) => { el.value = S.hold; el.onchange = () => { S.hold = el.value; reshape(); }; }); }
function reshape() { if (!S.sliding && S.from) slideTo(S.u); else if (S.sliding) { const was = showing(); build(); resized(was); } V.fitTo(fitR()); sync(); setHash(); }

// ---------- Explore ----------
function renderExplore() {
  const p = $('#exploreBody');
  p.innerHTML = '<details class="sec" open id="sec-cut"><summary>Slide between solids <span id="stCut"></span></summary><div class="secBody"><p class="fine">Pick a start and a move, then drag the slider or the point on the map, both on the info card.</p>'
      + '<div class="chips" role="group" aria-label="Start from">' + D.platonic.map((e) => '<button type="button" data-cut="' + e.id + '" aria-pressed="false">' + esc(e.name) + '</button>').join('') + '</div>'
      + '<div class="chips" role="group" aria-label="Move">' + D.routes.map((r) => '<button type="button" data-move="' + r.id + '" aria-pressed="false">' + esc(r.name) + '</button>').join('') + '</div><p class="fine" id="moveText"></p>'
      + holdSelect('hold2') + '<p class="fine" id="holdText"></p>'
      + '<label class="tog"><input type="checkbox" id="ghost"> Outline of the starting solid</label><label class="tog"><input type="checkbox" id="corners"> The corners cut away</label><p class="fine" id="cutNote" hidden></p></div></details>'
    + '<details class="sec" open id="sec-solids"><summary>Solids <span id="stSolid"></span></summary><div class="secBody solids">'
      + D.families.map((f) => '<h3>' + esc(f.name) + '</h3>' + f.solids.map((id) => { const e = entryOf(id); return '<button type="button" data-solid="' + id + '" aria-pressed="false" aria-label="' + esc(e.name + ', ' + e.config) + '"><span>' + esc(e.name) + '</span>' + cfgHtml(e) + '</button>'; }).join('')).join('') + '</div></details>'
    + '<details class="sec" open id="sec-look"><summary>Look <span id="stLook"></span></summary><div class="secBody">'
      + '<label class="field"><span>Style</span><select id="style2"><option value="glass">Glass</option><option value="solid">Solid</option><option value="struts">Struts</option></select></label>'
      + '<label class="tog"><input type="checkbox" id="center"> Center point</label>'
      + '<label class="field"><span>Spin direction</span><select class="spinDir" id="spinDir2"><option value="cw">↻ Clockwise, seen from above</option><option value="ccw">↺ Counterclockwise</option></select></label>'
      + '<label class="field"><span>Spin speed</span><select id="spinSpeed"><option value="0.5">Slow</option><option value="1.2" selected>Gentle</option><option value="3">Brisk</option></select></label></div></details>'
    + LY.sections + '<details class="sec" open id="sec-colors"><summary>Colors <span id="stColors"></span></summary><div class="secBody"><p class="fine">One color for each kind of face, on every solid, and one for each kind of line in the Golden tab. Your colors are kept in this browser; Reset at the top leaves them alone.</p><div id="colors"></div><button type="button" id="colorsReset">Reset the colors</button></div></details>'
    + '<details class="sec" id="sec-unit"><summary>Unit <span id="stUnit"></span></summary><div class="secBody"><p class="fine">Pick which length of the solid counts as 1. The Numbers tab follows; the model keeps its size on screen.</p><label class="field"><span>Measure in</span><select id="unitSel">'
      + Object.entries(UNITS).map(([k, u]) => '<option value="' + k + '">' + esc(u.label) + '</option>').join('') + '</select></label></div></details>'
    + '<details class="sec" id="sec-about"><summary>What makes a solid Archimedean</summary><div class="secBody">' + D.about.map((t) => '<p>' + esc(t) + '</p>').join('') + '</div></details>'
    + '<details class="sec" id="sec-found"><summary>Where they turn up</summary><div class="secBody"><ul class="plain">' + D.everyday.map((t) => '<li>' + esc(t).replace(/^[^:]+:/, '<b>$&</b>') + '</li>').join('') + '</ul></div></details>'
    + '<details class="sec" id="sec-history"><summary>History, as the sources tell it</summary><div class="secBody">' + D.history.map((t) => '<p>' + esc(t) + '</p>').join('') + '<p>The five Platonic solids they come from have <a href="../platonic-solids/">their own page</a>.</p>'
      + '<p class="fine">' + D.sources.map((s) => 'Source for ' + esc(s.for) + ': <a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>.').join(' ') + '</p></div></details>';
  p.querySelectorAll('[data-solid]').forEach((b) => b.onclick = () => pick(b.dataset.solid));
  p.querySelectorAll('[data-cut]').forEach((b) => b.onclick = () => startCut(b.dataset.cut)); p.querySelectorAll('[data-move]').forEach((b) => b.onclick = () => startCut(S.from, b.dataset.move)); bindHold(p); LY.bind();
  for (const k of ['ghost', 'corners']) $('#' + k).onchange = (e) => { S[k] = e.target.checked; reshape(); };
  $('#style2').onchange = (e) => setLook(e.target.value);
  $('#center').onchange = (e) => { S.center = e.target.checked; centerMark.visible = S.center; invalidate(); setHash(); };
  $('#spinSpeed').onchange = (e) => V.setSpinSpeed(e.target.value);
  $('#unitSel').onchange = (e) => { S.unit = e.target.value; sync(); setHash(); };
  renderColors();
}
let fields = {};
function renderColors() {
  const box = $('#colors'); box.innerHTML = ''; fields = {};
  const rows = [...sidesN.map((n) => [n, POLY[n][1][0].toUpperCase() + POLY[n][1].slice(1)]), ['edge', 'Edges and corners'], ['center', 'Center point'], ...GOLD_ROWS];
  for (const [k, name] of rows) {
    if (k === 'gLong') { const h = document.createElement('h3'); h.id = 'goldLines'; h.textContent = 'Golden tab'; box.appendChild(h); }
    const row = document.createElement('div'); row.className = 'crow'; row.dataset.k = k;
    row.innerHTML = '<span class="cname">' + name + ' <small></small></span><button type="button" class="creset none" aria-label="' + name + ': back to the default color" title="Back to the default">↺</button>';
    const f = colorField({ label: name + ' color', value: colorOf(k), onInput: (h) => { CUST[k] = h; paint(); }, onCommit: (h) => { if (h === baseColor(k)) delete CUST[k]; else CUST[k] = h; saveColors(); paint(); colorState(); } });
    row.insertBefore(f.el, row.firstChild); fields[k] = f;
    row.querySelector('.creset').onclick = () => { delete CUST[k]; f.set(colorOf(k)); saveColors(); paint(); colorState(); f.el.querySelector('input').focus(); };
    box.appendChild(row);
  }
  $('#colorsReset').onclick = () => { for (const k of Object.keys(CUST)) delete CUST[k]; saveColors(); for (const k in fields) fields[k].set(colorOf(k)); paint(); colorState(); toast('Back to the default colors.'); };
  colorState();
}
function colorState() {
  const n = Object.keys(CUST).length; $('#stColors').textContent = n ? n + ' changed' : 'default'; $('#colorsReset').disabled = !n;
  $$('#colors .crow').forEach((r) => { r.querySelector('.creset').classList.toggle('none', !(r.dataset.k in CUST)); const f = facesNow().find((x) => String(x.n) === r.dataset.k); r.querySelector('small').textContent = f ? f.count + ' here' : ''; });
}

// ---------- Numbers ----------
// the faces round one corner, cut open along an edge and laid flat, clockwise from the top: the angle left over is the corner's gap
const cornerOf = (e) => e.config.split('.').map(Number), inner = (n) => 180 - 360 / n, gapOf = (e) => Math.round(360 - cornerOf(e).reduce((a, n) => a + inner(n), 0));
function cornerFlat(e) {
  const R = Math.PI / 180, P = [], arms = []; let a = 0;
  for (const n of cornerOf(e)) { const pts = [[0, 0]]; let t = a, [x, y] = [0, 0]; for (let i = 1; i < n; i++) { x += Math.sin(t * R); y -= Math.cos(t * R); pts.push([x, y]); t += 360 / n; } P.push([n, pts]); a += inner(n); arms.push(a); }
  const all = P.flatMap(([, p]) => p), [x0, x1] = [0, 0].map((_, i) => Math[i ? 'max' : 'min'](...all.map((p) => p[0]))), [y0, y1] = [0, 0].map((_, i) => Math[i ? 'max' : 'min'](...all.map((p) => p[1]))), k = Math.min(230 / (x1 - x0), 190 / (y1 - y0)), at2 = ([x, y]) => ((x - x0) * k).toFixed(1) + ',' + ((y - y0) * k).toFixed(1), r = 0.8, end = (d) => [r * Math.sin(d * R), -r * Math.cos(d * R)];
  return '<svg class="corner" viewBox="-4 -4 ' + ((x1 - x0) * k + 8).toFixed(0) + ' ' + ((y1 - y0) * k + 8).toFixed(0) + '" width="' + ((x1 - x0) * k + 8).toFixed(0) + '" role="img" aria-label="The faces round one corner laid flat, with a gap of ' + gapOf(e) + ' degrees">' + P.map(([n, p]) => '<polygon style="fill:var(--f' + n + ')" points="' + p.map(at2).join(' ') + '"/>').join('')
    + '<path d="M' + at2([0, 0]) + 'L' + at2(end(a)) + 'A' + (r * k).toFixed(1) + ' ' + (r * k).toFixed(1) + ' 0 0 1 ' + at2(end(360)) + 'Z"/></svg>';
}
function cornerHtml(e) {
  const c = cornerOf(e), g = gapOf(e);
  return '<h3>Round one corner</h3>' + cornerFlat(e) + '<p>Laid flat, the faces round a corner take ' + c.map((n) => inner(n) + '°').join(' + ') + ' = ' + (360 - g) + '°. The gap of <b>' + g + '°</b>, in red, is what lets them close up into a solid.</p><p>All ' + e.corners + ' corners together: ' + e.corners + ' × ' + g + '° = <b>720°</b>. The total is the same for every convex solid with flat faces, a theorem of Descartes.</p>';
}
const RULE = { all: 'in every order and with every sign', 'all-even': 'in every order, with an even number of minus signs', cyclic: 'in the three cyclic orders, with every sign', 'cyclic-even': 'in the three cyclic orders, with an even number of plus signs', rotation: 'in the 24 places the turns of a cube take them' };
function coordsHtml(e) {
  const c = e.coordinates, text = [c.edge, ...c.seeds.flat()].join(' '), greek = ['α', 'β'].filter((k) => text.includes(k));
  return '<details class="coords"><summary>The corners in exact coordinates</summary><p>Take ' + (c.seeds.length > 1 ? 'these points' : 'this point') + ' ' + RULE[c.rule] + ':</p><ul class="plain">' + c.seeds.map((s) => '<li>(' + s.map(esc).join(', ') + ')</li>').join('') + '</ul><p class="fine">At this scale the edge is ' + esc(c.edge) + ' = ' + dec(num(c.edge)) + (e.chiral ? '. This is the right-handed form; change the sign of every coordinate for the other' : '') + '. ' + greek.map((k) => k + ' = ' + esc(D.constants[k].is) + '. ').join('') + legend(text + ' ' + greek.map((k) => D.constants[k].is).join(' ')) + (text.includes('φ') ? 'φ = 1/Φ ≈ 0.618.' : '') + '</p></details>';
}
const CHIRAL = 'It has no mirror symmetry, so its mirror image is a second form that cannot be turned into it.';
// the numbers of a slide at a Platonic end or between stops: measured, not looked up
function renderCutNumbers() {
  const t = slideText(), { f, has, turn, flat } = here(), P = $('#pane-numbers'), from = low(nameOf(S.from)), dual = low(nameOf(fam().dual)), st = stopAt(), whole = st && st.id, c = countsNow(), E = f.edges, F = Object.fromEntries(f.faces.map((x) => [x.kind, x]));
  const cutting = !S.w && S.move === 'cut', old = cutting && S.u > 0.5 ? 'f' : 'v', gap = (k) => (k === 'v' ? from : dual) + ' face';
  const rows = whole ? [['Edge', f.longest], ['Radius through the corners', f.corner], ['Radius touching the edges', f.nearest]]
    : cutting ? [['Edge left of the ' + low(nameOf(t.base)), E[old].length], ['New edge', E.e.length], ['Radius through the corners', f.corner], ['Center to an old edge', E[old].off], ['Center to a new edge', E.e.off], ['Center to an old face', F[old === 'v' ? 'f' : 'v'].distance], ['Center to a new face', F[old].distance]]
      : [...['v', 'f'].filter((k) => has[k]).map((k) => ['Edge, ' + gap(k) + ' to gap', E[k].length]), ...(has.e ? [['Edge, ' + gap('v') + ' to ' + gap('f'), E.e.length]] : []), ...(has.d && !flat ? [['Edge between two gap triangles', E.d.length]] : []), ['Radius through the corners', f.corner], ...f.faces.filter((x) => x.area > 1e-12).map((x) => ['Center to ' + (x.kind === 'f' ? article(gap('v')) : x.kind === 'v' ? article(gap('f')) : 'a gap face'), x.distance])];
  rows.push(['Surface area', f.area], ['Volume', f.volume]);
  P.innerHTML = '<h2>' + esc(t.name) + '</h2><p>' + c.corners + ' corners, ' + c.edges + ' edges, ' + c.faces + ' faces.' + (whole ? '' : ' Its edges are not all equal here.') + '</p><h3>Lengths, area and volume <span class="fine">the ' + from + '’s edge = 1</span></h3><div class="scroll"><table><thead><tr><th>Measure</th><th class="num">Decimal</th></tr></thead><tbody>'
    + rows.map(([n, v]) => '<tr><td>' + esc(n) + '</td><td class="num">' + dec(v) + '</td></tr>').join('') + '</tbody></table></div><p class="fine">Measured from the drawing. Exact values show at the stops that are Archimedean solids, for an edge of their own.</p><p class="foot">By Giacomo Aureo. Made with AI.</p>';
}
const platonicWith = (e) => nameOf(e.from[0][0]);   // the cube for the snub cube, the dodecahedron for the snub dodecahedron
function renderNumbers() {
  if (!at()) return renderCutNumbers();
  const e = at(), u = UNITS[S.unit], L = u.of(e), edge = S.unit === 'edge', P = $('#pane-numbers');
  // [name, exact text for edge 1, the power of length]
  const rows = [['Edge', '1', 1], ['Radius through the corners', e.cornerRadius, 1], ['Radius touching the edges', e.edgeRadius, 1],
    ...e.faces.map((f) => ['Center to ' + article(POLY[f.n][0]), f.distance, 1]), ['Surface area', e.area, 2], ['Volume', e.volume, 3]];
  const tr = ([name, t, p]) => '<tr><td>' + esc(name) + '</td>' + (edge ? '<td class="ex">' + esc(t) + '</td>' : '') + '<td class="num">' + dec(num(t) / L ** p) + '</td></tr>';
  const f0 = LY.factsOf(e.id), diag = e.faces.filter((f) => D.polygons[f.n]), share = e.from.map(([p, how]) => { const F = famOf(p), key = { cut: Object.keys(F.ids).find((k) => k !== 'cutQ' && F.ids[k] === e.id), expand: 'expand', 'cut both': 'both', 'expand and twist': 'snub' }[how], f = factsAt(F, F.at[key], key === 'snub' ? 'left' : ''); return [platonic(p).name, f.volume / F.whole.volume, f.area / F.whole.area]; });
  if (S.near !== null) { P.innerHTML = '<h2>' + esc(D.nearMiss.name) + '</h2><p>24 corners, 48 edges, 26 faces, the same counts, area and volume as the rhombicuboctahedron.</p><p>' + esc(D.nearMiss.text) + '</p><p class="foot">By Giacomo Aureo. Made with AI.</p>'; return; }
  P.innerHTML = '<h2>' + esc(e.name) + '</h2><p>' + cfgHtml(e) + ' ' + esc(e.config) + ' · ' + e.corners + ' corners, ' + e.edges + ' edges, ' + faceCount(e) + ' faces (' + facesText(e).join(', ') + ').' + (e.also ? ' Also called the ' + esc(e.also) + '.' : '') + (e.chiral ? ' ' + CHIRAL + ' Shown: the ' + S.hand + '-handed form, its ' + POLY[Math.max(...e.faces.map((f) => f.n))][1] + ' turned ' + (S.hand === 'left' ? 'counterclockwise' : 'clockwise') + ' from the faces of the ' + low(platonicWith(e)) + ', seen from outside. Books differ on which one they call left.' : '') + '</p>'
    + '<h3>Lengths, area and volume <span class="fine">' + esc(u.line) + '</span></h3><div class="scroll"><table><thead><tr><th>Measure</th>' + (edge ? '<th>Exact</th>' : '') + '<th class="num">Decimal</th></tr></thead><tbody>' + rows.map(tr).join('') + '</tbody></table></div>'
    + '<p class="fine">' + (edge ? legend(rows.map((r) => r[1]).join(' ')) + 'The exact values are checked in SymPy; the decimals are recomputed from them. For another edge a, multiply lengths by a, the area by a² and the volume by a³.' : 'Decimals recomputed from the exact values, which are written for edge = 1. <button type="button" id="toEdge">Show them</button>') + '</p>'
    + '<p>Roundness ' + dec(f0.round, 3) + ' <span class="fine">(a ball is 1: the area of the ball of the same volume ÷ this area)</span>. Euler’s count: ' + e.corners + ' − ' + e.edges + ' + ' + faceCount(e) + ' = 2.</p>'
    + cornerHtml(e)
    + (diag.length ? '<h3>Diagonals of the faces <span class="fine">' + esc(u.line) + '</span></h3><div class="scroll"><table><tbody>' + diag.map((f) => '<tr><td>' + glyph(f.n) + ' ' + POLY[f.n][0] + '</td><td>' + D.polygons[f.n].map((t) => (edge ? esc(t) + ' = ' : '') + dec(num(t) / L, 3)).join(', ') + '</td></tr>').join('') + '</tbody></table></div>' : '')
    + '<h3>Left of the solid it comes from</h3><div class="scroll"><table><thead><tr><th>From</th><th class="num">Volume</th><th class="num">Area</th></tr></thead><tbody>' + share.map(([n, v, a]) => '<tr><td>' + esc(n) + '</td><td class="num">' + pct(v) + '</td><td class="num">' + pct(a) + '</td></tr>').join('') + '</tbody></table></div>' + LY.compareHtml()
    + '<h3>Angles between faces <span class="fine">measured inside the solid</span></h3><div class="scroll"><table><thead><tr><th>Where they meet</th><th class="num">Edges</th><th class="num">Angle</th></tr></thead><tbody>' + e.angles.map((a) => '<tr><td>' + a.between.map((n) => glyph(n) + ' ' + POLY[n][0]).join(' and ') + '</td><td class="num">' + a.count + '</td><td class="num">' + dec(Math.acos(num(a.cos)) * 180 / Math.PI, 2) + '°</td></tr>').join('') + '</tbody></table></div>'
    + coordsHtml(e) + '<h3>All 13</h3><div class="scroll"><table><thead><tr><th>Solid</th><th class="num">Corners</th><th class="num">Edges</th><th class="num">Faces</th></tr></thead><tbody>' + order().map((id) => { const x = entryOf(id); return '<tr' + (id === e.id ? ' aria-current="true"' : '') + '><td><button type="button" data-solid="' + id + '">' + esc(x.name) + '</button></td><td class="num">' + x.corners + '</td><td class="num">' + x.edges + '</td><td class="num">' + faceCount(x) + '</td></tr>'; }).join('') + '</tbody></table></div>'
    + '<h3>From the roundest</h3><p class="fine">Gap: the angle left open at a corner. Round: 1 for a ball.</p><div class="scroll"><table><thead><tr><th>Solid</th><th class="num">Gap</th><th class="num">Round</th></tr></thead><tbody>' + order().map((id) => [id, LY.factsOf(id).round]).sort((a, b) => b[1] - a[1]).map(([id, r]) => '<tr' + (id === e.id ? ' aria-current="true"' : '') + '><td>' + esc(entryOf(id).name) + '</td><td class="num">' + gapOf(entryOf(id)) + '°</td><td class="num">' + dec(r, 3) + '</td></tr>').join('') + '</tbody></table></div>'
    + '<p class="foot">By Giacomo Aureo. Made with AI.</p>';
  P.querySelectorAll('[data-solid]').forEach((b) => b.onclick = () => { const top = $('#sheet').scrollTop; pick(b.dataset.solid); $('#sheet').scrollTop = top; const n = P.querySelector('[data-solid="' + b.dataset.solid + '"]'); if (n) n.focus({ preventScroll: true }); });
  LY.bindCompare();
  if (!edge) $('#toEdge').onclick = () => { S.unit = 'edge'; sync(); setHash(); $('#tab-numbers').focus(); };
}
// the letters used in the exact column, explained only when they appear
const legend = (t) => (t.includes('Φ') ? 'Φ = (1 + √5)/2 ≈ 1.618. ' : '') + ['t', 'ξ'].filter((k) => new RegExp('(^|[^a-z])' + k + '($|[^a-z])').test(t)).map((k) => k + ' ≈ ' + (+D.constants[k].value).toFixed(4) + ', ' + D.constants[k].name + ', solves ' + D.constants[k].cubic + '. ').join('');

// ---------- state ----------
function sync() {   // every control and text that follows the state
  const e = at(), u = UNITS[S.unit], name = S.fill ? SP.fill().name : e ? e.name : slideText().name;
  $('#solidLine').textContent = S.near ? (S.near === 45 ? D.nearMiss.name : 'Cap turned ' + S.near + '°') : name; $('#unitLine').textContent = S.sliding || S.fill ? '' : ' · ' + u.line; document.body.classList.toggle('sliding', S.sliding); $('#solidSel').value = S.fill ? '' : S.id || ''; $('#solidSel').options[0].textContent = S.fill ? 'Filling space' : 'On a slide'; $('#style').value = $('#style2').value = S.look;
  $('#stSolid').textContent = e ? e.name : ''; $('#stLook').textContent = S.look; $('#stUnit').textContent = u.line; $('#unitSel').value = S.unit; $('#center').checked = S.center;
  $$('#exploreBody [data-solid]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.solid === S.id)));
  $$('[data-cut]').forEach((b) => b.setAttribute('aria-pressed', String(S.sliding && b.dataset.cut === S.from))); $$('[data-move]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.move === S.move))); $('#moveText').textContent = moveText(); $('#stCut').textContent = S.sliding ? low(nameOf(S.from)) : 'off';
  $$('[data-hold]').forEach((el) => { el.value = S.hold; }); $('#holdText').textContent = D.holds.find((h) => h.id === S.hold).text;
  $('#ghost').checked = S.ghost; $('#corners').checked = S.corners; $('#ghost').disabled = $('#corners').disabled = S.hold !== 'start'; $$('#sec-cut .tog').forEach((l) => l.classList.toggle('off', S.hold !== 'start'));
  const note = S.hold !== 'start' ? 'The outline and the corners show while the starting solid holds still.' : S.corners && S.move !== 'cut' ? 'The corners cut away show on the Cut slider only.' : S.sliding && S.corners && S.u > 0.5 ? 'Past the middle the cuts overlap, so the corners no longer come apart as pieces.' : ''; $('#cutNote').hidden = !note; $('#cutNote').textContent = note;
  syncCard(); LY.sync(); $$('.clearHi').forEach((b) => b.setAttribute('aria-disabled', String(!S.gold)));
  $('#view').setAttribute('aria-label', '3D model: ' + low(name) + '; drag to turn, scroll or pinch to zoom; with the keyboard, arrow keys turn it, plus and minus zoom, 0 fits it');
  colorState(); renderOpen();
}
const PANES = { golden: () => GO.render(), space: () => SP.render(), numbers: () => renderNumbers(), make: () => MK.render() };
function renderOpen() { for (const [k, go] of Object.entries(PANES)) if (!$('#pane-' + k).hidden && !(glide && k === 'make')) go(); }   // the open tab follows the state; the nets wait for a slide to stop
// the slide a solid sits on: the one in use if it passes that solid, else the first move the data gives, a plain cut before the others
const MOVE_OF = { cut: 'cut', expand: 'expand', 'cut both': 'both', 'expand and twist': 'turn' };
function settle(id) {
  S.id = S.last = id; S.sliding = false; S.w = null; const on = () => S.from && route().stops.find((x) => x.id === id), list = entryOf(id).from;
  if (!on()) { const [from, how] = list.find((x) => x[1] === 'cut') || list[0]; S.from = from; S.move = MOVE_OF[how]; }
  S.u = on().u;
}
function pick(id) {
  if (!entryOf(id) || (id === S.id && !S.sliding && S.near === null && !S.fill && !S.gold)) return; S.tour = -1; leave(); halt(); const was = showing(), slid = S.sliding; settle(id); S.faceTurn = -1;
  build(); if (slid) { resized(was); V.fitTo(fitR()); } else { G.scale.setScalar(1); ease = null; } sync(); setHash();
  if (['face', 'corner', 'edge'].some((v) => $('#views [data-v=' + v + ']').getAttribute('aria-pressed') === 'true')) view($('#views [aria-pressed=true]').dataset.v);
}
function setLook(v) { ease = null; G.scale.setScalar(1); S.look = LOOKS.includes(v) ? v : DEFAULTS.look; build(); sync(); setHash(); }

// ---------- hash: #<solid>&unit=corner&look=solid&center=0, or #<move>-<platonic>&at=0.35&hold=mid&ghost=0&corners=1 for a slide (map=0.3,0.4 in place of at: off the sliders); hand=right for the other snub; a setting at its default is left out. #tour-<n>, #golden-<row> and #fill-<filling>&size=2&gap=0.3 also take unit, look and center. #explore and #numbers open a tab. ----------
const TABS = ['explore', 'golden', 'space', 'numbers', 'make'];
let hashBusy = false;
// the link of what is shown. A tour step is written as tour-<n> while its own view stands, and as the view itself once the visitor has changed it.
function linkNow() {
  const own = [S.unit !== DEFAULTS.unit && 'unit=' + S.unit, S.look !== DEFAULTS.look && 'look=' + S.look, !S.center && 'center=0'].filter(Boolean);
  if (S.gold) return ['golden-' + S.gold, ...own].join('&'); if (S.fill) return ['fill-' + S.fill, S.size && 'size=' + S.size, S.gap && 'gap=' + S.gap, ...own].filter(Boolean).join('&');
  const q = [...own, S.hold !== DEFAULTS.hold && 'hold=' + S.hold, !S.ghost && 'ghost=0', S.corners && 'corners=1', S.hand === 'right' && 'hand=right', S.sph && 'sph=' + S.sph.split(' ').join('.'), S.labels && 'labels=1', S.dual !== 'off' && 'dual=' + S.dual, S.tet && 'tet=1', S.pair !== 'off' && 'pair=' + S.pair, S.near !== null && 'cap=' + S.near, S.cmp && 'cmp=' + S.cmp, S.cmp && S.by !== 'edge' && 'by=' + S.by].filter(Boolean); if (S.sliding) q.unshift(S.w ? 'map=' + toMap(fam(), S.w).slice(0, 2).map((x) => +x.toFixed(4)).join() : 'at=' + +S.u.toFixed(4)); return S.sliding ? [S.move + '-' + S.from, ...q].join('&') : S.id === D.start && !q.length ? '' : [S.id, ...q].join('&');
}
let tourLink = '';   // the link of the tour step's own view
function setHash(h) {
  if (h === undefined) { h = linkNow(); if (S.tour >= 0 && h === tourLink) h = ['tour-' + (S.tour + 1), ...h.split('&').filter((x) => /^(unit|look|center)=/.test(x))].join('&'); }
  hashBusy = true; try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (e) {} setTimeout(() => hashBusy = false, 0);
}
function fromHash() { follow(location.hash.slice(1)); }
const MOVED = /^golden-tet-(midline|radius|triangle|cuts)(?=&|$)/;   // four Golden rows now on the Platonic Solids page: their old links go there
function follow(h) {   // open the part of a link after #
  const moved = MOVED.exec(h); if (moved) { location.replace('../platonic-solids/#' + moved[0]); return; }
  try { h = decodeURIComponent(h); } catch (e) { /* a stray % in the link: read it as typed */ }
  leave(); S.tour = -1; S.size = S.gap = 0; const [hashRoute, ...rest] = h.split('&'), q = Object.fromEntries(rest.map((x) => x.split('=')));
  S.unit = Object.hasOwn(UNITS, q.unit || '') ? q.unit : DEFAULTS.unit; S.look = LOOKS.includes(q.look) ? q.look : DEFAULTS.look; S.center = q.center !== '0';
  const tourAt = /^tour-(\d+)$/.exec(hashRoute); if (tourAt && D.tour[tourAt[1] - 1]) return tourTo(tourAt[1] - 1);
  halt(); ease = null; G.scale.setScalar(1); S.from = null; S.move = 'cut'; S.faceTurn = -1; S.hand = q.hand === 'right' ? 'right' : 'left'; const [, move, from] = /^(\w+)-(\w+)$/.exec(hashRoute) || [];
  settle(entryOf(hashRoute) ? hashRoute : D.start); S.hold = D.holds.some((x) => x.id === q.hold) ? q.hold : DEFAULTS.hold; S.ghost = q.ghost !== '0'; S.corners = q.corners === '1';
  if (from && platonic(from) && routeInfo(move)) {
    S.from = from; S.move = move; S.sliding = true; const m = (q.map || '').split(',').map(Number);
    if (m.length === 2 && m.every((x) => x >= 0) && m[0] + m[1] <= 1 && !route().turned) { S.w = fromMap(fam(), [...m, 1 - m[0] - m[1]]); S.u = route().near(toMap(fam(), S.w)).u; S.id = null; }
    else { const key = route().stops.find((x) => x.key === q.stop), u = key ? key.u : Math.max(0, Math.min(1, +q.at || 0)), st = route().stops.find((x) => Math.abs(x.u - u) < 6e-4); S.u = st ? st.u : u; S.id = st && st.id && entryOf(st.id) ? st.id : null; }
  }
  S.sph = (q.sph || '').split('.').filter((k) => /^(corner|mid|in\d+)$/.test(k)).join(' '); S.labels = q.labels === '1'; S.tet = q.tet === '1'; S.dual = ['with', 'alone'].includes(q.dual) ? q.dual : 'off'; S.pair = ['side', 'over'].includes(q.pair) ? q.pair : 'off';
  S.near = !S.sliding && S.id === D.nearMiss.of && q.cap && +q.cap >= 0 && +q.cap <= 45 ? Math.round(+q.cap * 2) / 2 : null; S.cmp = entryOf(q.cmp) || platonic(q.cmp) ? q.cmp : ''; S.by = ['corner', 'volume'].includes(q.by) ? q.by : 'edge';
  const [, mode, id] = /^(golden|fill)-([\w-]+)$/.exec(hashRoute) || [];
  if (mode === 'golden' && GO.aspect(id)) GO.light(id); else if (mode === 'fill' && SP.fill(id)) SP.show(id, { size: [1, 2, 3].includes(+q.size) ? +q.size : 0, gap: Math.max(0, Math.min(1, +q.gap || 0)) }); else build();
  sync(); if (LY.reach() > 1) V.fitTo(fitR());
  if (TABS.includes(hashRoute)) { setSheet(true); setTab(hashRoute); }
}

let setSheet, setTab;
async function main() {
  let why = 'the request did not get through';   // what went wrong, for the still page that stands in
  try { const r = await fetch(new URL('../data/archimedean-solids.json?v=11', import.meta.url)); why = 'the server answered ' + r.status; if (!r.ok) throw new Error(r.status); why = 'the file is damaged'; D = await r.json(); NAMES = constantsOf(D); }
  catch (e) { console.error('Archimedean data not loaded:', e); $('#dataWhy').textContent = why; $('#noGLWhy').hidden = true; $('#dataNote').hidden = false; $('#dataRetry').onclick = () => location.reload(); showFallback(); loaded('__asReady'); return; }
  const ctx = { S, D, V, G, num, low, article, esc, dec, colorOf, glyph, POLY, SIZE, HOLD_C, $, $$, entryOf, platonic, everything, modelOf, faceMesh, geoOf, names: NAMES, at, here, kindSides, lengthText, relayer, setNear, setHash: () => setHash(), centerMark, drawn: () => inEdges(modelNow()), scaleNow: () => shownR / unitR(), turned: turnedOver,
    layers: () => LY, pick, goStop: openStop, rebuild, clearGold, openColors, picked: (k) => k in CUST, leave, settle, famOf, shapesNow, stem, isDark, invalidate, fit: () => V.fitTo(fitR()), closeSheet: () => setSheet(false), endFill: () => pick(S.id) };
  ctx.golden = GO = initGolden(ctx); ctx.space = SP = initSpace(ctx); MK = initMake(ctx); LY = initLayers(ctx);
  settle(D.start); renderExplore(); renderTour();
  $('#solidSel').innerHTML = '<option value="" hidden>On a slide</option>' + D.families.map((f) => '<optgroup label="' + esc(f.name) + '">' + f.solids.map((id) => '<option value="' + id + '">' + esc(entryOf(id).name) + '</option>').join('') + '</optgroup>').join('');
  $('#solidSel').onchange = (e) => pick(e.target.value); $('#style').onchange = (e) => setLook(e.target.value);
  ({ setSheet, setTab } = bindShell(V, { tabs: TABS, fitR, onTab: (t) => { if (PANES[t]) PANES[t](); } }));
  $('#sec-keys li:nth-child(2)').innerHTML = 'Elsewhere, <b>←</b> and <b>→</b> step through the solids, or the stops of a slide.';
  $$('#views button').forEach((b) => b.onclick = () => view(b.dataset.v)); $$('.clearHi').forEach((b) => b.onclick = clearGold); $('#tourGo').onclick = () => { tourTo(0); $('#tTitle').focus({ preventScroll: true }); }; addEventListener('beforeprint', () => MK.sheet());
  addEventListener('keydown', (e) => {   // the arrow keys step through the solids, or a slide's stops; the tabs, fields and the focused model use them themselves
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest('input,select,textarea'))) return;
    if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
  });
  const recolor = () => { if (fields.edge) fields.edge.set(colorOf('edge')); paint(); };   // the edges' default follows light and dark
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  addEventListener('hashchange', () => { if (!hashBusy) fromHash(); });
  fromHash(); V.fitTo(fitR(), true, DEFAULT_DIR); V.start(); loaded('__asReady');
}
main();
window.__as = { S, V, camera, CUST, colorOf, pick, view, setLook, modelOf, startCut, slideTo, play, route: () => route(), shown: () => showing(), setMap, goNamed, setNear, relayer, tourTo, follow, clearGold, shapesNow, get GO() { return GO; }, get SP() { return SP; }, get MK() { return MK; }, get LY() { return LY; }, setHand, here: () => here(), corners: () => shapeAt(fam(), here().w, here().turn).V, scale: () => fam().most[S.hold] / HELD[S.hold](here().f, fam()), get place() { return toMap(fam(), here().w); }, get cut() { return cut; }, get D() { return D; }, get model() { return model; }, get faceMeshes() { return faceMeshes; } };
