// archimedean-solids.js · the Archimedean Solids page of the Forms site, on the shared viewer (js/viewer3d.js).
// One of the 13 solids at a time, built by js/archimedean-math.js from the exact text in data/archimedean-solids.json:
// the picker, three looks, a color for each kind of face, the center point, the unit switch, views onto a face, a corner or an edge, and the numbers.
import { createViewer, bindShell, toast, loaded, THREE } from './viewer3d.js?v=7';
import { colorField, normHex } from './color-picker.js?v=1';
import { exact, constantsOf, solidFor } from './archimedean-math.js?v=1';
import { add, mul, len, unit, dot } from './polyhedra.js';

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
const DEFAULTS = { look: 'glass', unit: 'edge', center: true };
const S = { id: null, ...DEFAULTS, faceTurn: -1 };
let D = null, NAMES = {};
const num = (t) => exact(t, NAMES);
const entryOf = (id) => D.solids.find((e) => e.id === id);
const at = () => entryOf(S.id);

// ---------- viewer ----------
const V = createViewer({ fov: 38, camPos: [2.6, 1.9, 5.2], spinSpeed: 1.2 });
const { camera, invalidate, strutMatrices, ballMatrices, CYL, BALL } = V;
const G = new THREE.Group(); V.world.add(G);
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const SIZE = 2.2;   // every solid is drawn with its corners on a sphere of this radius, so all 13 fill the screen alike
const fitR = () => SIZE * 1.04;

// ---------- colors: one for each kind of face, the edges and the center point ----------
const BASE = { 3: '#d9a93a', 4: '#2f78c4', 5: '#c8452f', 6: '#1f9e89', 8: '#7a4fc9', 10: '#b8437c', center: '#e0553f' };
const baseColor = (k) => (k === 'edge' ? (isDark() ? '#e6d6b4' : '#4a3621') : BASE[k]);
const CUST = {};   // only what the visitor changed, kept in this browser; not part of a link or of Reset
try { for (const [k, v] of Object.entries(JSON.parse(store.get('forms.archimedean.colors') || '{}'))) if ((k in BASE || k === 'edge') && normHex(v)) CUST[k] = normHex(v); } catch (e) {}
const colorOf = (k) => CUST[k] || baseColor(k);
const saveColors = () => store.set('forms.archimedean.colors', Object.keys(CUST).length ? JSON.stringify(CUST) : null);
function paint() {   // colors alone, so a pick shows while it is dragged
  for (const n of sidesN) document.documentElement.style.setProperty('--f' + n, colorOf(n));
  for (const m of faceMeshes) for (const o of [m, ...m.children]) o.material.color.set(colorOf(m.userData.n));
  if (edgeMat) edgeMat.color.set(colorOf('edge'));
  centerMat.color.set(colorOf('center')); invalidate();
}
// a small regular polygon in its face color, one side level at the bottom
const polyPts = (n) => Array.from({ length: n }, (_, i) => { const a = Math.PI / 2 + Math.PI / n + i / n * 2 * Math.PI; return (10 + 8.6 * Math.cos(a)).toFixed(2) + ',' + (10 + 8.6 * Math.sin(a)).toFixed(2); }).join(' ');
const glyph = (n) => '<svg class="poly" viewBox="0 0 20 20" aria-hidden="true"><polygon points="' + polyPts(n) + '" style="fill:var(--f' + n + ')"/></svg>';
const cfgHtml = (e) => '<span class="cfg" aria-hidden="true">' + e.config.split('.').map(glyph).join('') + '</span>';

