// archimedean-solids.js · the Archimedean Solids page of the Forms site, on the shared viewer (js/viewer3d.js).
// One of the 13 solids at a time, built by js/archimedean-math.js from the exact text in data/archimedean-solids.json:
// the picker, a slider that cuts a Platonic solid down to its dual (with what holds still while it moves), three looks, a color for each kind of face, the center point, the unit switch, views onto a face, a corner or an edge, and the numbers.
import { createViewer, bindShell, toast, loaded, THREE } from './viewer3d.js?v=7';
import { colorField, normHex } from './color-picker.js?v=1';
import { exact, constantsOf, solidFor, cutRoute, cutAt, cutFacts, trianglePoint } from './archimedean-math.js?v=1';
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
const DEFAULTS = { look: 'glass', unit: 'edge', center: true, hold: 'start', ghost: true, corners: false };   // hold: the owner picks the default in ledger D7
// id: the Archimedean solid shown, null at a Platonic end of a slide or between stops. from, u: the slide's Platonic solid and position (0 to 1), null where no cut leads.
// sliding: false shows the solid on its own, filling the screen; true draws the slide (its ghost, its held size).
const S = { id: null, last: null, from: null, u: 0, sliding: false, ...DEFAULTS, faceTurn: -1 };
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
const fitR = () => SIZE * (S.sliding && cornersOn() ? 1.18 : 1.04);

// ---------- colors: one for each kind of face, the edges and the center point ----------
const BASE = { 3: '#d9a93a', 4: '#2f78c4', 5: '#c8452f', 6: '#1f9e89', 8: '#7a4fc9', 10: '#b8437c', center: '#e0553f' };
const baseColor = (k) => (k === 'edge' ? (isDark() ? '#e6d6b4' : '#4a3621') : BASE[k]);
const CUST = {};   // only what the visitor changed, kept in this browser; not part of a link or of Reset
try { for (const [k, v] of Object.entries(JSON.parse(store.get('forms.archimedean.colors') || '{}'))) if ((k in BASE || k === 'edge') && normHex(v)) CUST[k] = normHex(v); } catch (e) {}
const colorOf = (k) => CUST[k] || baseColor(k);
const saveColors = () => store.set('forms.archimedean.colors', Object.keys(CUST).length ? JSON.stringify(CUST) : null);
function paint() {   // colors alone, so a pick shows while it is dragged
  for (const n of sidesN) document.documentElement.style.setProperty('--f' + n, colorOf(n));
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
const modelOf = (id) => { if (!built.has(id)) built.set(id, solidFor(entryOf(id), NAMES)); return built.get(id); };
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
  clearModel(); centerMark.visible = S.center;
  if (S.sliding) { buildCut(); place(); return; }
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
  G.add(struts, joints); paint();
}

// ---------- the cut slider: a fixed set of corners, faces and edges for each half of the slide, moved in place ----------
const HOLD_C = '#7a4fc9';
const routes = new Map();
const routeOf = (from) => {
  if (!routes.has(from)) {
    const P = solidFor(platonic(from), NAMES), r = cutRoute(P), dual = platonic(from).dual;
    // the stops: both ends, and every cut in the data that starts from this solid or, past the middle, from its dual
    const stops = [{ u: 0, id: from, t: '0' }, { u: 1, id: dual, t: '0', past: true }];
    for (const c of D.cuts) { if (c.from === from) stops.push({ u: num(c.t), id: c.to, t: c.t, cut: c }); if (c.from === dual && num(c.t) < 0.5) stops.push({ u: 1 - num(c.t), id: c.to, t: c.t, past: true }); }
    stops.sort((a, b) => a.u - b.u);
    // how large each held size may be drawn, so that the whole slide stays on screen
    const HELD = { start: () => len(P.V[0]), edge: (f) => f.longest, mid: (f) => f.nearest, corner: (f) => f.corner }, most = {};
    for (const h in HELD) most[h] = SIZE / Math.max(...[...Array(201)].map((_, i) => { const f = cutFacts(r, i / 200); return f.corner / HELD[h](f); }));
    routes.set(from, { ...r, from, dual, stops, whole: cutFacts(r, 0), scale: (f) => most[S.hold] / HELD[S.hold](f), held: () => most[S.hold], thin: 0.055 });
  }
  return routes.get(from);
};
const route = () => routeOf(S.from);
const stopAt = (u = S.u) => route().stops.find((x) => Math.abs(x.u - u) < 1e-9);
const nameOf = (id) => (entryOf(id) || platonic(id)).name;
let cut = null, shownR = SIZE;   // cut: the meshes of the slide; shownR: the corners' distance from the center as drawn
function buildCut() {
  const r = route(), E = r.P.E.length;
  cut = { halves: S.look === 'struts' ? [] : r.stages.map((st) => [st.old, st.cut].map((list, kind) => {
    const n = list[0].idx.length, g = geoOf(list.length * n); let i = 0;
    for (const f of list) for (let j = 0; j < 3 * n; j++) g.attributes.normal.setXYZ(i++, ...f.n);
    const m = faceMesh(g); m.frustumCulled = false; m.children.forEach((c) => { c.frustumCulled = false; }); m.userData = { list, kind }; return m;
  })) };
  edgeMat = new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.4 });
  cut.struts = new THREE.InstancedMesh(CYL, edgeMat, 3 * E); cut.joints = new THREE.InstancedMesh(BALL, edgeMat, 2 * E); G.add(cut.struts, cut.joints);
  if (S.hold === 'start' && S.ghost) {
    ghostMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 }); const g = new THREE.BufferGeometry(), k = r.held() / len(r.P.V[0]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(r.P.E.flatMap(([a, b]) => [...mul(r.P.V[a], k), ...mul(r.P.V[b], k)]), 3)); G.add(new THREE.LineSegments(g, ghostMat));
  }
  if (S.hold === 'mid' || S.hold === 'corner') {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r.held(), 64, 40), new THREE.MeshStandardMaterial({ color: HOLD_C, transparent: true, opacity: S.hold === 'mid' ? 0.4 : 0.16, depthWrite: false, roughness: 0.6 }));
    ball.renderOrder = 3; G.add(ball);
  }
  if (S.hold === 'edge') { cut.mark = new THREE.InstancedMesh(CYL, new THREE.MeshStandardMaterial({ color: HOLD_C, emissive: HOLD_C, emissiveIntensity: 0.3, roughness: 0.4 }), 1); G.add(cut.mark); }
  if (cornersOn()) {   // the pieces cut away: a pyramid at each corner of the starting solid, moved out a little
    const g = geoOf(2 * E); cut.pieces = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#b9a88a', roughness: 0.7, side: THREE.DoubleSide, flatShading: true })); cut.pieces.frustumCulled = false; G.add(cut.pieces);
  }
}
const cornersOn = () => S.corners && S.hold === 'start';
function place() {   // move everything to S.u
  const r = route(), f = cutFacts(r, S.u), { stage, half, t, V: raw } = cutAt(r, S.u), k = r.scale(f), V = raw.map((p) => mul(p, k)), [n, q] = stage.sides;
  shownR = f.corner * k; model = null;
  // the old faces go from n sides to 2n and back to n: their color goes with them, fully changed where the faces are regular
  const stop = r.stops.filter((x) => (half ? x.u > 0.5 && x.u < 1 : x.u > 0 && x.u < 0.5))[0], ts = half ? 1 - stop.u : stop.u, w = Math.max(0, Math.min(1, t <= ts ? t / ts : (0.5 - t) / (0.5 - ts)));
  cut.halves.forEach((pair, h) => pair.forEach((m) => {
    m.visible = h === half; if (!m.visible) return;
    const p = m.geometry.attributes.position; let i = 0;
    for (const face of m.userData.list) { const c = mul(face.n, dot(face.n, V[face.idx[0]])), len_ = face.idx.length; for (let j = 0; j < len_; j++) { p.setXYZ(i++, ...c); p.setXYZ(i++, ...V[face.idx[j]]); p.setXYZ(i++, ...V[face.idx[(j + 1) % len_]]); } }
    p.needsUpdate = true; m.userData.mix = m.userData.kind ? [q, 0, 0] : [n, 2 * n, w];
  }));
  faceMeshes = cut.halves[half] || [];
  const thick = Math.min(0.055, 0.075 * f.longest * k) * LOOK_R[S.look], edges = [...stage.oldEdges, ...stage.cutEdges].map(([a, b]) => [V[a], V[b]]);
  strutMatrices(cut.struts, edges, thick); ballMatrices(cut.joints, V, thick * 1.45);
  if (cut.mark) { const list = f.oldEdge >= f.newEdge ? stage.oldEdges : stage.cutEdges, best = list.map(([a, b]) => [V[a], V[b]]).sort((x, y) => dot(add(...y), DEFAULT_DIR) - dot(add(...x), DEFAULT_DIR))[0]; strutMatrices(cut.mark, [best], thick * 1.9); }
  if (cut.pieces) {
    cut.pieces.visible = !half && t > 1e-6;   // past the middle the cuts overlap, so the pieces no longer come apart
    if (!half) { const p = cut.pieces.geometry.attributes.position; let i = 0;
      stage.cut.forEach((face, a) => { const tip = mul(r.P.V[a], k), out = mul(unit(tip), 0.14 * SIZE), v = face.idx.map((j) => add(V[j], out)), top = add(tip, out); v.forEach((x, j) => { const y = v[(j + 1) % v.length]; p.setXYZ(i++, ...top); p.setXYZ(i++, ...x); p.setXYZ(i++, ...y); }); });
      for (; i < p.count; i++) p.setXYZ(i, 0, 0, 0); p.needsUpdate = true; cut.pieces.geometry.computeVertexNormals(); }
  }
  paint();
}
// the solid as drawn now, in solidOf's form (a slide's is worked out only when a view asks for it)
const modelNow = () => model || (model = solidOf(uniq(cutAt(route(), S.u).V), 'cut'));