// ---------- the model ----------
const built = new Map();   // each solid is built once
const modelOf = (id) => { if (!built.has(id)) built.set(id, solidFor(entryOf(id), NAMES)); return built.get(id); };
let faceMeshes = [], edgeMat = null, model = null;
const centerMat = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true });   // drawn last, so it shows through solid faces too
const centerMark = new THREE.Mesh(BALL, centerMat); centerMark.scale.setScalar(0.055); centerMark.renderOrder = 10; V.world.add(centerMark);
function build() {
  G.traverse((o) => { if (o.isMesh) { if (o.geometry !== CYL && o.geometry !== BALL) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); o.material.dispose(); } }); G.clear();
  model = modelOf(S.id);
  const k = SIZE / len(model.V[0]), P = model.V.map((p) => mul(p, k)), look = S.look;
  faceMeshes = look === 'struts' ? [] : at().faces.map(({ n }) => {
    const pos = [], nor = [];
    for (const f of model.F) if (f.idx.length === n) f.idx.forEach((a, i) => { if (i > 0 && i < n - 1) for (const j of [0, i, i + 1]) { pos.push(...P[f.idx[j]]); nor.push(...f.n); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const glass = look === 'glass', mat = (side, opacity) => new THREE.MeshStandardMaterial({ roughness: glass ? 0.45 : 0.7, metalness: 0.05, envMapIntensity: 0.45, side, transparent: opacity < 1, opacity, depthWrite: opacity === 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const m = new THREE.Mesh(g, mat(THREE.FrontSide, glass ? 0.72 : 1)); m.renderOrder = 2;
    if (glass) { const far = new THREE.Mesh(g, mat(THREE.BackSide, 0.4)); far.renderOrder = 1; m.add(far); }   // the far side is fainter, so a near face keeps its own color
    m.userData.n = n; G.add(m); return m;
  });
  const r = Math.min(0.055, 0.075 * k) * (look === 'struts' ? 1 : look === 'glass' ? 0.5 : 0.36);   // k is also the drawn edge length
  edgeMat = new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.4 });
  const struts = new THREE.InstancedMesh(CYL, edgeMat, model.E.length), joints = new THREE.InstancedMesh(BALL, edgeMat, P.length);
  strutMatrices(struts, model.E.map(([a, b]) => [P[a], P[b]]), r); ballMatrices(joints, P, r * 1.45);
  G.add(struts, joints);
  centerMark.visible = S.center; paint();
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
    const kinds = at().faces.map((f) => f.n).sort((a, b) => b - a); S.faceTurn = (S.faceTurn + 1) % kinds.length;
    const n = kinds[S.faceTurn]; dirs = model.F.filter((f) => f.idx.length === n).map((f) => f.n); toast('Looking straight at ' + article(POLY[n][0]) + '.');
  } else dirs = v === 'corner' ? model.V : model.E.map(([a, b]) => add(model.V[a], model.V[b]));
  V.fitTo(fitR(), false, nearest(dirs));
}

// ---------- text ----------
const article = (name) => (/^[aeiou]/i.test(name) ? 'an ' : 'a ') + name;
const facesText = (e) => e.faces.map((f) => f.count + ' ' + POLY[f.n][1]);
const madeOf = (e) => e.from.map(([p, how]) => { const c = D.cuts.find((x) => x.from === p && x.to === e.id); return D.moves[how].replace('{a}', article(p)).replace('{t}', c ? c.t : ''); });
const faceCount = (e) => e.faces.reduce((a, f) => a + f.count, 0);
const order = () => D.families.flatMap((f) => f.solids);
function renderTour() {
  const e = at(), all = order(), i = all.indexOf(e.id), fam = D.families.find((f) => f.id === e.family), n = all.length;
  const focus = document.activeElement && document.activeElement.closest('#tour') ? document.activeElement.id : null;
  $('#tour').innerHTML = '<div class="tk"><span>' + esc(fam.name) + '</span><span class="cnt">' + (i + 1) + ' of ' + n + '</span></div><h2>' + esc(e.name) + '</h2>'
    + '<p class="val">' + cfgHtml(e) + ' ' + esc(e.config) + ' <small>round every corner</small></p>'
    + '<ul class="faces">' + e.faces.map((f) => '<li>' + glyph(f.n) + f.count + ' ' + POLY[f.n][1] + '</li>').join('') + '</ul>'
    + '<p>' + e.corners + ' corners, ' + e.edges + ' edges, ' + faceCount(e) + ' faces.</p>'
    + '<ul class="made">' + madeOf(e).map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>'
    + '<div class="nav"><button type="button" id="back">‹ Back</button><button type="button" id="next">Next ›</button></div>';
  $('#back').onclick = () => step(-1); $('#next').onclick = () => step(1);
  if (focus) { const b = document.getElementById(focus); if (b) b.focus({ preventScroll: true }); }
}
function step(d) { const all = order(); pick(all[(all.indexOf(S.id) + d + all.length) % all.length]); }

// ---------- Explore ----------
function renderExplore() {
  const p = $('#exploreBody');
  p.innerHTML = '<details class="sec" open id="sec-solids"><summary>Solids <span id="stSolid"></span></summary><div class="secBody solids">'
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
  $$('#colors .crow').forEach((r) => { r.querySelector('.creset').classList.toggle('none', !(r.dataset.k in CUST)); const f = at().faces.find((x) => String(x.n) === r.dataset.k); r.querySelector('small').textContent = f ? f.count + ' here' : ''; });
}

// ---------- Numbers ----------
const CHIRAL = 'It has no mirror symmetry, so its mirror image is a second form that cannot be turned into it.';
function renderNumbers() {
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
  const e = at(), u = UNITS[S.unit];
  $('#solidLine').textContent = e.name; $('#unitLine').textContent = u.line; $('#solidSel').value = S.id; $('#style').value = $('#style2').value = S.look;
  $('#stSolid').textContent = e.name; $('#stLook').textContent = S.look; $('#stUnit').textContent = u.line; $('#unitSel').value = S.unit; $('#center').checked = S.center;
  $$('#exploreBody [data-solid]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.solid === S.id)));
  $('#view').setAttribute('aria-label', '3D model of the ' + e.name.toLowerCase() + '; drag to turn, scroll or pinch to zoom; with the keyboard, arrow keys turn it, plus and minus zoom, 0 fits it');
  colorState(); if (!$('#pane-numbers').hidden) renderNumbers();
}
function pick(id) {
  if (id === S.id) return; S.id = id; S.faceTurn = -1;
  build(); renderTour(); sync(); setHash();
  if (['face', 'corner', 'edge'].some((v) => $('#views [data-v=' + v + ']').getAttribute('aria-pressed') === 'true')) view($('#views [aria-pressed=true]').dataset.v);
}
function setLook(v) { S.look = LOOKS.includes(v) ? v : DEFAULTS.look; build(); sync(); setHash(); }
// Reset: the solid and settings the page opens with. Colors and the spin direction have their own controls and stay.
function resetAll() {
  Object.assign(S, DEFAULTS, { id: D.start, faceTurn: -1 });
  build(); renderTour(); sync(); setHash(''); $('#spinSpeed').value = '1.2'; V.setSpinSpeed(1.2); V.setSpin(!V.reduced); view('free');
  toast('Back to the ' + at().name.toLowerCase() + '.');
}

// ---------- hash: #<solid>&unit=corner&look=solid&center=0; a setting at its default is left out. #explore and #numbers open a tab. ----------
const TABS = ['explore', 'numbers'];
let hashBusy = false;
function setHash(h) {
  if (h === undefined) { const q = [S.unit !== DEFAULTS.unit && 'unit=' + S.unit, S.look !== DEFAULTS.look && 'look=' + S.look, !S.center && 'center=0'].filter(Boolean); h = S.id === D.start && !q.length ? '' : [S.id, ...q].join('&'); }
  hashBusy = true; try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (e) {} setTimeout(() => hashBusy = false, 0);
}
function fromHash() {
  let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch (e) { /* a stray % in the link: read it as typed */ }
  const [route, ...rest] = h.split('&'), q = Object.fromEntries(rest.map((x) => x.split('=')));
  S.id = entryOf(route) ? route : D.start; S.faceTurn = -1;
  S.unit = Object.hasOwn(UNITS, q.unit || '') ? q.unit : DEFAULTS.unit; S.look = LOOKS.includes(q.look) ? q.look : DEFAULTS.look; S.center = q.center !== '0';
  build(); renderTour(); sync();
  if (TABS.includes(route)) { setSheet(true); setTab(route); }
}

let setSheet, setTab;
async function main() {
  try { const r = await fetch(new URL('../data/archimedean-solids.json?v=1', import.meta.url)); if (!r.ok) throw new Error(r.status); D = await r.json(); NAMES = constantsOf(D); }
  catch (e) { console.error('Archimedean data not loaded:', e); $('#dataNote').hidden = false; $('#dataRetry').onclick = () => location.reload(); loaded('__asReady'); return; }
  S.id = D.start; renderExplore();
  $('#solidSel').innerHTML = D.families.map((f) => '<optgroup label="' + esc(f.name) + '">' + f.solids.map((id) => '<option value="' + id + '">' + esc(entryOf(id).name) + '</option>').join('') + '</optgroup>').join('');
  $('#solidSel').onchange = (e) => pick(e.target.value); $('#style').onchange = (e) => setLook(e.target.value);
  ({ setSheet, setTab } = bindShell(V, { tabs: TABS, fitR, onTab: (t) => { if (t === 'numbers') renderNumbers(); } }));
  $('#sec-keys li:nth-child(2)').innerHTML = 'Elsewhere, <b>←</b> and <b>→</b> step through the solids.';
  $$('#views button').forEach((b) => b.onclick = () => view(b.dataset.v)); $$('.resetTo').forEach((b) => b.onclick = resetAll);
  addEventListener('keydown', (e) => {   // the arrow keys step through the solids; the tabs, fields and the focused model use them themselves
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
window.__as = { S, V, camera, CUST, colorOf, pick, view, setLook, resetAll, modelOf, get D() { return D; }, get model() { return model; }, get faceMeshes() { return faceMeshes; } };