// moving: a slide to a stop or the Play button runs through one animation; a change of size (what holds still, the start of a slide) eases through G.scale
let glide = null, ease = null, pause = 0;
const showing = () => shownR * G.scale.x;
function resized(before) { if (V.reduced || Math.abs(before / shownR - 1) < 0.005) { G.scale.setScalar(1); ease = null; return; } G.scale.setScalar(before / shownR); ease = { from: before / shownR, s: performance.now() }; invalidate(); }
V.onFrame((now) => {
  let busy = false;
  if (ease) { const k = Math.min(1, (now - ease.s) / 450), e = 1 - (1 - k) ** 3; G.scale.setScalar(ease.from + (1 - ease.from) * e); if (k >= 1) ease = null; busy = true; }
  if (glide) { const k = Math.max(0, Math.min(1, (now - glide.s) / glide.dur)), e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2, g = glide; if (k >= 1) glide = null; slideTo(k >= 1 ? g.to : g.from + (g.to - g.from) * e); if (k >= 1 && g.then) g.then(); busy = true; }
  return busy;
});
const halt = () => { glide = null; clearTimeout(pause); if (S.playing) { S.playing = false; syncPlay(); } };
function slideTo(u) {   // the one way the position changes
  const was = showing(), start = !S.sliding; S.u = Math.max(0, Math.min(1, u)); const st = stopAt(); if (st) S.u = st.u;
  S.id = st && entryOf(st.id) ? st.id : null; if (S.id) S.last = S.id;
  if (start) { S.sliding = true; build(); resized(was); } else place();
  sync();
}
function glideTo(u, dur, then) { if (V.reduced || Math.abs(u - S.u) < 1e-9) { slideTo(u); if (then) then(); return; } glide = { from: S.u, to: u, s: performance.now(), dur, then }; invalidate(); }
const nextStop = (d) => { const l = route().stops.filter((x) => (d > 0 ? x.u > S.u + 1e-9 : x.u < S.u - 1e-9)); return d > 0 ? l[0] : l[l.length - 1]; };
const goStop = (x) => { halt(); if (x) glideTo(x.u, 700, setHash); };
function play() {
  if (S.playing) { halt(); setHash(); return; }
  halt(); if (S.u > 1 - 1e-9) slideTo(0); S.playing = true; syncPlay();
  const on = () => { const x = nextStop(1); if (!x || !S.playing) { halt(); setHash(); return; } glideTo(x.u, 1200 + 7000 * (x.u - S.u), () => { pause = setTimeout(on, V.reduced ? 1600 : 1000); }); };
  on();
}
function startCut(from) { halt(); S.from = from; const was = showing(); S.sliding = true; S.u = 0; S.id = null; build(); resized(was); sync(); setHash(); }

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

// ---------- text ----------
const article = (name) => (/^[aeiou]/i.test(name) ? 'an ' : 'a ') + name;
const facesText = (e) => e.faces.map((f) => f.count + ' ' + POLY[f.n][1]);
const madeOf = (e) => e.from.map(([p, how]) => { const c = D.cuts.find((x) => x.from === p && x.to === e.id); return D.moves[how].replace('{a}', article(p)).replace('{t}', c ? c.t : ''); });
const faceCount = (e) => e.faces.reduce((a, f) => a + f.count, 0);
const order = () => D.families.flatMap((f) => f.solids);
// the faces shown now: the solid's own, a Platonic solid's at the ends of a slide, else the two kinds a cut makes
function facesNow() {
  if (at()) return at().faces; const st = stopAt(); if (st) return platonic(st.id).faces;
  const { stage } = cutAt(route(), S.u), [n, q] = stage.sides, all = [{ n: 2 * n, count: stage.old.length }, { n: q, count: stage.cut.length }];
  return all.sort((x, y) => x.n - y.n);
}
const pct = (v) => (v * 100).toFixed(1) + '%';
const low = (s) => s.toLowerCase();
function slideText() {   // the name, the depth and the readout at S.u
  const r = route(), f = cutFacts(r, S.u), st = stopAt(), past = S.u > 0.5, base = past ? r.dual : r.from;
  const name = st ? nameOf(st.id) : 'Partly cut ' + low(nameOf(base));   // one line, so the card holds still under a drag
  const depth = st ? st.t : dec(f.t, 3), whole = st && (st.u === 0 || st.u === 1);
  const what = whole ? 'the whole ' + low(nameOf(st.id)) : 'of each ' + low(nameOf(base)) + ' edge, both ends';
  const part = st && st.cut, share = (v, t) => pct(v) + (t ? ' = ' + t : '');
  const split = f.t < 1e-9 ? 'not cut' : '1 : ' + fmt((1 - 2 * f.t) / f.t) + ' : 1';
  return { name, depth: whole ? '0' : depth, what, split, volume: share(f.volume / r.whole.volume, part && part.volumeLeft), area: share(f.area / r.whole.area, part && part.areaLeft), base, f };
}
const fmt = (v) => (Math.abs(v) < 1e-9 ? '0' : Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(3));
const holdSelect = (id) => '<label class="field"><span>Hold still</span><select id="' + id + '" data-hold>' + D.holds.map((h) => '<option value="' + h.id + '">' + esc(h.name) + '</option>').join('') + '</select></label>';
function renderTour() {   // the card once; syncCard() fills it, so a drag on the slider never loses its handle
  $('#tour').innerHTML = '<div class="tk"><span id="cFam"></span><span class="cnt" id="cNum"></span></div><h2 id="cName" aria-live="polite"></h2>'
    + '<div id="cSlide"><div class="kslide"><label for="cutU">Cut <b class="kval" id="slDepth"></b> <span class="kkind" id="slWhat"></span></label><input type="range" class="kin" id="cutU" min="0" max="1" step="0.001"><div class="ticks" id="slTicks"></div></div>'
    + '<p class="fine" id="slRead"></p><div id="slHold">' + holdSelect('hold') + '</div></div>'
    + '<p class="val" id="cCfg"></p><ul class="faces" id="cFaces"></ul><p id="cCounts"></p><ul class="made" id="cMade"></ul>'
    + '<button type="button" id="slideEnd" hidden>Back to the solids</button><div class="nav"><button type="button" id="back"></button><button type="button" id="play" aria-label="Play the cut" title="Play the cut">▶</button><button type="button" id="next"></button></div>';
  $('#back').onclick = () => step(-1); $('#next').onclick = () => step(1); $('#play').onclick = play; $('#slideEnd').onclick = endSlide;
  const el = $('#cutU');
  el.oninput = () => { halt(); const u = +el.value, near = route().stops.find((x) => Math.abs(x.u - u) < 0.014); slideTo(near ? near.u : u); };
  el.onchange = () => setHash();
  // keys: arrows move by 0.01 and never skip a stop, Page Up and Page Down go from stop to stop, Home and End to the ends
  el.onkeydown = (e) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key], page = { PageUp: 1, PageDown: -1 }[e.key]; let u;
    if (d) { const x = nextStop(d); u = S.u + d * 0.01; if (x && d * (x.u - u) < 0) u = x.u; } else if (page) { const x = nextStop(page); u = x ? x.u : S.u; } else if (e.key === 'Home') u = 0; else if (e.key === 'End') u = 1; else return;
    e.preventDefault(); halt(); slideTo(u); setHash();
  };
  bindHold($('#tour'));
}
function syncCard() {
  const e = at(), all = order(), fam = e && D.families.find((f) => f.id === e.family), sl = S.from && slideText(), st = S.from && stopAt(), name = e ? e.name : sl.name, faces = facesNow(), text = (id, t) => { const el = $(id); if (el.textContent !== t) el.textContent = t; };
  text('#cFam', S.sliding ? 'Cutting ' + article(low(nameOf(S.from))) : fam.name); $('#cNum').hidden = S.sliding; text('#cNum', S.sliding ? '' : (all.indexOf(e.id) + 1) + ' of ' + all.length); text('#cName', name);
  $('#cSlide').hidden = !S.from; $('#play').hidden = !S.from; $('#slHold').hidden = $('#slideEnd').hidden = !S.sliding;
  if (S.from) {
    const r = route(), el = $('#cutU'); if (Math.abs(+el.value - S.u) > 6e-4) el.value = S.u; el.setAttribute('aria-valuetext', 'cut ' + sl.depth + ', ' + sl.what + ', ' + low(name));
    text('#slDepth', sl.depth); text('#slWhat', sl.what); text('#slRead', 'Each edge splits ' + sl.split + '. Left of the ' + low(nameOf(S.from)) + ': volume ' + sl.volume + ', area ' + sl.area + '.');
    if ($('#slTicks').dataset.from !== S.from) {
      $('#slTicks').dataset.from = S.from; $('#slTicks').innerHTML = r.stops.map((x) => '<button type="button" data-u="' + x.u + '" style="left:' + x.u * 100 + '%" title="' + esc(nameOf(x.id)) + '" aria-label="' + esc(nameOf(x.id)) + '">' + tickMark(x) + '</button>').join('');
      $$('#slTicks button').forEach((b) => b.onclick = () => goStop(r.stops.find((x) => x.u === +b.dataset.u)));
    }
    $$('#slTicks button').forEach((b) => b.setAttribute('aria-current', String(S.u === +b.dataset.u)));
  }
  const regular = e || st, cfg = e ? e.config : st ? Array(platonicAround(st.id)).fill(faces[0].n).join('.') : [cutAt(route(), S.u).stage.sides[1], ...Array(2).fill(2 * cutAt(route(), S.u).stage.sides[0])].join('.');
  const key = cfg + (regular ? '' : '~'); if ($('#cCfg').dataset.key !== key) { $('#cCfg').dataset.key = key; $('#cCfg').innerHTML = '<span class="cfg" aria-hidden="true">' + cfg.split('.').map((n) => glyph(+n)).join('') + '</span> ' + cfg + ' <small>' + (regular ? 'round every corner' : 'sides of two lengths') + '</small>'; $('#cFaces').innerHTML = faces.map((f) => '<li>' + glyph(f.n) + f.count + ' ' + POLY[f.n][1] + '</li>').join(''); }
  const c = countsNow(); text('#cCounts', c.corners + ' corners, ' + c.edges + ' edges, ' + c.faces + ' faces.');
  $('#cMade').hidden = S.sliding; $('#cMade').innerHTML = S.sliding ? '' : madeOf(e).map((t) => '<li>' + esc(t) + '</li>').join('');
  text('#back', S.sliding ? '‹ Stop' : '‹ Back'); text('#next', S.sliding ? 'Stop ›' : 'Next ›');
  for (const [id, d, w] of [['#back', -1, 'Previous'], ['#next', 1, 'Next']]) { $(id).setAttribute('aria-label', w + (S.sliding ? ' stop' : ' solid')); $(id).disabled = S.sliding && !nextStop(d); }
}
const platonicAround = (id) => routeOf(id).stages[0].sides[1];   // faces round a corner
const tickMark = (x) => { const e = entryOf(x.id), kinds = (e ? [...new Set(e.config.split('.'))] : [platonic(x.id).faces[0].n]); return kinds.map((n) => glyph(+n)).join(''); };
function countsNow() {
  const e = at(); if (e) return { corners: e.corners, edges: e.edges, faces: faceCount(e) };
  const r = route(), P = r.P, Q = r.Q, x = stopAt(), s = x && (x.u === 0 ? P : x.u === 1 ? Q : null);
  if (x && !s) { const f = platonic(x.id).faces[0], E = f.n * f.count / 2; return { corners: E - f.count + 2, edges: E, faces: f.count }; }   // the octahedron in the middle of the tetrahedron's slide
  return s ? { corners: s.V.length, edges: s.E.length, faces: s.F.length } : { corners: 2 * P.E.length, edges: 3 * P.E.length, faces: P.F.length + P.V.length };
}
function syncPlay() { const b = $('#play'); b.textContent = S.playing ? '❚❚' : '▶'; b.setAttribute('aria-label', S.playing ? 'Pause' : 'Play the cut'); b.title = S.playing ? 'Pause' : 'Play the cut'; }
function endSlide() { pick(S.id || S.last || D.start); $('#next').focus({ preventScroll: true }); }
function step(d) { if (S.sliding) return goStop(nextStop(d)); const all = order(); pick(all[(all.indexOf(S.id) + d + all.length) % all.length]); }
// what holds still: the card's list and the one under Explore show the same choice
function bindHold(root) { root.querySelectorAll('[data-hold]').forEach((el) => { el.value = S.hold; el.onchange = () => { S.hold = el.value; reshape(); }; }); }
function reshape() { if (!S.sliding && S.from) slideTo(S.u); else if (S.sliding) { const was = showing(); build(); resized(was); } V.fitTo(fitR()); sync(); setHash(); }

// ---------- Explore ----------
function renderExplore() {
  const p = $('#exploreBody');
  p.innerHTML = '<details class="sec" open id="sec-cut"><summary>Cut a Platonic solid <span id="stCut"></span></summary><div class="secBody"><p class="fine">Pick a start, then drag the slider on the info card. It runs to the midpoint solid and on to the dual.</p>'
      + '<div class="chips" role="group" aria-label="Start from">' + D.platonic.map((e) => '<button type="button" data-cut="' + e.id + '" aria-pressed="false">' + esc(e.name) + '</button>').join('') + '</div>'
      + holdSelect('hold2') + '<p class="fine" id="holdText"></p>'
      + '<label class="tog"><input type="checkbox" id="ghost"> Outline of the starting solid</label><label class="tog"><input type="checkbox" id="corners"> The corners cut away</label><p class="fine" id="cutNote" hidden></p></div></details>'
    + '<details class="sec" open id="sec-solids"><summary>Solids <span id="stSolid"></span></summary><div class="secBody solids">'
      + D.families.map((f) => '<h3>' + esc(f.name) + '</h3>' + f.solids.map((id) => { const e = entryOf(id); return '<button type="button" data-solid="' + id + '" aria-pressed="false" aria-label="' + esc(e.name + ', ' + e.config) + '"><span>' + esc(e.name) + '</span>' + cfgHtml(e) + '</button>'; }).join('')).join('') + '</div></details>'
    + '<details class="sec" open id="sec-look"><summary>Look <span id="stLook"></span></summary><div class="secBody">'
      + '<label class="field"><span>Style</span><select id="style2"><option value="glass">Glass</option><option value="solid">Solid</option><option value="struts">Struts</option></select></label>'
      + '<label class="tog"><input type="checkbox" id="center"> Center point</label>'
      + '<label class="field"><span>Spin direction</span><select class="spinDir" id="spinDir2"><option value="cw">↻ Clockwise, seen from above</option><option value="ccw">↺ Counterclockwise</option></select></label>'
      + '<label class="field"><span>Spin speed</span><select id="spinSpeed"><option value="0.5">Slow</option><option value="1.2" selected>Gentle</option><option value="3">Brisk</option></select></label></div></details>'
    + '<details class="sec" open id="sec-colors"><summary>Colors <span id="stColors"></span></summary><div class="secBody"><p class="fine">One color for each kind of face, on every solid. Your colors are kept in this browser; Reset at the top leaves them alone.</p><div id="colors"></div><button type="button" id="colorsReset">Reset the colors</button></div></details>'
    + '<details class="sec" id="sec-unit"><summary>Unit <span id="stUnit"></span></summary><div class="secBody"><p class="fine">Pick which length of the solid counts as 1. The Numbers tab follows; the model keeps its size on screen.</p><label class="field"><span>Measure in</span><select id="unitSel">'
      + Object.entries(UNITS).map(([k, u]) => '<option value="' + k + '">' + esc(u.label) + '</option>').join('') + '</select></label></div></details>'
    + '<details class="sec" id="sec-about"><summary>What makes a solid Archimedean</summary><div class="secBody">' + D.about.map((t) => '<p>' + esc(t) + '</p>').join('')
      + '<p class="fine">' + D.sources.map((s) => 'Source for ' + esc(s.for) + ': <a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>.').join(' ') + '</p></div></details>';
  p.querySelectorAll('[data-solid]').forEach((b) => b.onclick = () => pick(b.dataset.solid));
  p.querySelectorAll('[data-cut]').forEach((b) => b.onclick = () => startCut(b.dataset.cut)); bindHold(p);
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
  const rows = [...sidesN.map((n) => [n, POLY[n][1][0].toUpperCase() + POLY[n][1].slice(1)]), ['edge', 'Edges and corners'], ['center', 'Center point']];
  for (const [k, name] of rows) {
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
const CHIRAL = 'It has no mirror symmetry, so its mirror image is a second form that cannot be turned into it.';
// the numbers of a slide at a Platonic end or between stops: measured, not looked up
function renderCutNumbers() {
  const r = route(), t = slideText(), f = t.f, P = $('#pane-numbers'), from = low(nameOf(S.from)), whole = f.oldEdge < 1e-9 || f.newEdge < 1e-9, c = countsNow(), { stage } = cutAt(r, S.u);
  const rows = whole ? [['Edge', Math.max(f.oldEdge, f.newEdge)], ['Radius through the corners', f.corner], ['Radius touching the edges', f.nearest === f.corner ? f.nearest : S.u === 0 ? f.oldOff : S.u === 1 ? f.oldOff : f.newOff]]
    : [['Edge left of the ' + low(nameOf(t.base)), f.oldEdge], ['New edge', f.newEdge], ['Radius through the corners', f.corner], ['Center to an old edge', f.oldOff], ['Center to a new edge', f.newOff], ['Center to an old face', f.oldFace], ['Center to a new face', f.cutFace]];
  rows.push(['Surface area', f.area], ['Volume', f.volume]);
  P.innerHTML = '<h2>' + esc(t.name) + '</h2><p>' + c.corners + ' corners, ' + c.edges + ' edges, ' + c.faces + ' faces.' + (whole ? '' : ' The ' + 2 * stage.sides[0] + '-sided faces have sides of two lengths here.') + '</p><h3>Lengths, area and volume <span class="fine">the ' + from + '’s edge = 1</span></h3><div class="scroll"><table><thead><tr><th>Measure</th><th class="num">Decimal</th></tr></thead><tbody>'
    + rows.map(([n, v]) => '<tr><td>' + esc(n) + '</td><td class="num">' + dec(v) + '</td></tr>').join('') + '</tbody></table></div><p class="fine">Measured from the drawing. Exact values show at the stops that are Archimedean solids, for an edge of their own.</p><p class="foot">By Giacomo Aureo</p>';
}
function renderNumbers() {
  if (!at()) return renderCutNumbers();
  const e = at(), u = UNITS[S.unit], L = u.of(e), edge = S.unit === 'edge', P = $('#pane-numbers');
  // [name, exact text for edge 1, the power of length]
  const rows = [['Edge', '1', 1], ['Radius through the corners', e.cornerRadius, 1], ['Radius touching the edges', e.edgeRadius, 1],
    ...e.faces.map((f) => ['Center to ' + article(POLY[f.n][0]), f.distance, 1]), ['Surface area', e.area, 2], ['Volume', e.volume, 3]];
  const tr = ([name, t, p]) => '<tr><td>' + esc(name) + '</td>' + (edge ? '<td class="ex">' + esc(t) + '</td>' : '') + '<td class="num">' + dec(num(t) / L ** p) + '</td></tr>';
  P.innerHTML = '<h2>' + esc(e.name) + '</h2><p>' + cfgHtml(e) + ' ' + esc(e.config) + ' · ' + e.corners + ' corners, ' + e.edges + ' edges, ' + faceCount(e) + ' faces (' + facesText(e).join(', ') + ').' + (e.chiral ? ' ' + CHIRAL : '') + '</p>'
    + '<h3>Lengths, area and volume <span class="fine">' + esc(u.line) + '</span></h3><div class="scroll"><table><thead><tr><th>Measure</th>' + (edge ? '<th>Exact</th>' : '') + '<th class="num">Decimal</th></tr></thead><tbody>' + rows.map(tr).join('') + '</tbody></table></div>'
    + '<p class="fine">' + (edge ? legend(rows.map((r) => r[1]).join(' ')) + 'The exact values are checked in SymPy; the decimals are recomputed from them.' : 'Decimals recomputed from the exact values, which are written for edge = 1. <button type="button" id="toEdge">Show them</button>') + '</p>'
    + '<h3>Angles between faces</h3><div class="scroll"><table><thead><tr><th>Where they meet</th><th class="num">Edges</th><th class="num">Angle</th></tr></thead><tbody>' + e.angles.map((a) => '<tr><td>' + a.between.map((n) => glyph(n) + ' ' + POLY[n][0]).join(' and ') + '</td><td class="num">' + a.count + '</td><td class="num">' + dec(Math.acos(num(a.cos)) * 180 / Math.PI, 2) + '°</td></tr>').join('') + '</tbody></table></div>'
    + '<h3>All 13</h3><div class="scroll"><table><thead><tr><th>Solid</th><th class="num">Corners</th><th class="num">Edges</th><th class="num">Faces</th></tr></thead><tbody>' + order().map((id) => { const x = entryOf(id); return '<tr' + (id === e.id ? ' aria-current="true"' : '') + '><td><button type="button" data-solid="' + id + '">' + esc(x.name) + '</button></td><td class="num">' + x.corners + '</td><td class="num">' + x.edges + '</td><td class="num">' + faceCount(x) + '</td></tr>'; }).join('') + '</tbody></table></div>'
    + '<p class="foot">By Giacomo Aureo</p>';
  P.querySelectorAll('[data-solid]').forEach((b) => b.onclick = () => { const top = $('#sheet').scrollTop; pick(b.dataset.solid); $('#sheet').scrollTop = top; const n = P.querySelector('[data-solid="' + b.dataset.solid + '"]'); if (n) n.focus({ preventScroll: true }); });
  if (!edge) $('#toEdge').onclick = () => { S.unit = 'edge'; sync(); setHash(); $('#tab-numbers').focus(); };
}
// the letters used in the exact column, explained only when they appear
const legend = (t) => (t.includes('Φ') ? 'Φ = (1 + √5)/2 ≈ 1.618. ' : '') + ['t', 'ξ'].filter((k) => new RegExp('(^|[^a-z])' + k + '($|[^a-z])').test(t)).map((k) => k + ' ≈ ' + (+D.constants[k].value).toFixed(4) + ', ' + D.constants[k].name + ', solves ' + D.constants[k].cubic + '. ').join('');

// ---------- state ----------
function sync() {   // every control and text that follows the state
  const e = at(), u = UNITS[S.unit], name = e ? e.name : slideText().name;
  $('#solidLine').textContent = name; $('#unitLine').textContent = S.sliding ? '' : ' · ' + u.line; document.body.classList.toggle('sliding', S.sliding); $('#solidSel').value = S.id || ''; $('#style').value = $('#style2').value = S.look;
  $('#stSolid').textContent = e ? e.name : ''; $('#stLook').textContent = S.look; $('#stUnit').textContent = u.line; $('#unitSel').value = S.unit; $('#center').checked = S.center;
  $$('#exploreBody [data-solid]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.solid === S.id)));
  $$('[data-cut]').forEach((b) => b.setAttribute('aria-pressed', String(S.sliding && b.dataset.cut === S.from))); $('#stCut').textContent = S.sliding ? low(nameOf(S.from)) : 'off';
  $$('[data-hold]').forEach((el) => { el.value = S.hold; }); $('#holdText').textContent = D.holds.find((h) => h.id === S.hold).text;
  $('#ghost').checked = S.ghost; $('#corners').checked = S.corners; $('#ghost').disabled = $('#corners').disabled = S.hold !== 'start'; $$('#sec-cut .tog').forEach((l) => l.classList.toggle('off', S.hold !== 'start'));
  const note = S.hold !== 'start' ? 'The outline and the corners show while the starting solid holds still.' : S.sliding && S.corners && S.u > 0.5 ? 'Past the middle the cuts overlap, so the corners no longer come apart as pieces.' : ''; $('#cutNote').hidden = !note; $('#cutNote').textContent = note;
  syncCard();
  $('#view').setAttribute('aria-label', '3D model: ' + low(name) + '; drag to turn, scroll or pinch to zoom; with the keyboard, arrow keys turn it, plus and minus zoom, 0 fits it');
  colorState(); if (!$('#pane-numbers').hidden) renderNumbers();
}
// the slide a solid sits on: the first cut that leads to it, or the one in use if that passes it too
function settle(id) {
  S.id = S.last = id; S.sliding = false; const on = (from) => from && routeOf(from).stops.find((x) => x.id === id), from = on(S.from) ? S.from : (entryOf(id).from.find(([, how]) => how === 'cut') || [null])[0];
  S.from = from; S.u = from ? on(from).u : 0;
}
function pick(id) {
  if (!entryOf(id) || (id === S.id && !S.sliding)) return; halt(); const was = showing(), slid = S.sliding; settle(id); S.faceTurn = -1;
  build(); if (slid) { resized(was); V.fitTo(fitR()); } else { G.scale.setScalar(1); ease = null; } sync(); setHash();
  if (['face', 'corner', 'edge'].some((v) => $('#views [data-v=' + v + ']').getAttribute('aria-pressed') === 'true')) view($('#views [aria-pressed=true]').dataset.v);
}
function setLook(v) { ease = null; G.scale.setScalar(1); S.look = LOOKS.includes(v) ? v : DEFAULTS.look; build(); sync(); setHash(); }
// Reset: the solid and settings the page opens with. Colors and the spin direction have their own controls and stay.
function resetAll() {
  halt(); ease = null; G.scale.setScalar(1); Object.assign(S, DEFAULTS, { from: null, faceTurn: -1 }); settle(D.start);
  build(); sync(); setHash(''); $('#spinSpeed').value = '1.2'; V.setSpinSpeed(1.2); V.setSpin(!V.reduced); view('free');
  toast('Back to the ' + at().name.toLowerCase() + '.');
}

// ---------- hash: #<solid>&unit=corner&look=solid&center=0, or #cut-<platonic>&at=0.35&hold=mid&ghost=0&corners=1 for a slide; a setting at its default is left out. #explore and #numbers open a tab. ----------
const TABS = ['explore', 'numbers'];
let hashBusy = false;
function setHash(h) {
  if (h === undefined) { const q = [S.unit !== DEFAULTS.unit && 'unit=' + S.unit, S.look !== DEFAULTS.look && 'look=' + S.look, !S.center && 'center=0', S.hold !== DEFAULTS.hold && 'hold=' + S.hold, !S.ghost && 'ghost=0', S.corners && 'corners=1'].filter(Boolean); if (S.sliding) q.unshift('at=' + +S.u.toFixed(4)); h = S.sliding ? ['cut-' + S.from, ...q].join('&') : S.id === D.start && !q.length ? '' : [S.id, ...q].join('&'); }
  hashBusy = true; try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (e) {} setTimeout(() => hashBusy = false, 0);
}
function fromHash() {
  let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch (e) { /* a stray % in the link: read it as typed */ }
  const [route, ...rest] = h.split('&'), q = Object.fromEntries(rest.map((x) => x.split('=')));
  halt(); ease = null; G.scale.setScalar(1); S.from = null; S.faceTurn = -1; const from = (/^cut-(\w+)$/.exec(route) || [])[1];
  settle(entryOf(route) ? route : D.start); S.hold = D.holds.some((x) => x.id === q.hold) ? q.hold : DEFAULTS.hold; S.ghost = q.ghost !== '0'; S.corners = q.corners === '1';
  if (from && platonic(from)) { S.from = from; S.sliding = true; const u = Math.max(0, Math.min(1, +q.at || 0)), st = routeOf(from).stops.find((x) => Math.abs(x.u - u) < 6e-4); S.u = st ? st.u : u; S.id = st && entryOf(st.id) ? st.id : null; }
  S.unit = Object.hasOwn(UNITS, q.unit || '') ? q.unit : DEFAULTS.unit; S.look = LOOKS.includes(q.look) ? q.look : DEFAULTS.look; S.center = q.center !== '0';
  build(); sync();
  if (TABS.includes(route)) { setSheet(true); setTab(route); }
}

let setSheet, setTab;
async function main() {
  try { const r = await fetch(new URL('../data/archimedean-solids.json?v=1', import.meta.url)); if (!r.ok) throw new Error(r.status); D = await r.json(); NAMES = constantsOf(D); }
  catch (e) { console.error('Archimedean data not loaded:', e); $('#dataNote').hidden = false; $('#dataRetry').onclick = () => location.reload(); loaded('__asReady'); return; }
  settle(D.start); renderExplore(); renderTour();
  $('#solidSel').innerHTML = '<option value="" hidden>On a slide</option>' + D.families.map((f) => '<optgroup label="' + esc(f.name) + '">' + f.solids.map((id) => '<option value="' + id + '">' + esc(entryOf(id).name) + '</option>').join('') + '</optgroup>').join('');
  $('#solidSel').onchange = (e) => pick(e.target.value); $('#style').onchange = (e) => setLook(e.target.value);
  ({ setSheet, setTab } = bindShell(V, { tabs: TABS, fitR, onTab: (t) => { if (t === 'numbers') renderNumbers(); } }));
  $('#sec-keys li:nth-child(2)').innerHTML = 'Elsewhere, <b>←</b> and <b>→</b> step through the solids, or the stops of a cut.';
  $$('#views button').forEach((b) => b.onclick = () => view(b.dataset.v)); $$('.resetTo').forEach((b) => b.onclick = resetAll);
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
window.__as = { S, V, camera, CUST, colorOf, pick, view, setLook, resetAll, modelOf, startCut, slideTo, play, route: () => route(), shown: () => showing(), get point() { return S.from ? trianglePoint(S.u) : null; }, get cut() { return cut; }, get D() { return D; }, get model() { return model; }, get faceMeshes() { return faceMeshes; } };
