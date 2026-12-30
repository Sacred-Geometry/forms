// platonic-solids.js · the Platonic Solids page: the golden nest, the other nests, the sphere checker, numbers and nets.
// The viewer and shell come from viewer3d.js, the pure geometry and exact text from polyhedra.js, the numbers from data/platonic-solids.json.
import { createViewer, bindShell, toast, loaded, CSS2DObject, THREE } from './viewer3d.js?v=7';
import { colorField, normHex } from './color-picker.js?v=1';
import { PHI, phi, S2, S3, S5, DEG, KAPPA, SUP, pw, fx, add, sub, mul, dot, cross, len, dist, unit, uniq, cyc, sgn, rot, mono, monoV, sym, ident, exactNum,
  SOLID_NAME, SOLID_S0, EX, P3, BASE, solidOf, scaled, spikes, S0, SPHERE_FACTORS, contactSets } from './polyhedra.js?v=1';
{
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
$('#loadBar i').style.width = '45%'; $('#loadMsg').textContent = 'Building the nest…';

// ---------- exact data: data/platonic-solids.json (tools/check-solids.py checks every claim in it) ----------
let DATA = null;
let dataWhy = 'the request did not get through';   // what went wrong, for #dataNote
try { const r = await fetch('../data/platonic-solids.json?v=10'); dataWhy = 'the server answered ' + r.status; if (!r.ok) throw new Error('HTTP ' + r.status); dataWhy = 'the file is damaged'; DATA = await r.json(); } catch (e) { DATA = null; }
const dv = (path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), DATA);
// Fallbacks, used only when the data file does not load. Each is a copy of the field named by its key in data/platonic-solids.json
// (checked there by tools/check-solids.py): the lists the fill nests need, the cycle factors, the corner and edge counts, Kepler's order and the planets.
const FB = {
  'cubeStacks.n': [1, 2, 3, 4, 5, 6, 7], 'starTetrahedra.f': [2, 4, 6, 8, 10, 12, 14], cycle: { length: 'Φ³', area: 'Φ⁶', volume: 'Φ⁹', note: 'Φ³ = 2 + √5' },
  'counts.corners.dodecahedron': 20, 'counts.edges.dodecahedron': 30, 'counts.corners.icosahedron': 12, 'counts.edges.icosahedron': 30,
  'kepler.order': ['cube', 'tetrahedron', 'dodecahedron', 'icosahedron', 'octahedron'],
  'kepler.planets': [['Saturn', 9.537], ['Jupiter', 5.203], ['Mars', 1.524], ['Earth', 1.0], ['Venus', 0.723], ['Mercury', 0.387]],
  sphereFactors: SPHERE_FACTORS,
};
const dvf = (path) => dv(path) ?? FB[path];
// Exact text from the data → a number: Φ, φ, κ = √(Φ√5), √n, √( ), powers ² ³ ⁴ ⁵, × · /, + −, brackets and products written side by side (2Φ, Φ√2/2)
function exv(t) {
  const s = String(t).replace(/−/g, '-').replace(/\s/g, ''), POW = { '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6 }; let i = 0;
  const fail = () => { throw new Error('exact text: ' + t); };
  const expr = () => { let v = term(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], w = term(); v = o === '+' ? v + w : v - w; } return v; };
  const term = () => { let v = factor(); for (;;) { const c = s[i]; if (c === '*' || c === '×' || c === '·') { i++; v *= factor(); } else if (c === '/') { i++; v /= factor(); } else if (c && /[0-9Φφκ√(]/.test(c)) v *= factor(); else return v; } };
  const factor = () => { if (s[i] === '-') { i++; return -factor(); } let v = atom(); while (POW[s[i]]) v = Math.pow(v, POW[s[i++]]); return v; };
  const atom = () => {
    const c = s[i];
    if (c === '(') { i++; const v = expr(); if (s[i++] !== ')') fail(); return v; }
    if (c === 'Φ') { i++; return PHI; } if (c === 'φ') { i++; return phi; } if (c === 'κ') { i++; return KAPPA; }
    if (c === '√') { i++; if (s[i] === '(') { i++; const v = expr(); if (s[i++] !== ')') fail(); return Math.sqrt(v); } const m = /^\d+/.exec(s.slice(i)) || fail(); i += m[0].length; return Math.sqrt(+m[0]); }
    const m = /^\d+(\.\d+)?/.exec(s.slice(i)) || fail(); i += m[0].length; return +m[0];
  };
  const v = expr(); if (i !== s.length) fail(); return v;
}
const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
const faceWord = (name) => { const n = dvf('counts.edges.' + name) - dvf('counts.corners.' + name) + 2; return WORDS[n] || String(n); };   // faces by Euler, F = E − V + 2
const solidCounts = (k) => {   // corners, edges, faces of one solid: from the data (faces by Euler: F = E − V + 2), else counted on the drawn solid
  const n = SOLID_NAME[k], V = dv('counts.corners.' + n), E = dv('counts.edges.' + n);
  if (V != null && E != null) return { V, E, F: E - V + 2 };
  const s = S0[SOLID_S0[k]]; return { V: s.V.length, E: s.E.length, F: s.F.length };
};

// ---------- the unit: every length is an exact monomial of the dodecahedron's edge (polyhedra.js); the switch picks which length is 1 ----------
const UNITS = {
  icosa: { u: EX.icosa, label: 'Icosahedron edge = 1', line: 'icosahedron edge = 1', short: 'Icosahedron edge', what: 'the edge of the icosahedron at step 1' },
  octa: { u: EX.octa, label: 'Octahedron edge = 1 (and the small tetrahedra)', line: 'octahedron edge = 1', short: 'Octahedron edge', what: 'the edge of the octahedron at step 2, which is also the edge of the eight small tetrahedra on its faces' },
  tetra: { u: EX.tetra, label: 'Tetrahedron edge = 1', line: 'tetrahedron edge = 1', short: 'Tetrahedron edge', what: 'the edge of the whole tetrahedron at step 3 (each tetrahedron of the star)' },
  cube: { u: EX.cube, label: 'Cube edge = 1', line: 'cube edge = 1', short: 'Cube edge', what: 'the edge of the cube at step 4' },
  dode: { u: EX.dode, label: 'Dodecahedron edge = 1', line: 'dodecahedron edge = 1', short: 'Dodecahedron edge', what: 'the edge of the dodecahedron at step 5' },
  sphere: { u: [1, -2, 1], label: 'Corner sphere radius = 1', line: 'corner sphere radius = 1', short: 'Corner sphere radius', what: 'the radius of the sphere through the corners of the step 5 dodecahedron (the cube and tetrahedron corners lie on it too)' },
};
const uExp = () => UNITS[S.meas].u, uV = () => monoV(uExp());
const eT = (e) => sym(mono.sub(e, uExp()));                                   // exact text in the chosen unit
const eV = (e) => monoV(e) / uV(), inU = (x) => x / uV();                     // number in the chosen unit

// Each solid's spheres for edge a: the formula texts and the exact factors (monomials of a) from the data; the value is computed from the factor.
const SPH = Object.fromEntries(Object.entries(SOLID_NAME).map(([k, name]) => {
  const fac = (dvf('sphereFactors') || SPHERE_FACTORS)[name] || SPHERE_FACTORS[name];
  return [k, { name, fac, f: fac.map(monoV), t: dv('spheres.' + name) || [] }];
}));

// ---------- colors: Plato's elements, fire · earth · air · water · aether ----------
const COL = { icosa: '#2f78c4', octa: '#d99a2b', tetra: '#cf4b31', cube: '#8c6239', dodeca: '#7a58c8', ssd: '#c9a24a', gsd: '#b07a2a', ico2: '#4f97d8', dod2: '#9a7ee0', star: '#f6b08f', rect: '#d4a64a' };

// ---------- contrast (I30): lines reach 3 : 1 against the page background, light and dark ----------
// The layer colors are the nominal ones (swatches, data); what is drawn goes through tone(): in light mode a color is darkened
// (in dark mode lightened) only as far as needed for MIN_FULL : 1 against the worse end of the page's gradient. A dimmed layer is the
// same hue pulled toward gray down to MIN_DIM : 1 (it stays opaque and gets thinner), so dimmed still reads as dimmed.
const BG_ENDS = { light: ['#fffdf8', '#e7dfcd'], dark: ['#20223a', '#08090f'] };   // the --bg gradient's ends in css/viewer3d.css
const MIN_FULL = 4, MIN_DIM = 3.6;   // above 3 : 1 because the lit struts are shaded and highlighted
const rgbOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hexOf = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lumOf = (c) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratioOf = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const darkMode = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const minRatio = (c) => Math.min(...BG_ENDS[darkMode() ? 'dark' : 'light'].map((b) => ratioOf(c, rgbOf(b))));
const toneCache = new Map();
function tone(hex, min = MIN_FULL, gray = 0) {
  const key = hex + '|' + min + '|' + gray + '|' + darkMode(); if (toneCache.has(key)) return toneCache.get(key);
  let c = rgbOf(hex); const L = Math.round(255 * lumOf(c) ** (1 / 2.2));
  if (gray) c = c.map((v) => v + (L - v) * gray);
  const end = darkMode() ? [255, 255, 255] : [0, 0, 0];
  if (minRatio(c) < min) { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (minRatio(c.map((v, k) => v + (end[k] - v) * m)) < min) lo = m; else hi = m; } c = c.map((v, k) => v + (end[k] - v) * hi); }
  const out = hexOf(c); toneCache.set(key, out); return out;
}
const SPHC = ['#c99a3c', '#8f9aa6', '#3456c9'];

// ---------- your own colors: layers (Layers, Customize colors) and highlights (Look), kept in this browser ----------
// CUST.layers['<nest>/<layer key>'] and CUST.hi[<key of HI>] hold only what was changed. COL, HI and the data keep the defaults.
// A picked color goes through the same tone() as a default one, and three more rules apply as soon as a pick is involved (the defaults are drawn as before):
// a dimmed layer is capped at MAX_DIM : 1, so a dark pick (light mode) or a pale one (dark mode) still steps back; a highlight is shaded (lightened in
// dark mode) until it stands SEP apart from every dimmed layer; and the paper nets darken a pale pick so the fold lines print.
const HI = {   // the highlight colors: a golden cut's long part by its ratio, its short part (the 1 of Φ : 1), the cut point, construction lines; the golden ruler's steps (defaults in data nineSquare.ruler.colors)
  phi: { c: '#e6b84a', sym: 'Φ', name: 'long part' }, phi2: { c: '#e6b84a', sym: 'Φ²', name: 'long part', from: 'phi' }, phi3: { c: '#e6b84a', sym: 'Φ³', name: 'long part', from: 'phi' },
  one: { c: '#c43c2a', sym: '1', name: 'short part, dashed' }, ring: { c: '#fff1b8', sym: '○', name: 'ring on the cut point' }, extra: { c: '#8a3fc9', sym: '—', name: 'construction lines' },
  rOne: { ruler: 'one', sym: '1', name: 'step' }, rPhi: { ruler: 'phi', sym: 'φ', name: 'step' }, rPhi2: { ruler: 'phi2', sym: 'φ²', name: 'step' },
};
const CKEY = 'forms.platonic.colors', CUST = { layers: {}, hi: {} };
try { const o = JSON.parse(localStorage.getItem(CKEY) || '{}'); for (const g of ['layers', 'hi']) for (const [k, v] of Object.entries(o[g] || {})) { const h = normHex(v); if (h && (g === 'layers' || HI[k])) CUST[g][k] = h; } } catch (e) {}
const saveColors = () => { try { localStorage.setItem(CKEY, JSON.stringify(CUST)); } catch (e) {} };
const anyCust = () => Object.keys(CUST.layers).length + Object.keys(CUST.hi).length > 0;
const ownColor = (key, nest = S.preset) => CUST.layers[nest + '/' + key] || null;
const hiOwn = (k) => CUST.hi[k] || (HI[k].from && CUST.hi[HI[k].from]) || null;   // Φ² and Φ³ follow Φ until they get a color of their own
const hiBase = (k) => hiOwn(k) || HI[k].c || (dv('nineSquare.ruler.colors.' + HI[k].ruler) || ['#2f6db3', '#86b6ec'])[darkMode() ? 1 : 0];
const ratioKey = (r) => ({ 'Φ²': 'phi2', 'Φ³': 'phi3' }[r] || 'phi');
const cw = (key, word, other = '') => (ownColor(key) ? other : word);   // a color word in the text, only while the layer still has that color
const MAX_DIM = 4.2, SEP = 0.09;
const mixC = (c, end, t) => c.map((v, k) => v + (end[k] - v) * t);
function dimTone(hex, gray) {   // a picked color, dimmed: grayer, and no stronger than MAX_DIM : 1
  let c = rgbOf(tone(hex, MIN_DIM, gray)); const end = darkMode() ? [0, 0, 0] : [255, 255, 255];
  if (minRatio(c) > MAX_DIM) { let lo = 0, hi = 1; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (minRatio(mixC(c, end, m)) > MAX_DIM) lo = m; else hi = m; } c = mixC(c, end, lo); }
  return hexOf(c);
}
function okOf(hex) {   // OKLab, for how far apart two colors look
  const [r, g, b] = rgbOf(hex).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const apart = (a, b) => dist(okOf(a), okOf(b));
function liftTone(hex, min = MIN_FULL) {   // a highlight over dimmed layers: more contrast, step by step, until it stands apart from all of them
  if (!anyCust()) return tone(hex, min);
  const dims = [...new Set([...LAYERS.values()].filter((L) => L.g.visible && !L.overlay && L.state === 'dim' && L.drawn).map((L) => L.drawn))];
  let best = tone(hex, min), far = -1;
  for (let m = min; m <= 10; m += 0.5) { const c = tone(hex, m), d = dims.length ? Math.min(...dims.map((x) => apart(c, x))) : 1; if (d >= SEP) return c; if (d > far + 0.002) { far = d; best = c; } }
  return best;
}
const hiTone = (k, min) => liftTone(hiBase(k), min);
const paperInk = (hex) => { let c = rgbOf(hex); const W = [255, 255, 255]; for (let t = 0; t < 1 && ratioOf(c, W) < 3; t += 0.04) c = mixC(rgbOf(hex), [0, 0, 0], t); return hexOf(c); };

// ---------- viewer (js/viewer3d.js) ----------
const V = createViewer({ fov: 38, camPos: [2.2, 1.6, 3.4], spinSpeed: 1.4 });
const { renderer, scene, camera, controls, labelR, world, reduced, CYL, BALL, strutMatrices, ballMatrices, invalidate, applyOffset, distFor, setSpin } = V;
// Pinned labels stand above the model on a leader line, so they never cover the part being looked at; the fit leaves them a band of room.
const pinsShown = () => [...LAYERS.values()].some((L) => L.g.visible && L.tagObjs && L.tagObjs.some((o) => o.userData.pin));
const PIN_ROOM = 1.18;
const fitTo = (R, instant, dir) => V.fitTo(R * (pinsShown() ? PIN_ROOM : 1), instant, dir);

// A layer: struts, joints and faces of one shell, built once and restyled in place
const LAYERS = new Map();
function clearLayers() {
  for (const L of LAYERS.values()) { L.g.traverse((o) => { if (o.element && o.element.remove) o.element.remove(); }); L.g.parent && L.g.parent.remove(L.g); }
  LAYERS.clear(); labelObjs.forEach((o) => o.parent && o.parent.remove(o)); labelObjs = [];
}
function makeLayer(spec) {
  const g = new THREE.Group(), color = new THREE.Color(spec.color);
  const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.45, roughness: 0.3, envMapIntensity: 1.1 });
  const fmat = new THREE.MeshStandardMaterial({ color: spec.faceColors ? new THREE.Color(0xffffff) : color, vertexColors: !!spec.faceColors, metalness: 0.05, roughness: 0.55, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, flatShading: true });
  const struts = new THREE.InstancedMesh(CYL, mat, Math.max(1, spec.segs.length)), joints = new THREE.InstancedMesh(BALL, mat, Math.max(1, spec.jointsPts.length));
  struts.count = spec.segs.length; joints.count = spec.jointsPts.length;
  const pos = []; for (const [a, b, c] of spec.tris) pos.push(...a, ...b, ...c);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.computeVertexNormals();
  if (spec.faceColors) fg.setAttribute('color', new THREE.Float32BufferAttribute(spec.faceColors.flatMap((c) => [c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b]), 3));
  const faces = new THREE.Mesh(fg, fmat); faces.renderOrder = 2;
  g.add(faces, struts, joints); world.add(g);
  const tagObjs = (spec.tags || []).map((t) => { const d = document.createElement('div'); d.className = t.pin ? 'tag pin' : 'tag'; if (t.pin) { const sp = document.createElement('span'); sp.textContent = t.text; d.appendChild(sp); } else d.textContent = t.text; const o = new CSS2DObject(d); o.position.set(...t.pos); o.userData.pin = !!t.pin; o.userData.nest = !!t.nest; g.add(o); return o; });
  const L = { ...spec, base: spec.color, color: ownColor(spec.key) || spec.color, g, mat, fmat, struts, joints, faces, tagObjs, state: 'on' };
  LAYERS.set(spec.key, L); return L;
}
function styleLayer(L) {
  const st = S.style, dim = L.state === 'dim', thin = dim ? (S.gold ? 0.45 : 0.6) : 1, r = L.rad * (st === 'struts' ? 1 : st === 'glass' ? 0.42 : 0.34) * thin;
  strutMatrices(L.struts, L.segs, r); ballMatrices(L.joints, L.jointsPts, r * (st === 'struts' ? 1.55 : 1.35));
  L.faces.visible = (st !== 'struts' || !!L.showFaces) && L.tris.length > 0;
  paintLayer(L);
  L.mat.transparent = false; L.mat.opacity = 1; L.mat.depthWrite = true; L.mat.needsUpdate = true;   // dimmed lines stay opaque: thinner and grayer, never below 3 : 1 (I30)
  if (st === 'solid') { L.fmat.transparent = dim; L.fmat.opacity = dim ? 0.12 : 1; L.fmat.depthWrite = !dim; }
  else { L.fmat.transparent = true; L.fmat.opacity = dim ? 0.05 : (L.faceOpacity || 0.17); L.fmat.depthWrite = false; }
  L.fmat.needsUpdate = true;
}
function paintLayer(L) {   // the colors alone, so a pick can be drawn while it is dragged
  const solid = S.style === 'solid', dim = L.state === 'dim', own = !L.overlay && L.color !== L.base, gray = S.gold ? 0.6 : 0.3;
  const face = own && solid ? tone(L.color, 1.6) : L.color;   // a solid face only has to leave the background; its edges do the rest
  if (L.overlay && anyCust()) L.drawn = L.hi ? hiTone(L.hi) : liftTone(L.color);
  else if (solid) L.drawn = null;
  else L.drawn = dim ? (own ? dimTone(L.color, gray) : tone(L.color, MIN_DIM, gray)) : tone(L.color);
  if (L.drawn) L.mat.color.set(L.drawn);
  else { L.mat.color.set(face); if (own && lumOf(rgbOf(face)) < 0.06) L.mat.color.lerp(new THREE.Color(0xffffff), 0.25); else L.mat.color.multiplyScalar(0.45); }   // edges darker than the faces, or lighter on a very dark pick
  const many = !!L.faceColors && !own; L.fmat.color.set(many ? '#ffffff' : face);
  if (L.fmat.vertexColors !== many) { L.fmat.vertexColors = many; L.fmat.needsUpdate = true; }
}
const fan = (s) => s.F.flatMap((f) => f.idx.slice(1, -1).map((_, i) => [s.V[f.idx[0]], s.V[f.idx[i + 1]], s.V[f.idx[i + 2]]]));
const maxR = (pts) => Math.max(...pts.map(len));
function solidSpec(key, s, color, label, edgeText, extra = {}) {
  const R = maxR(s.V);
  return { key, label, color, edgeText, solid: s, segs: s.E.map(([a, b]) => [s.V[a], s.V[b]]), jointsPts: s.V, tris: fan(s), R, rad: 0.021 * R, ...extra };
}
function spikeSpec(key, sk, base, color, label, edgeText, extra = {}) {
  const R = maxR(sk.tips);
  return { key, label, color, edgeText, segs: sk.segs, jointsPts: sk.tips, tris: sk.tris, R, rad: 0.016 * R, stell: true, base0: base, ...extra };
}

// ---------- the golden nest: steps ----------
// Each cycle: dodecahedron D → small stellation (spikes Φ·D) → icosahedron Φ²·D → great stellation (spikes Φ³·D) → dodecahedron Φ³·D.
function stellCycle(k) {   // k = 0 is steps 5 to 9; k = -1 runs from the dodecahedron φ³ to the icosahedron φ; k = 1, 2 run on outward
  const s = Math.pow(PHI, 3 * k), d = scaled(S0.dode, s), ssd = spikes(d, PHI * s), ico = scaled(S0.icosa, Math.pow(PHI, 3) * s), gsd = spikes(ico, Math.pow(PHI, 3) * s), d2 = scaled(S0.dode, Math.pow(PHI, 3) * s);
  return { s, d, ssd, ico, gsd, d2, e: (j) => eT(P3(3 * k + j)), v: (j) => eV(P3(3 * k + j)) };
}
const STEP_TEXT = {
  ico1: ['Icosahedron', () => 'Twenty triangles meet five at each of twelve corners. Start small: ' + (S.meas === 'icosa' ? 'its edge is the unit, 1, for everything on this page (change the unit under Explore).' : 'lengths here are measured in ' + UNITS[S.meas].what + ', so this edge is ' + eT(EX.icosa) + '.')],
  oct: ['Octahedron', () => 'Each of the icosahedron\'s 12 corners sits on one of the octahedron\'s 12 edges and cuts it in the golden ratio: the longer part is Φ times the shorter.'],
  tet: ['Tetrahedron', () => S.tet === 'eight' ? 'Eight small tetrahedra, one on each face of the octahedron, each with the octahedron\'s own edge ' + eT(EX.octa) + '. Together they make the star tetrahedron.' : S.tet === 'star' ? 'Two tetrahedra, each with edge ' + eT(EX.tetra) + ', interlaced: they meet in the octahedron and their eight corners are the cube\'s.' : 'One tetrahedron, as in the printed model: the octahedron\'s six corners are the midpoints of its six edges, so its edge is twice the octahedron\'s.'],
  cube: ['Cube', () => 'The tetrahedron\'s edges are diagonals of the cube\'s faces: ' + eT(EX.tetra) + ' = ' + eT(EX.cube) + ' × √2. The octahedron\'s corners sit at the centers of the cube\'s faces.'],
  dod1: ['Dodecahedron', () => (S.meas === 'dode' ? 'The unit. ' : '') + 'The cube\'s edges are diagonals of the dodecahedron\'s pentagons, Φ times their sides, and its eight corners are eight of the dodecahedron\'s twenty.'],
  ssd: ['Small stellated dodecahedron', () => 'A five-sided spike on each of the 12 pentagons. Every spike face is a golden triangle: sides ' + eT(P3(1)) + ' on a base of ' + eT(EX.dode) + ', 36° at the tip.'],
  ico2: ['Icosahedron', () => 'The 12 spike tips are the corners of an icosahedron with edge ' + eT(P3(2)) + ': the first icosahedron, grown by Φ³.'],
  gsd: ['Great stellated dodecahedron', () => 'A three-sided spike on each of the icosahedron\'s 20 faces, again golden triangles: sides ' + eT(P3(3)) + ' on a base of ' + eT(P3(2)) + '.'],
  dod2: ['Dodecahedron', () => 'The 20 tips are the corners of a dodecahedron with edge ' + eT(P3(3)) + ', the first one grown by Φ³ = 2 + √5 ≈ 4.236. From here the cycle repeats, every length Φ³ times the last.'],
};
function buildNest() {
  clearLayers();
  const steps = [];
  const push = (spec, n, title, edge, value, text, extra = {}) => { makeLayer(spec); steps.push({ key: spec.key, n, title, edge, value, text, color: spec.color, R: spec.R, ...extra }); };
  if (S.inner) {
    const c = stellCycle(-1);
    push(solidSpec('dod0', c.d, COL.dodeca, 'Dodecahedron', c.e(0)), 'in', 'Dodecahedron', c.e(0), c.v(0), () => 'One cycle in: a dodecahedron with edge ' + c.e(0) + ' ≈ ' + fx(c.v(0), 3) + ', Φ³ times smaller than the one at step 5.', { kind: 'dodeca' });
    push(spikeSpec('ssd0', c.ssd, 'dod0', COL.ssd, 'Small stellated dodecahedron', c.e(1)), 'in', 'Small stellated dodecahedron', 'spikes ' + c.e(1), c.v(1), () => 'Spikes of ' + c.e(1) + ' ≈ ' + fx(c.v(1), 3) + ' on its 12 faces. Their tips land on the corners of the icosahedron at step 1.');
  }
  push(solidSpec('ico1', S0.icosa, COL.icosa, 'Icosahedron', eT(EX.icosa)), 1, STEP_TEXT.ico1[0], eT(EX.icosa), eV(EX.icosa), STEP_TEXT.ico1[1], { kind: 'icosa' });
  push(solidSpec('oct', S0.octa, COL.octa, 'Octahedron', eT(EX.octa)), 2, STEP_TEXT.oct[0], eT(EX.octa), eV(EX.octa), STEP_TEXT.oct[1], { kind: 'octa', cuts: true });
  // step 3, three ways. The star of two and the eight small tetrahedra are the same drawing: the two shades show which big tetrahedron each small one belongs to.
  const tipsA = (t) => t[0] * t[1] * t[2] > 0, tipsB = (t) => t[0] * t[1] * t[2] < 0;
  const eight = (key, color, keep) => ({ ...spikeSpec(key, spikes(S0.octa, S0.octa.edge, keep), 'oct', color, 'Eight small tetrahedra', eT(EX.octa)), stell: false, rad: 0.021 * 1.401 });
  if (S.tet === 'eight') {
    push(eight('tet', COL.tetra, tipsA), 3, 'Eight small tetrahedra', eT(EX.octa), eV(EX.octa), STEP_TEXT.tet[1], { kind: 'tetra', tetMode: true });
    makeLayer(eight('tetB', COL.star, tipsB));
  } else if (S.tet === 'star') {
    push(solidSpec('tet', S0.tetA, COL.tetra, 'Star tetrahedron', eT(EX.tetra)), 3, 'Star tetrahedron', eT(EX.tetra), eV(EX.tetra), STEP_TEXT.tet[1], { kind: 'tetra', tetMode: true });
    makeLayer(solidSpec('tetB', S0.tetB, COL.star, 'Star tetrahedron', eT(EX.tetra)));
  } else push(solidSpec('tet', S0.tetA, COL.tetra, 'Tetrahedron', eT(EX.tetra)), 3, 'Tetrahedron', eT(EX.tetra), eV(EX.tetra), STEP_TEXT.tet[1], { kind: 'tetra', tetMode: true });
  if (S.tet !== 'one') {   // one edge in gold, measured both ways
    const [ia, ib] = S0.tetA.E[0], v0 = S0.tetA.V[ia], v1 = S0.tetA.V[ib], full = S.tet === 'star', seg = full ? [v0, v1] : [v0, mul(add(v0, v1), 0.5)], e = full ? EX.tetra : EX.octa;
    makeLayer({ key: 'meas', color: '#ffbf1f', segs: [seg], jointsPts: [], tris: [], R: 1, rad: 0.056, overlay: true, showWhen: () => S.preset === 'golden' && S.steps[S.i] && S.steps[S.i].key === 'tet', tags: [{ text: eT(e) + ' ≈ ' + fx(eV(e), 3), pos: mul(add(seg[0], seg[1]), 0.5) }] });
  }
  push(solidSpec('cube', S0.cube, COL.cube, 'Cube', eT(EX.cube)), 4, 'Cube', eT(EX.cube), eV(EX.cube), STEP_TEXT.cube[1], { kind: 'cube' });
  push(solidSpec('dod1', S0.dode, COL.dodeca, 'Dodecahedron', eT(EX.dode)), 5, 'Dodecahedron', eT(EX.dode), eV(EX.dode), STEP_TEXT.dod1[1], { kind: 'dodeca' });
  for (let k = 0; k <= S.outer; k++) {
    const c = stellCycle(k), n0 = 6 + 4 * k, more = k > 0;
    push(spikeSpec(k ? 'ssd' + k : 'ssd', c.ssd, k ? 'dodx' + (k - 1) : 'dod1', COL.ssd, 'Small stellated dodecahedron', c.e(1)), n0, 'Small stellated dodecahedron', 'spikes ' + c.e(1), c.v(1), more ? () => 'The cycle again, Φ³ larger: five-sided spikes of ' + c.e(1) + ' on the dodecahedron ' + c.e(0) + '.' : STEP_TEXT.ssd[1]);
    push(solidSpec(k ? 'icox' + k : 'ico2', c.ico, COL.ico2, 'Icosahedron', c.e(2)), n0 + 1, 'Icosahedron', c.e(2), c.v(2), more ? () => 'The spike tips make an icosahedron with edge ' + c.e(2) + '.' : STEP_TEXT.ico2[1], { kind: 'icosa' });
    push(spikeSpec(k ? 'gsd' + k : 'gsd', c.gsd, k ? 'icox' + k : 'ico2', COL.gsd, 'Great stellated dodecahedron', c.e(3)), n0 + 2, 'Great stellated dodecahedron', 'spikes ' + c.e(3), c.v(3), more ? () => 'Three-sided spikes of ' + c.e(3) + ' on its 20 faces.' : STEP_TEXT.gsd[1]);
    push(solidSpec(k ? 'dodx' + k : 'dod2', c.d2, COL.dod2, 'Dodecahedron', c.e(3)), n0 + 3, 'Dodecahedron', c.e(3), c.v(3), more ? () => 'Their tips: a dodecahedron with edge ' + c.e(3) + ', ' + pw(3 * (k + 1)) + ' times the first.' : STEP_TEXT.dod2[1], { kind: 'dodeca' });
  }
  // golden cuts: each octahedron edge split by the icosahedron corner on it
  const cutSegs = { long: [], short: [] };
  for (const [i, j] of S0.octa.E) {
    const A = S0.octa.V[i], B = S0.octa.V[j], p = BASE.icosa.find((q) => dist(A, q) + dist(q, B) - dist(A, B) < 1e-9);
    if (!p) continue; const [l, s] = dist(A, p) > dist(p, B) ? [[A, p], [p, B]] : [[p, B], [A, p]]; cutSegs.long.push(l); cutSegs.short.push(s);
  }
  const cutShow = () => cutsOn() && LAYERS.get('oct') && LAYERS.get('oct').g.visible;
  makeLayer({ key: 'cutL', hi: 'phi', color: HI.phi.c, segs: cutSegs.long, jointsPts: [], tris: [], R: 1, rad: 0.032 * 0.809, overlay: true, showWhen: cutShow });
  makeLayer({ key: 'cutS', hi: 'one', color: HI.one.c, segs: cutSegs.short, jointsPts: [], tris: [], R: 1, rad: 0.032 * 0.809, overlay: true, showWhen: cutShow });
  S.steps = steps;
}

// ---------- other nests, and filling space ----------
const NESTS = {
  golden: { name: 'The golden nest', sub: 'Icosahedron out to a dodecahedron Φ³ larger: the tour' },
  'two-paths': { name: 'Two paths', sub: 'Icosahedron to dodecahedron, by solids or in one stellation' },
  'tet-icosa': { name: 'A tetrahedron in an icosahedron', sub: 'One on a face, one inside, and twenty that share a center' },
  duals: { name: 'Duals on one sphere', sub: 'Each solid with its partner, edges crossing at right angles' },
  'five-cubes': { name: 'Five cubes', sub: 'The dodecahedron\'s 20 corners hold five cubes' },
  'five-tetrahedra': { name: 'Five tetrahedra', sub: 'One from each cube: a twisted star' },
  'golden-rectangles': { name: 'Golden rectangles', sub: 'Three at right angles inside the icosahedron' },
  kepler: { name: 'Kepler, 1596', sub: 'The solids between the planets\' spheres' },
  'fill-cubes': { name: 'Cubes make a cube', sub: '2×2×2, 3×3×3 and on: odd or even', fill: true },
  'fill-tetra': { name: 'Star tetrahedra', sub: dvf('starTetrahedra.f').slice(0, 5).map((f) => f ** 3).join(' · ') + ' and on', fill: true },
  'fill-dodeca': { name: 'Dodecahedra', sub: faceWord('dodecahedron') + ' around one, and where it stops', fill: true },
  'fill-icosa': { name: 'Icosahedra', sub: faceWord('icosahedron') + ' around one, and where they overlap', fill: true },
};
const KEPLER = dvf('kepler.planets');   // [name, mean distance in AU], Saturn inward
const KEPLER_SOLIDS = dvf('kepler.order').map((name) => { const k = Object.keys(SOLID_NAME).find((q) => SOLID_NAME[q] === name); return [k, S0[SOLID_S0[k]], COL[k]]; });   // the solids from the outside in
function keplerRadii() { const r = [1]; for (const [k] of KEPLER_SOLIDS) r.push(r[r.length - 1] * SPH[k].f[2] / SPH[k].f[0]); return r; }
let labelObjs = [];

// A tetrahedron on one face of the icosahedron, and twenty of them around its center
function tetIcosaFacts() {
  const ic = S0.icosa, a = ic.edge, F0 = ic.F.reduce((b, f) => (f.c[1] > b.c[1] ? f : b), ic.F[0]);
  const rin = dot(F0.n, F0.c), h = a * Math.sqrt(2 / 3), R = len(ic.V[0]);
  return { ic, a, F0, rin, h, over: h - rin, R, P: F0.idx.map((i) => ic.V[i]) };
}
const IN_TET = '#2f9270';   // the tetrahedron inside: green, apart from the icosahedron's blue and the golden cuts' gold, red and purple
function buildTetIcosa(mode) {
  const { ic, a, F0, h, P, over } = tetIcosaFacts(), O = [0, 0, 0], hue = (i) => '#' + new THREE.Color().setHSL(i / 20, 0.62, 0.55).getHexString();
  const centerMark = () => makeLayer({ key: 'ctr', color: '#ffe08a', segs: [], jointsPts: [O], tris: [], R: 0.1, rad: 0.04, overlay: true, showWhen: () => true, tags: [{ text: 'center', pos: [0, 0, 0], pin: true }] });
  if (mode === 'regular' || mode === 'center') {
    makeLayer({ ...solidSpec('ico1', ic, COL.icosa, 'Icosahedron', eT(EX.icosa), { kind: 'icosa' }), faceOpacity: 0.1 });
    const apex = mode === 'regular' ? sub(F0.c, mul(F0.n, h)) : O;
    makeLayer({ ...solidSpec('tet', solidOf([...P, apex], mode === 'regular' ? 'tetra' : 'squat'), COL.tetra, mode === 'regular' ? 'Regular tetrahedron on one face' : 'Tetrahedron with its tip at the center', mode === 'regular' ? eT(EX.icosa) : eT(EX.icosa) + ' base'), tags: mode === 'regular' ? [{ text: 'tip: ' + fx(over / a, 3) + ' edges past the center', pos: add(apex, [0, -0.14, 0]) }] : [] });
    centerMark();
  } else if (mode === 'inside') {   // on four of the face centers: a third of the mirror tetrahedron of step 3. Its corners are where the icosahedron's inside sphere touches four faces.
    const T = scaled(S0.tetB, 1 / 3), e = [T.V[T.E[0][0]], T.V[T.E[0][1]]];
    makeLayer({ ...solidSpec('ico1', ic, COL.icosa, 'Icosahedron', eT(EX.icosa), { kind: 'icosa' }), faceOpacity: 0.1 });
    makeLayer({ ...solidSpec('tet', T, IN_TET, 'Tetrahedron on four face centers', lenT(T.edge)), rad: 0.017 * maxR(ic.V), tags: [{ text: 'edge ' + lenT(T.edge), pos: mul(add(...e), 0.56), nest: true }] });
  } else {
    const T = ic.F.map((f) => f.idx.map((i) => ic.V[i])), off = mode === 'apart' ? 0.45 * a : 0, segs = [], tris = [], cols = [], pts = [];
    T.forEach((q, i) => {
      const n = ic.F[i].n, w = q.map((p) => add(p, mul(n, off))), tip = mode === 'apart' ? mul(n, off) : O, V4 = [...w, tip], col = new THREE.Color(hue(i));
      for (let x = 0; x < 4; x++) for (let y = x + 1; y < 4; y++) segs.push([V4[x], V4[y]]);
      [[0, 1, 2], [0, 1, 3], [1, 2, 3], [0, 2, 3]].forEach((t) => { tris.push(t.map((u) => V4[u])); cols.push(col); });
      pts.push(tip);
    });
    makeLayer({ key: 'tet20', label: '20 tetrahedra, one on each face', color: COL.tetra, edgeText: eT(EX.icosa) + ' base', segs: mode === 'apart' ? segs : dedupeSegs(segs), jointsPts: mode === 'apart' ? [...T.flatMap((q, i) => q.map((p) => add(p, mul(ic.F[i].n, off)))), ...pts] : [O, ...ic.V], tris, faceColors: cols, showFaces: true, R: maxR(ic.V) + off, rad: 0.014 * maxR(ic.V), faceOpacity: 0.4, tags: mode === 'twenty' ? [{ text: 'one shared tip: the center', pos: [0, 0, 0], pin: true }] : [] });
  }
}
function dedupeSegs(segs) {
  const seen = new Set(), k = (p) => p.map((v) => v.toFixed(6)).join(','), out = [];
  for (const [p, q] of segs) { const key = k(p) < k(q) ? k(p) + '|' + k(q) : k(q) + '|' + k(p); if (!seen.has(key)) { seen.add(key); out.push([p, q]); } }
  return out;
}

// Cubes: n × n × n unit cubes, grown shell by shell. Odd n has a cube at the center, even n has a point.
function cubeFacts(n) {
  const nr = Math.ceil(n / 2), cnt = Array(nr).fill(0), cubes = [], ringOf = (c) => Math.round(Math.max(Math.abs(c[0]), Math.abs(c[1]), Math.abs(c[2])) - (n % 2 ? 0 : 0.5));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) { const c = [i - (n - 1) / 2, j - (n - 1) / 2, k - (n - 1) / 2], r = ringOf(c); cnt[r]++; cubes.push({ c, r }); }
  const at = (dv('cubeStacks.n') || []).indexOf(n), sh = dv('cubeStacks.shells'), nx = dv('cubeStacks.nextShell'), tt = dv('cubeStacks.total');   // counts from the data where it has this n; else those just counted
  return { n, nr: at >= 0 && sh ? sh[at].length : nr, cnt: at >= 0 && sh ? sh[at] : cnt, cubes, total: at >= 0 && tt ? tt[at] : n * n * n, odd: n % 2 === 1, next: at >= 0 && nx ? nx[at] : Math.pow(n + 2, 3) - n * n * n };
}
function buildCubeStack(n) {
  const F = cubeFacts(n), rings = Array.from({ length: F.nr }, () => ({ tris: [] })), edges = new Map(), pts = new Map(), key = (p) => p.map((v) => Math.round(v * 2)).join(',');
  for (const { c, r } of F.cubes) {
    const P = []; for (let m = 0; m < 8; m++) P.push([c[0] + ((m & 1) ? 0.5 : -0.5), c[1] + ((m & 2) ? 0.5 : -0.5), c[2] + ((m & 4) ? 0.5 : -0.5)]);
    for (let a = 0; a < 8; a++) {
      for (const bit of [1, 2, 4]) { const b = a ^ bit; if (b < a) continue; const k = key(P[a]) + '|' + key(P[b]), old = edges.get(k); if (!old || r < old.r) edges.set(k, { r, seg: [P[a], P[b]] }); }
      const k = key(P[a]), old = pts.get(k); if (!old || r < old.r) pts.set(k, { r, p: P[a] });
    }
    for (const q of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) rings[r].tris.push([P[q[0]], P[q[1]], P[q[2]]], [P[q[0]], P[q[2]], P[q[3]]]);
  }
  const R = n * S3 / 2;
  for (let r = 0; r < F.nr; r++) {
    const label = r === 0 ? (F.odd ? 'Center cube' : 'Center: 8 cubes meet at a point') : 'Shell ' + r, c = F.cnt[r];
    makeLayer({ key: 'ring' + r, label, color: RING_COL[r % RING_COL.length], edgeText: c + (c === 1 ? ' cube' : ' cubes'), segs: [...edges.values()].filter((e) => e.r === r).map((e) => e.seg), jointsPts: [...pts.values()].filter((e) => e.r === r).map((e) => e.p), tris: rings[r].tris, R, rad: 0.022, faceOpacity: r === 0 ? 0.3 : 0.1, tags: r === 0 && F.odd ? [{ text: 'center cube (a space)', pos: [0, 0, 0], pin: true }] : [] });
  }
  if (!F.odd) makeLayer({ key: 'ctr', color: '#ffe08a', segs: [], jointsPts: [[0, 0, 0]], tris: [], R: 0.1, rad: 0.05, overlay: true, showWhen: () => true, tags: [{ text: 'center point', pos: [0, 0, 0], pin: true }] });
}
const RING_COL = ['#e6b84a', '#2f78c4', '#3e9b78', '#cf4b31', '#7a58c8', '#d99a2b', '#4f97d8'];

// Star tetrahedra: two tetrahedra of edge f (in small-tetrahedron edges) interlaced, drawn on the lattice of the tetrahedral-octahedral honeycomb.
// Lattice points are the integer points with i + j + k ≡ f/2 (mod 2); the nearest neighbors are √2 apart, which is one small edge.
const nT = (n) => n + (n === 1 ? ' tetrahedron' : ' tetrahedra'), nO = (n) => n + (n === 1 ? ' octahedron' : ' octahedra');
function tetraFacts(f) {
  const m = f / 2, odd = m % 2 === 1, inA = (x, y, z) => x + y + z >= -m && x - y - z >= -m && -x + y - z >= -m && -x - y + z >= -m, inB = (x, y, z) => x + y + z <= m && x - y - z <= m && -x + y - z <= m && -x - y + z <= m;
  const lat = (i, j, k) => ((i + j + k + m) % 2 + 2) % 2 === 0, six = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  let O = 0, Oc = 0;
  for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) for (let k = -m; k <= m; k++) if (!lat(i, j, k)) {
    const nb = six.map(([a, b, c]) => [i + a, j + b, k + c]);
    if (nb.every((q) => inA(...q))) { O++; if (nb.every((q) => inB(...q))) Oc++; }
  }
  const vol = f * f * f, at = (dv('starTetrahedra.f') || []).indexOf(f), Td = dv('starTetrahedra.T'), Od = dv('starTetrahedra.O'), sd = dv('starTetrahedra.shared');   // counts from the data where it has this f; else those just enumerated
  if (at >= 0 && Td && Od && sd) return { f, m, odd, inA, inB, lat, O: Od[at], T: Td[at], Oc: sd[at][1], Tc: sd[at][0], vol, star: vol * 1.5 };
  return { f, m, odd, inA, inB, lat, O, T: vol - 4 * O, Oc, Tc: vol / 2 - 4 * Oc, vol, star: vol * 1.5 };
}
function buildTetraStack(f) {
  const F = tetraFacts(f), { m, inA, inB, lat } = F, s = 1 / S2, sc = (p) => mul(p, s), R = m * S3 * s, rad = Math.max(0.018, 0.0035 * R);
  const half = [[1, 1, 0], [1, -1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1]], sA = [], sB = [], sO = [], jA = [], jB = [], jO = [];
  for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) for (let k = -m; k <= m; k++) {
    if (!lat(i, j, k)) continue;
    const a = inA(i, j, k), b = inB(i, j, k); if (!a && !b) continue;
    (a && b ? jO : a ? jA : jB).push(sc([i, j, k]));
    for (const [x, y, z] of half) {
      const q = [i + x, j + y, k + z], qa = a && inA(...q), qb = b && inB(...q);
      if (qa && qb) sO.push([sc([i, j, k]), sc(q)]); else if (qa) sA.push([sc([i, j, k]), sc(q)]); else if (qb) sB.push([sc([i, j, k]), sc(q)]);
    }
  }
  const vA = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((p) => sc(mul(p, m))), vB = vA.map((p) => mul(p, -1)), tri4 = (v) => [[v[0], v[1], v[2]], [v[0], v[1], v[3]], [v[0], v[2], v[3]], [v[1], v[2], v[3]]], big = f <= 8;
  // Pulled back (even edges only, S.pull): each of the eight points, a tetrahedron of edge f/2, moves straight out along its own corner direction, so the octahedron where the two tetrahedra cross
  // and the vector equilibrium inside it can be seen. sA and sB hold only edges of those points (an edge on the octahedron's faces is in both tetrahedra and stays in tetO), so each moves whole.
  const pull = !F.odd && !!S.pull, aoff = pull ? 0.6 * m * s : 0, octOf = (p) => p.map((v) => (v < 0 ? -1 : 1)), shift = (p, o) => add(p, mul(o, aoff));
  let trisA = tri4(vA), trisB = tri4(vB), Rt = R;
  if (pull) {
    const mvSeg = (l) => l.map(([a, b]) => { const o = octOf(mul(add(a, b), 0.5)); return [shift(a, o), shift(b, o)]; }), mvPt = (l) => l.map((a) => shift(a, octOf(a)));
    sA.splice(0, sA.length, ...mvSeg(sA)); sB.splice(0, sB.length, ...mvSeg(sB)); jA.splice(0, jA.length, ...mvPt(jA)); jB.splice(0, jB.length, ...mvPt(jB));
    const corner = (o) => { const v = sc(mul(o, m)), b = [0, 1, 2].map((k) => { const q = [0, 0, 0]; q[k] = o[k] * m; return sc(q); }), t = [[v, b[0], b[1]], [v, b[0], b[2]], [v, b[1], b[2]], [b[0], b[1], b[2]]]; return t.map((tr) => tr.map((q) => shift(q, o))); };
    const os = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z])));
    trisA = os.filter((o) => o[0] * o[1] * o[2] > 0).flatMap(corner); trisB = os.filter((o) => o[0] * o[1] * o[2] < 0).flatMap(corner);
    Rt = R * 1.6;
  }
  makeLayer({ key: 'tetA', label: 'Tetrahedron A', color: COL.tetra, edgeText: 'edge ' + f, segs: sA, jointsPts: big ? jA : [], tris: trisA, R: Rt, rad });
  makeLayer({ key: 'tetB', label: 'Tetrahedron B', color: COL.star, edgeText: 'edge ' + f, segs: sB, jointsPts: big ? jB : [], tris: trisB, R: Rt, rad });
  let segO = sO, ptsO = jO;
  if (pull) {   // pulled back: the octahedron where they cross shows as its outline (the 12 edges), so the vector equilibrium inside it is clear
    const ms = m * s, onEdge = (p) => Math.abs(Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]) - ms) < 1e-9 && p.some((v) => Math.abs(v) < 1e-9);
    segO = sO.filter(([a, b]) => onEdge(a) && onEdge(b) && [0, 1, 2].some((k) => Math.abs(a[k]) < 1e-9 && Math.abs(b[k]) < 1e-9)); ptsO = jO.filter(onEdge);
  }
  makeLayer({ key: 'tetO', label: 'Where they cross: an octahedron of edge ' + f / 2, color: COL.octa, edgeText: 'edge ' + f / 2, segs: segO, jointsPts: big ? ptsO : [], tris: [], R, rad });
  // the middle: a regular octahedron (odd) or the point where twelve neighbors make a vector equilibrium (even)
  const c3 = [[1, 1, 0], [1, -1, 0], [-1, 1, 0], [-1, -1, 0], [1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1], [0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1]];
  const c6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const pts = F.odd ? c6 : c3, edges = [];
  for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) { const d = pts[a].reduce((t, v, i) => t + (v - pts[b][i]) ** 2, 0); if (d === 2) edges.push([sc(pts[a]), sc(pts[b])]); }
  const octT = F.odd ? [[0, 2, 4], [0, 2, 5], [0, 3, 4], [0, 3, 5], [1, 2, 4], [1, 2, 5], [1, 3, 4], [1, 3, 5]].map((t) => t.map((u) => sc(c6[u]))) : [];
  // the vector equilibrium is a cuboctahedron: 8 triangles and 6 squares, every edge 1; it is an Archimedean solid, not one of the five Platonic solids
  const veT = [];
  if (!F.odd) {
    const nb = (a, b) => pts[a].reduce((t, v, i) => t + (v - pts[b][i]) ** 2, 0) === 2;
    for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) if (nb(a, b) && nb(b, c) && nb(a, c)) veT.push([a, b, c].map((u) => sc(pts[u])));
    for (let k = 0; k < 3; k++) for (const sg of [-1, 1]) { const q = pts.filter((p) => p[k] === sg).map(sc); if (q.length === 4) veT.push([q[0], q[1], q[2]], [q[0], q[1], q[3]]); }   // a square face: its four points, split along the diagonal q0 to q1 (the points come in that order)
  }
  // the twelve struts from the center to the cuboctahedron's corners: each corner is one edge (1) from the center, so each strut is as long as an edge. Off until S.cstruts (its layer switch).
  if (!F.odd) { const ls = makeLayer({ key: 'ctrStruts', label: 'Struts to the center', color: COL.dodeca, edgeText: 'each 1', segs: c3.map((p) => [[0, 0, 0], sc(p)]), jointsPts: [], tris: [], R: aloneOn() ? 1.3 : R, rad: rad * 1.6 }); ls.userHidden = !S.cstruts; }
  makeLayer({ key: 'ctr', label: F.odd ? 'Center: a regular octahedron' : 'Center: a vector equilibrium, a cuboctahedron (not a Platonic solid)', color: '#f2c14e', edgeText: 'edge 1', segs: edges, jointsPts: F.odd ? [] : [[0, 0, 0]], tris: F.odd ? octT : veT, R: aloneOn() ? 1.3 : R, rad: rad * 1.9, faceOpacity: pull ? 0.3 : 0.5, showFaces: pull || aloneOn(), tags: [{ text: F.odd ? 'center space: a regular octahedron' : 'center point: the vector equilibrium, a cuboctahedron (not a Platonic solid)', pos: [0, 0, 0], pin: true }] });
}

// Dodecahedra: twelve around one, and the gaps that stop it
let DF = null;
function polyVolume(polys) { let v = 0; for (const q of polys) for (let i = 1; i < q.length - 1; i++) v += dot(q[0], cross(q[i], q[i + 1])) / 6; return Math.abs(v); }
function overlapVol(P, Q) {   // volume of the part shared by two convex solids: P's faces clipped by Q's face planes
  let polys = P.F.map((f) => f.idx.map((i) => P.V[i]));
  for (const f of Q.F) {
    const n = f.n, d = dot(n, Q.V[f.idx[0]]), next = [], cap = [];
    for (const poly of polys) {
      const out = [];
      for (let i = 0; i < poly.length; i++) {
        const A = poly[i], B = poly[(i + 1) % poly.length], da = dot(n, A) - d, db = dot(n, B) - d;
        if (da <= 1e-10) out.push(A);
        if ((da <= 1e-10) !== (db <= 1e-10)) { const t = da / (da - db), X = add(A, mul(sub(B, A), t)); out.push(X); cap.push(X); }
        if (da <= 1e-10 && Math.abs(da) < 1e-10) cap.push(A);
      }
      if (out.length >= 3) next.push(out);
    }
    const on = uniq(cap.filter((p) => Math.abs(dot(n, p) - d) < 1e-8));
    if (on.length >= 3) {
      const c = mul(on.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / on.length), u = unit(sub(on[0], c)), w = cross(n, u);
      on.sort((p, q) => Math.atan2(dot(sub(p, c), w), dot(sub(p, c), u)) - Math.atan2(dot(sub(q, c), w), dot(sub(q, c), u)));
      next.push(on);
    }
    polys = next; if (!polys.length) return 0;
  }
  return polyVolume(polys);
}
function dodecaFill() {
  if (DF) return DF;
  const D = S0.dode, vol = (15 + 7 * Math.sqrt(5)) / 4, mirror = (s, f) => { const n = f.n, d = dot(n, f.c); return solidOf(s.V.map((p) => sub(p, mul(n, 2 * (dot(n, p) - d)))), 'dodeca'); };
  const cen = (s) => mul(s.V.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / s.V.length), nbr = D.F.map((f) => mirror(D, f)), all = [D, ...nbr];
  // the five faces of each neighbor that touch its shared face: 60 faces, 30 gaps
  const gapFaces = [];
  nbr.forEach((N, i) => {
    const shared = D.F[i].idx.map((j) => D.V[j]);
    for (const g of N.F) { const pts = g.idx.map((j) => N.V[j]), common = pts.filter((p) => shared.some((q) => dist(p, q) < 1e-7)).length; if (common === 2) gapFaces.push(pts); }
  });
  const e0 = D.E[0], fa = D.F.filter((f) => f.idx.includes(e0[0]) && f.idx.includes(e0[1])), dihedral = Math.PI - Math.acos(dot(fa[0].n, fa[1].n));
  let worst = 0; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) worst = Math.max(worst, overlapVol(all[i], all[j]));
  const known = all.map(cen), seen = [], cand = [];
  nbr.forEach((N) => N.F.forEach((g) => {
    const C = mirror(N, g), c = cen(C); if (known.some((k) => dist(k, c) < 1e-6) || seen.some((k) => dist(k, c) < 1e-6)) return;
    seen.push(c); let hit = 0; for (const X of all) hit = Math.max(hit, overlapVol(C, X));
    cand.push({ s: C, c, hit: hit / vol });
  }));
  const over = cand.filter((x) => x.hit > 1e-6), pick = over.reduce((b, x) => (!b || x.c[1] > b.c[1] ? x : b), null);
  DF = { D, nbr, vol, dihedral, gap: 2 * Math.PI - 3 * dihedral, gapFaces, worst, cand, nOver: over.length, nFree: cand.length - over.length, pick, rin: dot(D.F[0].n, D.F[0].c) };
  return DF;
}
function buildDodecaFill(stage) {
  const G = dodecaFill(), ring = stage !== 'one';
  makeLayer({ ...solidSpec('dc', G.D, COL.dodeca, 'The first dodecahedron', eT(EX.dode), { kind: 'dodeca' }), faceOpacity: 0.2 });
  if (!ring) return;
  const segs = [], tris = [];
  for (const N of G.nbr) { segs.push(...N.E.map(([a, b]) => [N.V[a], N.V[b]])); tris.push(...fan(N)); }
  makeLayer({ key: 'ring', label: faceWord('dodecahedron') + ' around it, one on each face', color: COL.dod2, edgeText: eT(EX.dode), segs: dedupeSegs(segs), jointsPts: uniq(G.nbr.flatMap((N) => N.V)), tris, R: 3.7, rad: 0.021 * 1.401, faceOpacity: 0.12 });
  if (stage === 'gaps') {
    const gs = [], gt = [];
    for (const q of G.gapFaces) { q.forEach((p, i) => gs.push([p, q[(i + 1) % q.length]])); for (let i = 1; i < q.length - 1; i++) gt.push([q[0], q[i], q[i + 1]]); }
    const e = S0.dode.E[0], mid = mul(add(S0.dode.V[e[0]], S0.dode.V[e[1]]), 0.5);
    makeLayer({ key: 'gaps', label: 'The ' + solidCounts('dodeca').E + ' gaps, ' + 2 * solidCounts('dodeca').E + ' faces that do not meet', color: '#e0553f', edgeText: (G.gap / DEG).toFixed(3) + '° each', segs: dedupeSegs(gs), jointsPts: [], tris: gt, R: 3.7, rad: 0.034, showFaces: true, faceOpacity: 0.5, tags: [{ text: (G.gap / DEG).toFixed(3) + '° gap', pos: mul(mid, 1.12) }] });
  }
  if (stage === 'close' && G.pick) {
    makeLayer({ ...solidSpec('try', G.pick.s, '#f0a030', 'One more, sharing a face with a neighbor', eT(EX.dode)), faceOpacity: 0.4, tags: [{ text: 'overlaps its neighbor by ' + fx(G.pick.hit * 100, 0) + '% of a dodecahedron', pos: mul(G.pick.c, 1.0) }] });
  }
}

// Icosahedra: twenty round one, mirrored across its faces, and where they overlap
let IF = null, IC = null;
const mirrorIn = (s, f, kind) => { const n = f.n, d = dot(n, f.c); return solidOf(s.V.map((p) => sub(p, mul(n, 2 * (dot(n, p) - d)))), kind); };
function icosaFill() {
  if (IF) return IF;
  const I = S0.icosa, vol = polyVolume(I.F.map((f) => f.idx.map((i) => I.V[i]))), nbr = I.F.map((f) => mirrorIn(I, f, 'icosa'));
  const e0 = I.E[0], fa = I.F.filter((f) => f.idx.includes(e0[0]) && f.idx.includes(e0[1])), dihedral = Math.PI - Math.acos(dot(fa[0].n, fa[1].n));
  let worst0 = 0; for (const N of nbr) worst0 = Math.max(worst0, overlapVol(I, N));
  const pairs = []; for (let i = 0; i < nbr.length; i++) for (let j = i + 1; j < nbr.length; j++) { const v = overlapVol(nbr[i], nbr[j]) / vol; if (v > 1e-6) pairs.push({ i, j, hit: v }); }
  // the first pair: two neighbors across the two faces at one edge; the wedge left between the first and one of them
  const pr = pairs[0], shared = I.F[pr.i].idx.filter((k) => I.F[pr.j].idx.includes(k)), ea = I.V[shared[0]], eb = I.V[shared[1]];
  const N = nbr[pr.i], gapFace = N.F.find((g) => { const pts = g.idx.map((k) => N.V[k]); return pts.some((q) => dist(q, ea) < 1e-7) && pts.some((q) => dist(q, eb) < 1e-7) && !(dist(g.c, I.F[pr.i].c) < 1e-7); });
  IF = { I, nbr, vol, dihedral, excess: 3 * dihedral - 2 * Math.PI, open2: 2 * Math.PI - 2 * dihedral, worst0, pairs, pr, mid: mul(add(ea, eb), 0.5), gapA: I.F[pr.j].idx.map((k) => I.V[k]), gapB: gapFace.idx.map((k) => N.V[k]) };
  return IF;
}
function icosaMore() {   // every other place a face-sharing icosahedron could go: counts and overlaps (a second or so, so only when asked)
  if (IC) return IC;
  const G = icosaFill(), all = [G.I, ...G.nbr], cen = (s) => mul(s.V.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / s.V.length), known = all.map(cen), seen = [], cand = [];
  G.nbr.forEach((N) => N.F.forEach((g) => {
    const C = mirrorIn(N, g, 'icosa'), c = cen(C); if (known.some((k) => dist(k, c) < 1e-6) || seen.some((k) => dist(k, c) < 1e-6)) return;
    seen.push(c); let hit = 0; for (const X of all) hit = Math.max(hit, overlapVol(C, X));
    cand.push(hit / G.vol);
  }));
  const over = cand.filter((x) => x > 1e-6), vals = [...new Set(over.map((x) => x.toFixed(4)))].sort((a, b) => a - b);
  IC = { n: cand.length, nOver: over.length, nFree: cand.length - over.length, vals, max: Math.max(...cand) };
  return IC;
}
function buildIcosaFill(stage) {
  const G = icosaFill(), ring = stage !== 'one';
  makeLayer({ ...solidSpec('ic', G.I, COL.icosa, 'The first icosahedron', eT(EX.icosa), { kind: 'icosa' }), faceOpacity: 0.2 });
  if (!ring) return;
  const R = maxR(G.I.V) * 2.6;
  if (stage === 'ring') {
    const segs = [], tris = [];
    for (const N of G.nbr) { segs.push(...N.E.map(([a, b]) => [N.V[a], N.V[b]])); tris.push(...fan(N)); }
    makeLayer({ key: 'ring', label: faceWord('icosahedron') + ' around it, one on each face', color: COL.ico2, edgeText: eT(EX.icosa), segs: dedupeSegs(segs), jointsPts: uniq(G.nbr.flatMap((N) => N.V)), tris, R, rad: 0.014 * maxR(G.I.V), faceOpacity: 0.1 });
    return;
  }
  const A = G.nbr[G.pr.i], B = G.nbr[G.pr.j];
  makeLayer({ ...solidSpec('nA', A, COL.ico2, 'A neighbor, across one face', eT(EX.icosa)), faceOpacity: 0.16 });
  if (stage === 'gap') {
    const q = G.gapA, r = G.gapB, gs = [], gt = [];
    for (const f of [q, r]) { f.forEach((p, i) => gs.push([p, f[(i + 1) % f.length]])); for (let i = 1; i < f.length - 1; i++) gt.push([f[0], f[i], f[i + 1]]); }
    makeLayer({ key: 'gap', label: 'The two faces that bound the open wedge', color: '#e0553f', edgeText: (G.open2 / DEG).toFixed(3) + '° open', segs: dedupeSegs(gs), jointsPts: [], tris: gt, R, rad: 0.03, showFaces: true, faceOpacity: 0.5, tags: [{ text: (G.open2 / DEG).toFixed(3) + '° open', pos: mul(G.mid, 1.25) }] });
    return;
  }
  makeLayer({ ...solidSpec('nB', B, '#f0a030', 'The neighbor across the other face at that edge', eT(EX.icosa)), faceOpacity: 0.3, tags: [{ text: 'the two overlap by ' + fx(G.pr.hit * 100, 1) + '% of an icosahedron', pos: G.mid, pin: true }] });
}

function buildPreset(name) {
  clearLayers();
  const sv = S.sub[name];
  if (name === 'two-paths') {
    const g = spikes(S0.icosa, 1);
    makeLayer(solidSpec('ico1', S0.icosa, COL.icosa, 'Icosahedron', eT(EX.icosa), { kind: 'icosa' }));
    if (sv !== 'solids') makeLayer({ ...spikeSpec('gsd0', g, 'ico1', COL.gsd, 'Great stellation, spikes ' + eT(P3(0)), eT(P3(0))), rad: 0.016 * 1.401 });
    if (sv !== 'stellation') { makeLayer(solidSpec('oct', S0.octa, COL.octa, 'Octahedron', eT(EX.octa))); makeLayer(solidSpec('tet', S0.tetA, COL.tetra, 'Tetrahedron', eT(EX.tetra))); makeLayer(solidSpec('cube', S0.cube, COL.cube, 'Cube', eT(EX.cube))); }
    makeLayer(solidSpec('dod1', S0.dode, COL.dodeca, 'Dodecahedron', eT(EX.dode), { kind: 'dodeca' }));
  } else if (name === 'tet-icosa') {
    buildTetIcosa(sv);
  } else if (name === 'duals') {
    if (sv === 'cube') { makeLayer(solidSpec('cube', S0.cube, COL.cube, 'Cube', eT(EX.cube))); makeLayer(solidSpec('octD', scaled(S0.octa, 2), COL.octa, 'Octahedron', eT(EX.tetra))); }
    else if (sv === 'tetra') { makeLayer(solidSpec('tet', S0.tetA, COL.tetra, 'Tetrahedron', eT(EX.tetra))); makeLayer(solidSpec('tetB', S0.tetB, COL.star, 'Its mirror', eT(EX.tetra))); }
    else { makeLayer(solidSpec('dod1', S0.dode, COL.dodeca, 'Dodecahedron', eT(EX.dode))); makeLayer(solidSpec('icoD', scaled(S0.icosa, PHI * PHI), COL.icosa, 'Icosahedron', eT(P3(1)))); }
  } else if (name === 'five-cubes' || name === 'five-tetrahedra') {
    const ax = [0, PHI, 1], cols = ['#cf4b31', '#d99a2b', '#3e9b78', '#2f78c4', '#7a58c8'];
    makeLayer({ ...solidSpec('dod1', S0.dode, COL.dodeca, 'Dodecahedron', eT(EX.dode)), faceOpacity: 0.08 });
    for (let k = 0; k < 5; k++) {
      const P = (name === 'five-cubes' ? BASE.cube : BASE.tetA).map((p) => rot(p, ax, k * 72 * DEG));
      makeLayer({ ...solidSpec('c' + k, solidOf(P, name === 'five-cubes' ? 'cube' : 'tetra'), cols[k], (name === 'five-cubes' ? 'Cube ' : 'Tetrahedron ') + (k + 1), name === 'five-cubes' ? eT(EX.cube) : eT(EX.tetra)), rad: 0.014 * 1.401 });
      if (name === 'five-tetrahedra' && sv === 'ten') {
        const Q = BASE.tetB.map((p) => rot(p, ax, k * 72 * DEG));
        makeLayer({ ...solidSpec('m' + k, solidOf(Q, 'tetra'), cols[k], 'Mirror tetrahedron ' + (k + 1), eT(EX.tetra)), rad: 0.010 * 1.401 });
      }
    }
  } else if (name === 'golden-rectangles') {
    makeLayer(solidSpec('ico1', S0.icosa, COL.icosa, 'Icosahedron', eT(EX.icosa), { kind: 'icosa' }));
    const A = 0.5, B = phi / 2, rects = [[[0, A, B], [0, -A, B], [0, -A, -B], [0, A, -B]], [[B, 0, A], [-B, 0, A], [-B, 0, -A], [B, 0, -A]], [[A, B, 0], [A, -B, 0], [-A, -B, 0], [-A, B, 0]]];
    rects.forEach((q, i) => makeLayer({ key: 'rect' + i, label: 'Golden rectangle ' + (i + 1), color: COL.rect, segs: q.map((p, t) => [p, q[(t + 1) % 4]]), jointsPts: [], tris: [[q[0], q[1], q[2]], [q[0], q[2], q[3]]], R: 0.6, rad: 0.006, faceOpacity: 0.32, rectangle: true }));
    if (sv === 'dodeca') {
      const D = solidSpec('dod1', S0.dode, COL.dodeca, 'Dodecahedron', eT(EX.dode)), flat = D.segs.filter(([a, b]) => [0, 1, 2].some((k) => Math.abs(a[k]) < 1e-9 && Math.abs(b[k]) < 1e-9));   // six of its edges lie in the rectangles' planes
      makeLayer({ ...D, faceOpacity: 0.06 });
      makeLayer({ key: 'rectEdges', label: 'The dodecahedron\'s edges in the rectangles\' planes', color: COL.rect, segs: flat, jointsPts: flat.flat(), tris: [], R: D.R, rad: 0.03 * D.R });   // thicker than the dodecahedron's own struts, so the gold shows over the purple
    }
  } else if (name === 'kepler') {
    const r = keplerRadii();
    KEPLER_SOLIDS.forEach(([k, s, c], i) => makeLayer({ ...solidSpec('k' + k, scaled(s, r[i] / maxR(s.V)), c, SPH[k].name[0].toUpperCase() + SPH[k].name.slice(1), ''), kind: k }));
  } else if (name === 'fill-cubes') buildCubeStack(+sv);
  else if (name === 'fill-tetra') buildTetraStack(+sv);
  else if (name === 'fill-dodeca') buildDodecaFill(sv);
  else if (name === 'fill-icosa') buildIcosaFill(sv);
  S.steps = [];
}

// ---------- spheres ----------
const LATLON = (() => { const p = []; const seg = 72; for (let m = 0; m < 12; m++) { const a = m * Math.PI / 6; for (let i = 0; i < seg; i++) { const t0 = i / seg * Math.PI, t1 = (i + 1) / seg * Math.PI; p.push(Math.sin(t0) * Math.cos(a), Math.cos(t0), Math.sin(t0) * Math.sin(a), Math.sin(t1) * Math.cos(a), Math.cos(t1), Math.sin(t1) * Math.sin(a)); } } for (let l = 1; l < 6; l++) { const t = l * Math.PI / 6, y = Math.cos(t), rr = Math.sin(t); for (let i = 0; i < seg * 2; i++) { const a0 = i / seg * Math.PI, a1 = (i + 1) / seg * Math.PI; p.push(rr * Math.cos(a0), y, rr * Math.sin(a0), rr * Math.cos(a1), y, rr * Math.sin(a1)); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; })();
const SHELL = new THREE.SphereGeometry(1, 64, 40);
const sphGroup = new THREE.Group(); scene.add(sphGroup);
function sphereViz(r, color, pts, dotR, opacity = 0.075, { lines: lineOp = 0.5, dots: dotC = null, dotsOnly = false, center = null } = {}) {
  const g = new THREE.Group(); if (center) g.position.set(...center);
  const shell = new THREE.Mesh(SHELL, new THREE.MeshStandardMaterial({ color, transparent: true, opacity, depthWrite: false, roughness: 0.4, metalness: 0.1, side: THREE.DoubleSide }));
  shell.scale.setScalar(r); shell.renderOrder = 3;
  const lines = new THREE.LineSegments(LATLON, new THREE.LineBasicMaterial({ color, transparent: true, opacity: lineOp, depthWrite: false })); lines.scale.setScalar(r); lines.renderOrder = 4;
  if (!dotsOnly) g.add(shell, lines);
  if (pts && pts.length) { const dots = new THREE.InstancedMesh(BALL, new THREE.MeshStandardMaterial({ color: dotC || color, emissive: dotC || color, emissiveIntensity: 0.35, metalness: 0.3, roughness: 0.3 }), pts.length); ballMatrices(dots, pts, dotR); g.add(dots); }
  return g;
}
const missT = (m) => (m < 1e-12 ? 'under 10⁻¹²' : m.toExponential(0));   // the largest distance of a contact point from the sphere, in model units
function sphereFacts(s) {
  const sets = contactSets(s), f = SPH[s.kind];
  const a = ident(s.edge);   // the solid's edge as an exact monomial of the dodecahedron's edge (null if it is not one)
  const C = mul(s.V.reduce((q, v) => add(q, v), [0, 0, 0]), 1 / s.V.length);   // the solid's own center (the corners' mean), not the model's origin: a tetrahedron stood on a face is off-center
  return sets.map((P, i) => {
    const rs = P.map((p) => len(sub(p, C))), r = rs.reduce((x, y) => x + y, 0) / rs.length, miss = Math.max(...rs.map((x) => Math.abs(x - r)));
    const ex = a && mono.add(a, f.fac[i]), claim = ex ? monoV(ex) : s.edge * f.f[i];   // the radius from the exact factor, not from the drawing
    return { r, miss, claim, exact: ex, n: P.length, formula: f.t[i] || ('a × ' + sym(f.fac[i])), P, C };
  });
}
// Which layers carry spheres: S.sphKeys is null (follow the tour, or the first solid of another nest) or the list of layer keys picked; layers that are not drawn are left out.
const threeOf = (L) => !!(L.solid && SPH[L.solid.kind]);
const checkLayers = () => [...LAYERS.values()].filter((L) => !L.overlay && L.key !== 'tetB' && L.g.visible !== false && (threeOf(L) || (L.base0 && L.jointsPts.length)));
function autoLayer(list) {
  const st = S.steps[S.i], solids = list.filter(threeOf); if (S.preset !== 'golden') return solids[0] || list[0];
  return (st && solids.find((L) => L.key === st.key)) || solids.find((L) => L.key === 'dod1') || solids[solids.length - 1] || list[0];
}
function sphereLayers() {
  const list = checkLayers();
  if (S.sphKeys) { const on = list.filter((L) => S.sphKeys.includes(L.key)); if (on.length || !S.sphKeys.length) return on; S.sphKeys = null; }   // none of the picks is drawn any more: follow again
  return list.length ? [autoLayer(list)] : [];
}
function layerFacts(L) {   // a solid's three spheres; spikes (a stellation, the eight small tetrahedra) have the one through their tips
  if (threeOf(L)) return sphereFacts(L.solid);
  const rs = L.jointsPts.map(len), r = rs.reduce((x, y) => x + y, 0) / rs.length, ex = ident(r);
  return [{ r, miss: Math.max(...rs.map((x) => Math.abs(x - r))), claim: ex ? monoV(ex) : r, exact: ex, n: rs.length, P: L.jointsPts, tips: true, C: [0, 0, 0] }, null, null];
}
function pickLayerSphere(key, on) { const now = sphereLayers().map((L) => L.key).filter((k) => k !== key); S.sphKeys = on ? [...now, key] : now; renderSphereSelect(); renderSpheres(); }
// One state for every sphere control: the dock's Spheres, the Sphere checker under Explore, and the bar the closed info card leaves (#barSph and its three).
const TRI = ['sphR', 'sphM', 'sphI'];
const sphereMode = () => (nineSquareFit() ? 'nine' : NESTS[S.preset].fill || S.preset === 'kepler' || S.preset === 'duals' || !checkLayers().length ? '' : 'three');   // what there is to switch here: the Nine Square sphere, a solid's three, or nothing
const spheresOn = () => ({ nine: S.sphN, three: S.sphOn || TRI.some((k) => S[k]) }[sphereMode()] || false);
function setSpheres(on) {   // off remembers which of the three were showing, on brings them back (at first outside and inside)
  if (!sphereMode()) return;
  if (sphereMode() === 'nine') S.sphN = on;
  else { const now = TRI.filter((k) => S[k]); if (now.length) S.sphLast = now; S.sphOn = on; TRI.forEach((k) => { S[k] = on && S.sphLast.includes(k); }); }
  renderSpheres();
}
function syncSpheres() {
  const m = sphereMode(), on = spheresOn();
  TRI.forEach((k) => { $('#' + k).checked = S[k]; $('#barTri [data-sph="' + k + '"]').setAttribute('aria-pressed', String(S[k])); }); $('#sphN').checked = S.sphN;
  $('#spheres').setAttribute('aria-pressed', String(on)); $('#barSph').setAttribute('aria-pressed', String(on));
  const opts = m === 'three' && on; $('#barSph').hidden = !m; $('#barFold').hidden = !opts; $('#barOpts').hidden = !opts || S.barFold;
  $('#barFold').setAttribute('aria-expanded', String(!S.barFold)); $('#barFold').textContent = S.barFold ? '▸' : '▾';
  if (opts) renderBarLayers();
}
let barSig = '';
function renderBarLayers() {   // one tick per layer drawn now, rebuilt only when the list changes so the focus stays put
  const list = checkLayers(), on = sphereLayers(), tour = S.preset === 'golden', box = $('#barLayers'), sig = JSON.stringify([tour, list.map((L) => [L.key, L.label, L.edgeText])]);
  if (sig !== barSig) {
    barSig = sig;
    box.innerHTML = (tour ? '<label class="tog"><input type="checkbox" data-follow><span>Follow the tour</span></label>' : '')
      + list.map((L) => '<label class="tog"' + (threeOf(L) ? '' : ' title="Spikes: the sphere through their tips"') + '><input type="checkbox" data-sl="' + L.key + '"><span class="sw"></span><span>' + esc(L.label) + '</span><small>' + esc(L.edgeText || '') + '</small></label>').join('');
    box.querySelectorAll('[data-sl]').forEach((c) => c.onchange = () => pickLayerSphere(c.dataset.sl, c.checked));
    const f = box.querySelector('[data-follow]'); if (f) f.onchange = () => { S.sphKeys = f.checked ? null : sphereLayers().map((L) => L.key); renderSphereSelect(); renderSpheres(); };
  }
  const f = box.querySelector('[data-follow]'); if (f) f.checked = !S.sphKeys;
  for (const L of list) { const c = box.querySelector('[data-sl="' + L.key + '"]'); c.checked = on.includes(L); c.nextElementSibling.style.background = L.color; }
}
function renderSpheres() { drawSpheres(); syncSpheres(); }
function drawSpheres() {
  sphGroup.clear();
  if (nineSquareFit()) { $('#sphN').checked = S.sphN; $('#sphRuler').checked = S.sphRuler; $('#sphRulerSteps').checked = S.rulerSteps; $('#sphRulerSteps').disabled = !S.sphN || !S.sphRuler; document.querySelectorAll('[data-rl]').forEach((el) => { el.checked = S.rulerLines[el.dataset.rl]; el.disabled = !S.sphN || !S.sphRuler; }); renderNine(); return; }
  if (NESTS[S.preset].fill) { $('#sphOut').innerHTML = '<li>The sphere checker is for the nests. The fill models are about angles and counts.</li>'; $('#stSpheres').textContent = 'nests only'; invalidate(); return; }
  const out = [], LS = sphereLayers();
  if (S.preset === 'kepler') { renderKepler(); return; }
  if (S.preset === 'duals') {
    const a = [...LAYERS.values()].find((x) => x.solid), f = a && sphereFacts(a.solid)[1];
    if (f) { sphGroup.add(sphereViz(f.r, SPHC[1], f.P, f.r * 0.022, 0.09, { center: f.C })); out.push(['Middle sphere, through all ' + f.n * ([...LAYERS.values()].filter((x) => x.solid).length) + ' edge midpoints of both', f.r, f.miss, SPHC[1], f.exact]); }
  } else if (LS.length && TRI.some((k) => S[k])) {
    const on = TRI.map((k) => S[k]), many = LS.length > 1, all = LS.flatMap((L) => layerFacts(L).map((f, i) => f && on[i] && { L, f, i })).filter(Boolean), drawn = [], thin = Math.min(1, Math.sqrt(3 / Math.max(1, all.length)));
    for (const q of all) {   // a sphere several layers share is drawn once; with more than one layer the dots take the layer's color
      const same = drawn.filter((d) => Math.abs(d.f.r - q.f.r) < 1e-9 && dist(d.f.C, q.f.C) < 1e-9); q.same = same[0]; drawn.push(q);
      sphGroup.add(sphereViz(q.f.r, SPHC[q.i], q.f.P, q.L.R * 0.03 * (1 - 0.1 * Math.min(4, same.length)), 0.075 * thin, { lines: 0.5 * thin, dots: many ? tone(q.L.color) : null, dotsOnly: !!q.same, center: q.f.C }));
    }
    const what = ({ f, i }) => (f.tips ? 'Outside: through the ' + f.n + ' tips' : ['Outside: through the ' + f.n + ' corners', 'Middle: touching the ' + f.n + ' edges at their midpoints', 'Inside: touching the ' + f.n + ' faces at their centers'][i]);
    const val = ({ f }) => 'r = ' + (f.formula ? esc(f.formula) + (f.exact ? ' = ' : '') : '') + (f.exact ? '<b>' + esc(eT(f.exact)) + '</b>' : '') + ' ≈ <span class="num">' + fx(inU(f.exact ? f.claim : f.r), 4) + '</span>' + (len(f.C) > 1e-9 ? ' <span class="muted">(about the solid\'s own center, not the model\'s)</span>' : '');
    const dot = (i) => '<span class="rsw" style="border-radius:50%;background:' + SPHC[i] + '"></span>', its = ['corners', 'edges', 'faces'], noTri = LS.filter((L) => !threeOf(L) && (S.sphM || S.sphI));
    $('#sphOut').innerHTML = (many ? LS.map((L) => { const mine = all.filter((q) => q.L === L); return '<li style="--c:' + L.color + '"><b>' + esc(L.label + (L.edgeText ? ' · ' + L.edgeText : '')) + '</b>' + (mine.length ? mine.map((q) => '<br>' + dot(q.i) + what(q) + ', ' + val(q) + (q.same ? ' <span class="muted">(the same sphere as the ' + esc(q.same.L.label.toLowerCase()) + '\'s ' + (q.same.f.tips ? 'tips' : its[q.same.i]) + ')</span>' : '')).join('') : '<br>No middle or inside sphere here: switch on Outside.') + '</li>'; }).join('')
      : all.map((q) => '<li style="--c:' + SPHC[q.i] + '"><b>' + esc(what(q)) + '</b><br>' + val(q) + ' · largest miss <span class="num">' + missT(q.f.miss) + '</span>' + (Math.abs(q.f.claim - q.f.r) < 1e-9 && q.f.exact ? ' · <span class="ok">the drawing matches the exact value</span>' : '') + '</li>').join('') + (threeOf(LS[0]) ? sharedSpheres(LS[0], on) : ''))
      + (noTri.length ? '<li>Spikes have one sphere here, through their tips. The middle and inside spheres are for the solids.</li>' : '');
    $('#stSpheres').textContent = (many ? LS.length + ' layers' : LS[0].label) + ' · ' + all.length + ' on';
    invalidate(); return;
  }
  $('#sphOut').innerHTML = out.map(([t, r, miss, c, ex]) => '<li style="--c:' + c + '"><b>' + esc(t) + '</b><br>r ' + (ex ? '= <b>' + esc(eT(ex)) + '</b> ' : '') + '≈ <span class="num">' + fx(inU(ex ? monoV(ex) : r), 4) + '</span> · largest miss <span class="num">' + missT(miss) + '</span></li>').join('') || '<li>Pick a solid or a layer and switch on a sphere.</li>';
  $('#stSpheres').textContent = out.length ? out.length + ' on' : 'off';
  invalidate();
}
function sharedSpheres(L, on) {
  if (S.preset !== 'golden') return '';
  const facts = sphereFacts(L.solid), lines = [], words = ['corners', 'edges', 'faces'];
  facts.forEach((f, i) => {
    if (!on[i]) return;
    const hits = [];
    for (const M of LAYERS.values()) {
      if (M === L || !M.solid || !SPH[M.solid.kind] || M.overlay) continue;
      sphereFacts(M.solid).forEach((g, j) => { if (dist(g.C, f.C) > 1e-9) return; const q = g.r / f.r, k = Math.round(Math.log(q) / Math.log(PHI)); if (Math.abs(q - Math.pow(PHI, k)) < 1e-9 && Math.abs(k) <= 3) hits.push((k === 0 ? 'the same sphere: ' : pw(k) + ' × this: ') + 'the ' + M.label.toLowerCase() + (M.edgeText && M.edgeText !== '1' ? ' ' + M.edgeText : '') + '\'s ' + words[j]); });
    }
    if (hits.length) lines.push('<li style="--c:' + SPHC[i] + '"><b>' + words[i][0].toUpperCase() + words[i].slice(1) + ' sphere is golden with</b><br>' + hits.slice(0, 6).map(esc).join('<br>') + '</li>');
  });
  return lines.join('');
}
// The Nine Square sphere: on a fill with a 3×3 grid of edges centered on its axis (the cubes 3, 5, 6, 7 and the stars of edge 6, 8, 10, 12, 14),
// the circle x² + y² = 10 of the Nine Square page lies on the grid and the sphere about the center passes through it.
// data/platonic-solids.json (nineSquare.cases) holds the claims; tools/check-solids.py searches every size for the grids and checks each case exactly.
const NINE_URL = 'https://sacred-geometry.github.io/nine-square/';
function nineSquareFit() {   // the Nine Square case for the fill shown now (data nineSquare.cases), or null
  const cases = dv('nineSquare.cases') || [{ model: 'cubes', n: 3, grid: 1, layer: '1/2', radius: '√11/2' }, { model: 'star', f: 6, grid: 1, layer: '0', radius: '√10/2' }];
  if (S.preset === 'fill-cubes') return cases.find((c) => c.model === 'cubes' && c.n === +S.sub['fill-cubes']) || null;
  if (S.preset === 'fill-tetra') return cases.find((c) => c.model === 'star' && c.f === +S.sub['fill-tetra']) || null;
  return null;
}
// The geometry of a case. The grid is 3 × 3 squares of `grid` edges each, centered on the y axis, in the plane y = ±layer (or y = 0).
// Cubes: the grid's lines run along x and z. Star: along the honeycomb's edges (1, 0, ±1)/√2, so the grid is turned 45° to the axes.
// The sphere's points are the model's corners at its radius: half-integer or integer points in the cubes, the honeycomb lattice in the star.
const NINE_C = '#8a3fc6';   // violet: apart from the blue cubes and the red, peach and gold tetrahedra
function nineGeom(c) {
  const g = c.grid || 1, lay = exv(c.layer || '0'), r = exv(c.radius), layers = lay ? [lay, -lay] : [0], P = [];
  if (c.model === 'cubes') {
    const n = c.n, h = n / 2, vals = []; for (let i = 0; i <= n; i++) vals.push(i - h);
    for (const x of vals) for (const y of vals) for (const z of vals) if (Math.abs(Math.hypot(x, y, z) - r) < 1e-9) P.push([x, y, z]);
    return { r, g, rText: c.radius, u: [1, 0, 0], v: [0, 0, 1], layers, P };
  }
  const m = c.f / 2, s = 1 / S2;   // the star's lattice: integer points with i + j + k ≡ m (mod 2), scaled by 1/√2 so the small edge is 1
  for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) for (let k = -m; k <= m; k++) if (((i + j + k + m) % 2 + 2) % 2 === 0 && Math.abs(Math.hypot(i, j, k) * s - r) < 1e-9) P.push([i * s, j * s, k * s]);
  return { r, g, rText: c.radius, u: [s, 0, s], v: [s, 0, -s], layers, P };
}
// The golden ruler of the Nine Square page on a grid (data nineSquare.ruler). On that page the grid side is 2 and the ruler marks are ±1, ±√5, ±3;
// on a grid of g edges a mark m sits m·g/2 edges from the grid's center. The same marks run on the two center lines, the two diagonals
// (√2 times as far out) and the four inner grid lines, in the plane of the grid. Steps: φ² teal (√5 to 3), φ gold (1 to √5), 1 blue (−1 to 1).
// Pure: returns the points and bars in model units; tools/check-solids.py checks the same positions against the model's lattice.
const RULER_MARKS = [-3, -Math.sqrt(5), -1, 1, Math.sqrt(5), 3], RULER_STEPS = ['phi2', 'phi', 'one', 'phi', 'phi2'];
function rulerGeom(G, y) {
  const g = G.g / 2, at = (a, b) => add(add(mul(G.u, a * g), mul(G.v, b * g)), [0, y, 0]), bars = [], marks = [], seen = new Map();
  const lines = [['axes', (L) => [L, 0]], ['axes', (L) => [0, L]], ['diagonals', (L) => [L, L]], ['diagonals', (L) => [L, -L]],
    ['inner', (L) => [1, L]], ['inner', (L) => [-1, L]], ['inner', (L) => [L, 1]], ['inner', (L) => [L, -1]]];
  for (const [kind, f] of lines) {
    if (!S.rulerLines[kind]) continue;
    for (let i = 0; i < 5; i++) bars.push({ kind, step: RULER_STEPS[i], a: at(...f(RULER_MARKS[i])), b: at(...f(RULER_MARKS[i + 1])) });
    for (const m of RULER_MARKS) {
      const q = f(m), key = q.map((x) => x.toFixed(6)).join(','); if (seen.has(key)) continue;
      const mk = { p: at(...q), five: Math.abs(Math.abs(m) - Math.sqrt(5)) < 1e-12 }; seen.set(key, mk); marks.push(mk);
    }
  }
  return { bars, marks, at };
}
const rulerCol = (s) => tone(hiBase({ one: 'rOne', phi: 'rPhi', phi2: 'rPhi2' }[s]));
function drawRuler(G, c) {   // the ruler on every grid of the case, in the sphere group
  const R = dv('nineSquare.ruler'); if (!R) return;
  const k = 0.02 * Math.max(1, G.r / 2), col = rulerCol, ink = tone(darkMode() ? '#e4ebf7' : '#1f2f4d');
  const flat = (color) => new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
  G.layers.forEach((y, li) => {
    const { bars, marks, at } = rulerGeom(G, y), W = { axes: 1.5, diagonals: 1.1, inner: 0.8 };
    for (const s of ['phi2', 'phi', 'one']) for (const kind of ['inner', 'diagonals', 'axes']) {   // axes last, so they sit on top
      const sel = bars.filter((b) => b.step === s && b.kind === kind); if (!sel.length) continue;
      const m = new THREE.InstancedMesh(CYL, flat(col(s)), sel.length); strutMatrices(m, sel.map((b) => [b.a, b.b]), k * W[kind]); m.renderOrder = 7; sphGroup.add(m);
    }
    const small = marks.filter((x) => !x.five), five = marks.filter((x) => x.five);
    const d1 = new THREE.InstancedMesh(BALL, flat(ink), small.length); ballMatrices(d1, small.map((x) => x.p), k * 1.7); d1.renderOrder = 8; sphGroup.add(d1);
    const d2 = new THREE.InstancedMesh(BALL, flat(col('phi')), five.length); ballMatrices(d2, five.map((x) => x.p), k * 2.6); d2.renderOrder = 9; sphGroup.add(d2);
    if (li === 0) for (const m of R.marks) {   // the marks along one center line, in edges from the center
      const d = document.createElement('div'); d.className = 'tag gtag'; d.textContent = rulerMark(m, G.g); d.style.marginTop = '-24px';   // above the line (the renderer owns transform), so the step labels can sit on the bars
      const o = new CSS2DObject(d); o.position.set(...at(exv(m), 0)); o.position.y += 0.07 * Math.max(1, G.r / 2); sphGroup.add(o);
    }
    if (li === 0 && S.rulerSteps) for (const [txt, x, st] of [['1', 0, 'one'], ['φ', (1 + Math.sqrt(5)) / 2, 'phi'], ['φ²', (3 + Math.sqrt(5)) / 2, 'phi2']]) {   // the step between marks, in grid squares: 1, φ, φ² (each Φ times the last)
      const d = document.createElement('div'); d.className = 'tag gtag'; d.textContent = txt; d.style.borderColor = col(st); d.style.borderWidth = '2px';   // on the bar it names, at its middle
      d.title = 'step ' + txt + ' (in grid squares of the Nine Square page)';
      const o = new CSS2DObject(d); o.position.set(...at(x, 0)); o.position.y += 0.07 * Math.max(1, G.r / 2); sphGroup.add(o);
    }
  });
}
const rulerMark = (m, g) => g === 2 ? m : (/^[−-]?1$/.test(m) ? m.replace('1', '1/2') : m + '/2');   // a ruler mark of the Nine Square page, in edges from the grid's center
function rulerReadout(G, c) {
  const R = dv('nineSquare.ruler'); if (!R) return '';
  const g = G.g, unitW = c.model === 'cubes' ? 'edges' : 'small edges', sw = (s) => '<span class="rsw" style="background:' + rulerCol(s) + '"></span>';
  const cuts = R.cuts.map((k) => {
    const L = exv(k.long) * g, Sh = exv(k.short) * g, whole = exv(k.to) - exv(k.from);
    return '<br>' + esc(rulerMark(k.at, g)) + ' cuts ' + esc(rulerMark(k.from, g)) + ' … ' + esc(rulerMark(k.to, g)) + ': ' + esc(k.long) + ' ÷ ' + esc(k.short) + ' = <span class="num">' + fx(L, 4) + '</span> ÷ <span class="num">' + fx(Sh, 4) + '</span> ' + unitW + ' = <span class="num">' + fx(L / Sh, 6) + '</span> = Φ <span class="muted">(' + esc(k.work) + '; whole line ' + fx(whole * g / 2, 4) + ' ' + unitW + ')</span>';
  }).join('');
  const more = (c.grids || []).filter((x) => !(x.grid === g && Math.abs(exv(x.layer) - exv(c.layer || '0')) < 1e-9));
  return '<li style="--c:' + NINE_C + '"><b>The golden ruler on each grid</b><br>Marks ' + R.marks.map((m) => '±' + esc(rulerMark(m, g))).join(', ') + ' ' + unitW + ' from the grid\'s center, on its two center lines, two diagonals and four inner grid lines (the diagonal\'s marks are √2 times as far out, so its √5 mark is where the diagonal meets the circle). Steps: ' + sw('phi2') + ' φ² = <span class="num">' + fx(g * phi * phi, 4) + '</span> ' + sw('phi') + ' φ = <span class="num">' + fx(g * phi, 4) + '</span> ' + sw('one') + ' 1 = <span class="num">' + fx(g, 4) + '</span> ' + unitW + ' (a grid square is ' + g + ' ' + (g === 1 ? esc(unitW.replace(/s$/, '')) : unitW) + '; the diagonal\'s steps are √2 times these). The ruler is symmetric about the center, so only the right-hand half is listed; the left is its mirror image.</li>'
    + '<li style="--c:' + NINE_C + '"><b>The golden cuts on it</b>' + cuts + '<br><span class="muted">Each cut holds on every line of the ruler; on a diagonal both pieces are √2 times as long.</span></li>'
    + '<li style="--c:' + NINE_C + '"><b>The sphere</b><br>' + esc(R.sphere) + (c.model === 'cubes' && c.radius === '√11/2' ? ' So the √11/2 sphere of the cubes carries no golden cut of its own.' : '') + '</li>'
    + (more.length ? '<li style="--c:' + NINE_C + '"><b>More 3 × 3 grids in this model</b><br>' + more.map((x) => (x.grid === 2 ? '2 × 2 blocks' : 'edges') + ', ' + esc(x.layer) + ' from the center, sphere r² = ' + esc(x.radiusSquared)).join('; ') + '. The same ruler fits each (the page draws the grid nearest the center).</li>' : '');
}
function renderNine() {
  sphGroup.clear();
  const c = nineSquareFit(), G = nineGeom(c), r = G.r, rc = G.g * Math.sqrt(10) / 2;
  if (S.sphN) {
    const miss = Math.max(...G.P.map((p) => Math.abs(len(p) - r)));
    sphGroup.add(sphereViz(r, NINE_C, G.P, 0.05 * Math.max(1, r / 2), 0.07));
    // each 3×3 grid of edges and the Nine Square circle on it
    for (const y of G.layers) {
      const pt = (a, b) => add(add(mul(G.u, a * G.g), mul(G.v, b * G.g)), [0, y, 0]), seg = [];
      for (const t of [-1.5, -0.5, 0.5, 1.5]) seg.push(...pt(t, -1.5), ...pt(t, 1.5), ...pt(-1.5, t), ...pt(1.5, t));
      const grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)), new THREE.LineBasicMaterial({ color: '#1d4f8a', transparent: true, opacity: 0.9, depthTest: false }));
      grid.renderOrder = 6; sphGroup.add(grid);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rc, 0.024 * Math.max(1, r / 2), 8, 160), new THREE.MeshStandardMaterial({ color: NINE_C, emissive: '#4a1a7a', emissiveIntensity: 0.5, metalness: 0.3, roughness: 0.35 }));
      ring.rotation.x = Math.PI / 2; ring.position.y = y; sphGroup.add(ring);
    }
    if (S.sphRuler) drawRuler(G, c);
    const unitW = c.model === 'cubes' ? 'edges' : 'small edges', size = c.model === 'cubes' ? c.n + '×' + c.n + '×' + c.n + ' cubes' : 'star tetrahedron of edge ' + c.f;
    const circ = '<a href="' + NINE_URL + '" target="_blank" rel="noopener">Nine Square</a>\'s circle x² + y² = 10 (' + (G.g === 2 ? 'grid side 2, as on that page: each square of the 3 × 3 grid is a block of 2 × 2 ' + unitW + ', so the circle is x² + y² = 10 itself, radius √10' : 'grid side 2 there, 1 here, so its radius is √10/2') + ')';
    const where = c.model === 'cubes'
      ? (G.layers.length > 1 ? 'The middle layer\'s top and bottom faces each hold a 3 × 3 grid of edges' + (c.n > 3 ? ', the middle of a ' + c.n + ' × ' + c.n + ' face' : '') + '. On each lies ' + circ + ', through the 8 corners where the inner grid lines reach the outer square. The center sits ' + esc(c.layer) + ' of an edge from each grid, so the sphere through both circles is √(10/4 + 1/4) = ' + esc(G.rText) + '.'
        : 'The center is a point, and the plane through it is a ' + c.n + ' × ' + c.n + ' grid of edges: a 3 × 3 grid of 2 × 2 blocks. On it lies ' + circ + ', through the 8 corners where the inner grid lines reach the outer square, so the sphere is ' + esc(G.rText) + ' and the circle is its equator.')
      : (G.layers.length > 1 ? 'The center octahedron\'s middle squares are not 3 × 3 grids at this size, but the grids one layer out from them are: 3 × 3 squares of small edges, ' + esc(c.layer) + ' from the center. On each lies ' + circ + ', so the sphere through the circles is √(10/4 + 1/2) = ' + esc(G.rText) + '.'
        : 'The middle square of the center octahedron ' + (G.g === 2 ? 'is a 3 × 3 grid of 2 × 2 blocks of small edges' : c.f === 6 ? 'is a 3 × 3 grid of edges' : 'holds a 3 × 3 grid of edges at its middle') + ', through the center. The sphere meets it in ' + circ + ', through the 8 corners where the inner grid lines reach the outer square: its equator.');
    $('#sphOut').innerHTML = '<li style="--c:' + NINE_C + '"><b>The Nine Square sphere</b><br>r = ' + esc(G.rText) + ' ' + unitW + ' ≈ <span class="num">' + fx(r, 4) + '</span> · largest miss <span class="num">' + missT(miss) + '</span></li>'
      + '<li style="--c:' + NINE_C + '"><b>The circle on each grid</b><br>' + where + '</li>'
      + '<li style="--c:' + NINE_C + '"><b>In 3D</b><br>In the ' + esc(size) + ' it passes through ' + esc(c.on || G.P.length + ' corners') + '.' + (c.model === 'cubes' && G.layers.length > 1 ? ' No sphere about the center can be √10/2 and meet corners here, because the center is the middle of a cube, not a point of a grid.' : '') + '</li>'
      + (S.sphRuler ? rulerReadout(G, c) : '')
      + '<li style="--c:' + NINE_C + '"><b>Other sizes</b><br>' + esc(nineSizes()) + '</li>';
    $('#stSpheres').textContent = 'Nine Square';
  } else {
    $('#sphOut').innerHTML = '<li>Switch on the sphere to see the circle of <a href="' + NINE_URL + '" target="_blank" rel="noopener">Nine Square</a> in this model.</li>';
    $('#stSpheres').textContent = 'off';
  }
  invalidate();
}
function nineSizes() {   // which sizes carry the circle, from the data
  const cs = dv('nineSquare.cases') || [], no = dv('nineSquare.none') || { cubes: [], star: [] };
  const cu = cs.filter((c) => c.model === 'cubes').map((c) => c.n + '×' + c.n + '×' + c.n), st = cs.filter((c) => c.model === 'star').map((c) => c.f);
  return 'The circle shows on the cubes ' + cu.join(', ') + ' and the star tetrahedra of edge ' + st.join(', ') + '. The cubes ' + no.cubes.map((n) => n + '×' + n + '×' + n).join(', ') + ' and the stars of edge ' + no.star.join(' and ') + ' have no 3 × 3 grid of edges centered on their axis.';
}
function renderKepler() {
  const r = keplerRadii();
  r.forEach((rad, i) => {
    const g = sphereViz(rad, i % 2 ? '#3456c9' : '#c99a3c', null, 0, 0.05); sphGroup.add(g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, Math.max(0.0025, rad * 0.006), 8, 128), new THREE.MeshStandardMaterial({ color: '#d4a64a', metalness: 0.5, roughness: 0.3 })); ring.rotation.x = Math.PI / 2; sphGroup.add(ring);
    const div = document.createElement('div'); div.className = 'tag'; div.textContent = KEPLER[i][0];
    const o = new CSS2DObject(div); const a = (-35 + i * 50) * DEG; o.position.set(rad * Math.cos(a), 0, rad * Math.sin(a)); o.userData.rad = rad; sphGroup.add(o); labelObjs.push(o);
  });
  $('#sphOut').innerHTML = '<li>Six spheres for the six planets known in 1596, each touching the faces of the solid outside it and the corners of the solid inside. Zoom in to read the inner planets\' names.</li>';
  $('#stSpheres').textContent = 'Kepler';
  invalidate();
}

// ---------- state ----------
const S = { preset: 'golden', meas: 'icosa', pSize: 100, pDia: 2, sub: { 'two-paths': 'both', duals: 'dodeca', 'five-tetrahedra': 'five', 'golden-rectangles': 'icosa', 'tet-icosa': 'regular', 'fill-cubes': '3', 'fill-tetra': '2', 'fill-dodeca': 'ring', 'fill-icosa': 'ring' }, pull: false, cstruts: false, calone: false, tet: 'one', inner: false, outer: 0, style: 'struts', i: -1, steps: [], playing: false, cuts: false, dimPast: true, sphR: false, sphM: false, sphI: false, sphOn: false, sphLast: ['sphR', 'sphI'], sphN: true, sphRuler: true, rulerLines: { axes: true, diagonals: true, inner: true }, rulerSteps: true, colorEdit: false, sphKeys: null, barFold: false, view: 'free', gold: null, goldCut: 0 };

// golden cuts show at step 2 by themselves, or everywhere once switched on under Look
const cutsOn = () => S.cutsTouched ? S.cuts : (S.preset === 'golden' && S.i >= 0 && S.steps[S.i] && S.steps[S.i].key === 'oct');
// "Cuboctahedron alone" (even edges of the star-tetrahedron fill only): every other layer is held back, the vector equilibrium and its struts stay
const aloneOn = () => !!S.calone && S.preset === 'fill-tetra' && !((+S.sub['fill-tetra'] / 2) % 2);
const aloneHides = (L) => aloneOn() && L.key !== 'ctr' && L.key !== 'ctrStruts';
function applyVisibility() {
  const steps = S.steps, cur = S.i;
  for (const L of LAYERS.values()) {
    if (S.preset !== 'golden') { L.state = S.gold && !L.overlay ? 'dim' : 'on'; L.g.visible = L.overlay ? !!(L.showWhen && L.showWhen()) : !L.userHidden && !aloneHides(L); continue; }
    if (L.overlay) { L.g.visible = !!(L.showWhen && L.showWhen()); L.state = 'on'; continue; }
    const idx = steps.findIndex((s) => s.key === L.key || (L.key === 'tetB' && s.key === 'tet'));
    const inTour = cur < 0 || idx <= cur;
    L.g.visible = inTour && !L.userHidden;
    L.state = S.gold || (cur >= 0 && idx < cur && S.dimPast) ? 'dim' : 'on';   // a Golden tab highlight dims every shell
  }
  for (const L of LAYERS.values()) styleLayer(L);
  for (const L of LAYERS.values()) if (L.tagObjs) L.tagObjs.forEach((o) => { o.visible = L.g.visible && !(o.userData.nest && S.gold); });   // a golden drawing has labels of its own
  if (S.preset === 'golden') { const o = LAYERS.get('oct'); if (cutsOn() && o && o.g.visible) { o.state = 'dim'; styleLayer(o); } }
  for (const L of LAYERS.values()) if (L.overlay && L.g.visible) paintLayer(L);   // last: their contrast is measured against the layers
  $('#cuts').checked = cutsOn();
  renderLayersList(); renderSphereSelect(); renderSpheres(); invalidate(); updatePrintStats();
}

// ---------- tour card ----------
const cutKey = (k, dash) => '<span class="gk' + (dash ? ' dash' : '') + '" style="background:' + hiTone(k) + '"></span>';   // the color a cut's part has now
function sw(c) { return '<span class="sw" style="background:' + c + '"></span>'; }
function tetNote() {
  const a = eT(EX.tetra) + ' ≈ ' + fx(eV(EX.tetra), 3), b = eT(EX.octa) + ' ≈ ' + fx(eV(EX.octa), 3);
  if (S.tet === 'one') return '<p class="note">The eight small tetrahedra on the octahedron\'s faces have edge ' + b + '. A whole tetrahedron around the octahedron has edge ' + a + ', twice the octahedron\'s, because the octahedron\'s corners are its edge midpoints.</p>';
  return '<p class="note always">The star of two and the eight small tetrahedra are the same drawing: the same eight corners and the same struts. Only the measuring differs. The gold line is ' + (S.tet === 'star' ? 'one edge of a big tetrahedron, ' + a + '; counted in small tetrahedra it is two edges of ' + b + '.' : 'one edge of a small tetrahedron, ' + b + '; counted in the star of two it is half an edge of ' + a + '.') + ' The two shades are the two big tetrahedra: each is four of the small ones, on alternate faces, around the octahedron.</p>';
}
function stellNote(s) {
  if (s.title === 'Small stellated dodecahedron') return '<p class="note always">Not a Platonic solid: its faces are pentagrams that cut through each other, one of the four Kepler–Poinsot stars. It is a way across: its 12 tips are the corners of the next icosahedron, a larger Platonic solid.</p>';
  if (s.title === 'Great stellated dodecahedron') return '<p class="note always">Also not Platonic, another Kepler–Poinsot star. It too is a way across: its 20 tips are the corners of the next dodecahedron, a larger Platonic solid.</p>';
  return '';
}
function renderTour() {
  const t = $('#tour');
  if (S.gold && goldAspect()) { t.innerHTML = goldCard(goldAspect()); bindGoldCard(t); return; }
  if (S.preset !== 'golden') { t.innerHTML = presetCard(S.preset); bindChips(); return; }
  const steps = S.steps, n = steps.length;
  if (S.i < 0) {
    t.innerHTML = '<div class="tk">' + sw('#c9a24a') + '<span>The golden nest · ' + n + ' steps</span></div><h2>Nine steps, nested by the golden ratio</h2>'
      + '<p class="val">steps 5 to 9 multiply every length by Φ³ = 2 + √5 <small>≈ 4.236</small></p>'
      + '<p><b>Steps 1 to 5</b> are the five Platonic solids, one inside the next. The golden ratio makes the first fit (the icosahedron\'s corners cut the octahedron\'s edges Φ : 1) and the last (the cube\'s edge is Φ times the dodecahedron\'s). The two between come from edge midpoints and the diagonal of a square.</p>'
      + '<p><b>Steps 5 to 9</b> are one cycle: a dodecahedron, two stellations and an icosahedron, back to a dodecahedron Φ³ times larger.</p>'
      + '<p>Lengths are in units of ' + UNITS[S.meas].what + '. Explore changes the unit and adds cycles in or out.</p>'
      + '<p class="note">The five Platonic solids sit in the order of the printed Nested Platonic Solids model (credited under Make it); the stellations carry the nest on.</p>'
      + '<div class="nav"><button id="replay" title="Play the opening again">↻ Replay</button><button id="start">Start the tour ›</button></div>' + dotsHtml();
    $('#start').onclick = () => go(0); $('#replay').onclick = () => buildIn(); bindDots(); CARD_OPTS = ''; syncNestOpts(); return;
  }
  const s = steps[S.i], num = s.n === 'in' ? 'In ' + (S.i + 1) : 'Step ' + s.n;
  CARD_OPTS = s.tetMode ? tetChips() : '';
  t.innerHTML = '<div class="tk">' + sw(LAYERS.get(s.key).color) + '<span>' + num + ' of ' + (S.inner ? 'in 2 + ' : '') + (n - (S.inner ? 2 : 0)) + ' · the golden nest</span></div>'
    + '<h2>' + esc(s.title) + '</h2><p class="val">' + (s.edge.startsWith('spikes') ? esc(s.edge) : 'edge ' + esc(s.edge)) + ' <small>≈ ' + fx(s.value, 3) + '</small></p>'
    + CARD_OPTS
    + '<p>' + esc(s.text()) + '</p>'
    + (s.key === 'tet' ? tetNote() : '') + stellNote(s)
    + (s.key === 'oct' ? '<p class="note">The ' + cutKey('phi') + 'long part of each edge is Φ times the ' + cutKey('one') + 'short part. Turn this off, or change the colors, under Look.</p>' : '')
    + '<div class="nav"><button id="back" ' + (S.i <= 0 ? '' : '') + '>‹ Back</button><button id="play" aria-pressed="' + S.playing + '" aria-label="' + (S.playing ? 'Pause' : 'Play') + '">' + (S.playing ? '❚❚' : '▶') + '</button><button id="next">' + (S.i >= n - 1 ? 'Show all' : 'Next ›') + '</button></div>' + dotsHtml();
  $('#back').onclick = () => go(S.i - 1); $('#next').onclick = () => go(S.i >= n - 1 ? -1 : S.i + 1); $('#play').onclick = togglePlay;
  bindOpts(t); bindDots(); syncNestOpts();
}
function tetChips() { return '<div class="chips" role="group" aria-label="Tetrahedron">' + [['one', 'One, as printed'], ['star', 'Star of two'], ['eight', 'Eight small']].map(([k, l]) => '<button data-tet="' + k + '" aria-pressed="' + (S.tet === k) + '">' + l + '</button>').join('') + '</div>'; }
// The options of what is drawn (a nest's or fill's chips, the tetrahedron at step 3) show in both panels, the tour card and the sheet under the picked nest,
// so either panel alone is enough; each panel also says where the other panel's settings are.
let CARD_OPTS = '';
function bindOpts(root) {
  root.querySelectorAll('[data-sub]').forEach((b) => b.onclick = () => { const [k, v] = b.dataset.sub.split(':'); S.sub[k] = v; setPreset(k, true); });
  root.querySelectorAll('[data-pull]').forEach((b) => b.onclick = () => { S.pull = b.dataset.pull === '1'; if (S.pull && (+S.sub['fill-tetra'] / 2) % 2) S.sub['fill-tetra'] = '4'; setPreset(S.preset, true); });   // from an edge with an octahedron at the center, go to the first with a vector equilibrium
  root.querySelectorAll('[data-cstruts]').forEach((b) => b.onclick = () => { S.cstruts = b.dataset.cstruts === '1'; setPreset(S.preset, true); });
  root.querySelectorAll('[data-calone]').forEach((b) => b.onclick = () => { S.calone = b.dataset.calone === '1'; setPreset(S.preset, true); });
  root.querySelectorAll('[data-tet]').forEach((b) => b.onclick = () => { S.tet = b.dataset.tet; rebuild(); setHash(); });
}
function syncNestOpts() {
  document.querySelectorAll('#sheet .nestOpts').forEach((el) => el.remove());
  const b = document.querySelector('#nests button[aria-pressed="true"], #fills button[aria-pressed="true"]');
  if (b && CARD_OPTS) { const d = document.createElement('div'); d.className = 'nestOpts'; d.innerHTML = (S.preset === 'golden' ? '<div class="chiplab">Step 3: the tetrahedron</div>' : '') + CARD_OPTS; b.after(d); bindOpts(d); }
  syncHints();
}
function syncHints() {
  const sheetOff = $('#sheet').classList.contains('off'), leftOff = $('#tourBox').hidden;
  let h = $('#tourHint');
  if (!h) { h = document.createElement('p'); h.id = 'tourHint'; h.className = 'hint'; h.innerHTML = 'The unit, layers, sphere checker and look are set in Explore &amp; numbers. <button type="button">Open it</button>'; h.querySelector('button').onclick = () => setSheet(true); $('#tour').appendChild(h); }
  h.hidden = !sheetOff;
  const k = $('#sheetHint'); if (k) k.hidden = !leftOff;
}
function dotsHtml() { return '<div class="dots" role="group" aria-label="Steps">' + S.steps.map((s, i) => '<button data-i="' + i + '" class="' + (i < S.i ? 'past' : '') + '" aria-pressed="' + (i === S.i) + '" title="' + esc(s.title + ' · ' + s.edge) + '">' + (s.n === 'in' ? '·' : s.n) + '</button>').join('') + '</div>'; }
function bindDots() { $('#tour').querySelectorAll('[data-i]').forEach((b) => b.onclick = () => go(+b.dataset.i)); }
function presetCard(name) {
  const N = NESTS[name], sv = S.sub[name];
  const chips = (k, opts) => '<div class="chips" role="group">' + opts.map(([v, l]) => '<button data-sub="' + k + ':' + v + '" aria-pressed="' + (sv === String(v)) + '">' + l + '</button>').join('') + '</div>';
  const rows = (k, list) => list.map(([lab, opts]) => '<div class="chiplab">' + esc(lab) + '</div>' + chips(k, opts)).join('');
  const li = (items) => '<ul class="readout">' + items.map((x) => '<li style="--c:#c9a24a">' + x + '</li>').join('') + '</ul>';
  let val = '', body = '', extra = '', tail = '';
  if (name === 'two-paths') { val = 'spikes of ' + eT(P3(0)) + ' on the icosahedron ' + eT(EX.icosa); extra = chips(name, [['both', 'Both'], ['solids', 'By solids'], ['stellation', 'By stellation']]); body = 'Steps 2 to 4 climb from the icosahedron to the dodecahedron through the octahedron, tetrahedron and cube. A shortcut: three-sided spikes of length ' + eT(P3(0)) + ' on the icosahedron\'s 20 faces, a great stellated dodecahedron, end exactly on the dodecahedron\'s 20 corners.'; }
  if (name === 'tet-icosa') {
    const T = tetIcosaFacts(), x = (v) => fx(v / T.a, 3);
    extra = chips(name, [['regular', 'On one face'], ['inside', 'Inside, on four faces'], ['center', 'Tip at the center'], ['twenty', 'All 20'], ['apart', 'Pulled apart']]);
    if (sv === 'regular') { val = 'base ' + eT(EX.icosa) + ' · tip ' + x(T.over) + ' edges past the center'; body = 'A regular tetrahedron stood on one face of the icosahedron, sharing that triangle. Its tip lands very near the center but not on it: the tetrahedron is ' + x(T.h) + ' edges tall (√(2/3)), and the center is only ' + x(T.rin) + ' edges (Φ²/(2√3)) from the face, so the tip falls ' + x(T.over) + ' edges beyond it.'; }
    else if (sv === 'inside') { const e = S0.tetB.edge / 3; val = 'edge ' + lenT(e) + ' · ' + x(e) + ' of the icosahedron\'s'; body = 'The sphere that touches all 20 faces of an icosahedron touches each at its center. Four of those 20 points are the corners of a regular tetrahedron. Turn on Spheres to see it: it is the icosahedron\'s inside sphere and the tetrahedron\'s outside sphere. The Golden tab has four rows drawn here.'; }
    else if (sv === 'center') { val = 'base ' + eT(EX.icosa) + ' · sloping edges ' + x(T.R) + ' × the base'; body = 'Bring the tip back to the center and the tetrahedron is no longer regular: its three sloping edges are now the icosahedron\'s circumradius, ' + x(T.R) + ' of a base edge (√(10+2√5)/4). It still shares the face, and its tip is the center.'; }
    else if (sv === 'twenty') { val = '20 tetrahedra, one shared tip'; body = 'One on every face. All twenty have their tips at the center, and together they fill the icosahedron with no gap and no overlap: an icosahedron is twenty tetrahedra that share a center point. The twelve struts from the center are their sloping edges, each shared by five of them.'; }
    else { val = 'the same twenty, pulled apart'; body = 'Each one moved straight out along its face\'s normal. All twenty are the same slightly squat tetrahedron; none is regular.'; }
  }
  if (name === 'duals') { const t = { dodeca: ['edges ' + eT(EX.dode) + ' and ' + eT(P3(1)), 'The dodecahedron and its dual icosahedron share a middle sphere, radius ' + eT([2, -2, 0]) + '. Each edge crosses its partner at a right angle, and the icosahedron\'s edge is Φ times the dodecahedron\'s: the dual pair is itself golden.'], cube: ['edges ' + eT(EX.cube) + ' and ' + eT(EX.tetra), 'The cube and its dual octahedron share a middle sphere, radius ' + eT(EX.octa) + '. Each of the 12 cube edges crosses one octahedron edge at its midpoint, at a right angle. The octahedron\'s edge is √2 times the cube\'s, so this pair is not golden.'], tetra: ['edges ' + eT(EX.tetra) + ' and ' + eT(EX.tetra), 'The tetrahedron is its own dual. With its mirror image on one middle sphere it makes the star tetrahedron of step 3. The two edges are equal, so this pair is not golden.'] }[sv]; val = t[0]; body = t[1]; extra = chips(name, [['dodeca', 'Dodecahedron + icosahedron'], ['cube', 'Cube + octahedron'], ['tetra', 'Tetrahedron + mirror']]); }
  if (name === 'five-cubes') { val = 'five cubes of edge ' + eT(EX.cube); body = 'The dodecahedron\'s 20 corners hold five cubes, each turned 72° from the last about a five-fold axis. Every corner belongs to two of them, and every cube edge is a diagonal of one pentagon: each pentagon carries one edge of each cube.'; }
  if (name === 'five-tetrahedra') { val = 'tetrahedra of edge ' + eT(EX.tetra); extra = chips(name, [['five', 'Five'], ['ten', 'Ten']]); body = sv === 'ten' ? 'Both tetrahedra from each of the five cubes: ten in all, two through every corner of the dodecahedron.' : 'One tetrahedron from each of the five cubes. Together they use all 20 corners once and twist one way; their mirror image twists the other.'; }
  if (name === 'golden-rectangles') { val = 'sides ' + eT(EX.icosa) + ' and ' + eT(EX.dode); extra = chips(name, [['icosa', 'Icosahedron'], ['dodeca', 'With the dodecahedron']]); body = 'The icosahedron\'s 12 corners are the corners of three golden rectangles at right angles. Here the short sides are the icosahedron\'s edge, ' + eT(EX.icosa) + ', and the long sides are ' + eT(EX.dode) + ': the dodecahedron\'s edge.' + (S.sub[name] === 'dodeca' ? ' Six of the dodecahedron\'s edges (' + cw('rectEdges', 'gold', 'marked') + ') lie in the rectangles\' planes, each parallel to a long side and the same length. The icosahedron\'s corners are not its corners.' : ''); }
  if (name === 'kepler') { val = 'sphere, cube, sphere, tetrahedron, …'; body = 'In Mysterium Cosmographicum (1596) Johannes Kepler proposed that the five solids, nested with a sphere between each pair, set the spacing of the six planets then known: Saturn, cube, Jupiter, tetrahedron, Mars, dodecahedron, Earth, icosahedron, Venus, octahedron, Mercury. That was his claim; his later laws replaced it. The Numbers tab compares these spheres with the planets\' mean distances.'; }
  if (name === 'fill-cubes') {
    const n = +sv, F = cubeFacts(n), cube = (v) => [v, v + '×' + v + '×' + v];
    const cn = dvf('cubeStacks.n');
    extra = rows(name, [['Odd: the center is a cube, a space', cn.filter((v) => v % 2).map(cube)], ['Even: the center is a point where eight cubes meet', cn.filter((v) => !(v % 2)).map(cube)]]);
    val = n + '³ = ' + F.total + (F.total === 1 ? ' cube' : ' cubes');
    body = (F.odd ? 'Built shell by shell around a cube at the center, like a Rubik\'s cube of ' + n + '×' + n + '×' + n + '. The odd counts ' + cn.filter((v) => v % 2).join(', ') + ' give ' + cn.filter((v) => v % 2).map((v) => v ** 3).join(', ') + ' cubes, and the middle is a space.' : 'Built shell by shell around a point: the eight middle cubes meet there. The even counts ' + cn.filter((v) => !(v % 2)).join(', ') + ' give ' + cn.filter((v) => !(v % 2)).map((v) => v ** 3).join(', ') + ' cubes, and the middle is a point.') + ' A 3×3×3 Rubik\'s cube has a center piece; a 2×2×2 has none.';
    tail = li(['Cubes: ' + n + '³ = ' + F.total, 'Shells: ' + F.cnt.map((c) => c).join(' + ') + ' cubes' + (F.nr > 1 ? ', center first' : ''), 'The next shell out (to ' + (n + 2) + '×' + (n + 2) + '×' + (n + 2) + ') adds ' + F.next + ' cubes']);
  }
  if (name === 'fill-tetra') {
    const serTxt = (k) => (dv('starTetrahedra.series.' + k + '.cubes') || []).slice(0, 3).join(', '), serF = (k) => (dv('starTetrahedra.series.' + k + '.f') || []).slice(0, 3).join(', ');
    const f = +sv, T = tetraFacts(f), ed = (v) => [v, 'edge ' + v];
    const tf = dvf('starTetrahedra.f');
    extra = rows(name, [['Center space: a regular octahedron', tf.filter((v) => (v / 2) % 2).map(ed)]]) + '<div class="chiplab">Center point: a vector equilibrium</div>' + chips(name, tf.filter((v) => !((v / 2) % 2)).map(ed))
      + '<div class="chips" role="group"><button data-pull="' + (!T.odd && S.pull ? 0 : 1) + '" aria-pressed="' + (!T.odd && !!S.pull) + '">Pull back to see the cuboctahedron</button></div>'
      + (T.odd ? '' : '<div class="chips" role="group"><button data-cstruts="' + (S.cstruts ? 0 : 1) + '" aria-pressed="' + !!S.cstruts + '">Struts to the center</button><button data-calone="' + (S.calone ? 0 : 1) + '" aria-pressed="' + !!S.calone + '">Cuboctahedron alone</button></div>');
    val = 'edge ' + f + ' · ' + T.vol + ' small tetrahedra';
    body = 'Two tetrahedra of edge ' + f + ' interlaced make a star tetrahedron. Its eight points are tetrahedra of edge ' + f / 2 + ', ' + (f === 2 ? 'one small tetrahedron each' : 'worth ' + Math.pow(f / 2, 3) + ' small ones each') + ', ' + T.vol + ' in all; the octahedron where the two cross sits between them. ' + (T.odd ? 'The center of the whole falls in the middle of a regular octahedron: a space. This is the series ' + serTxt('odd') + ' and on (edge ' + serF('odd') + ' …).' : 'The center of the whole falls on a lattice point: its twelve nearest neighbors make a cuboctahedron, Buckminster Fuller\'s vector equilibrium, eight tetrahedra and six half-octahedra meeting at the point. It is not a Platonic solid (it has two kinds of face, 8 triangles and 6 squares; it is one of the Archimedean solids), so it is not one of the five. ' + (S.pull ? 'The eight points are pulled back along their corner directions: the octahedron where the two tetrahedra cross stands clear, and the vector equilibrium inside it has its twelve corners at the midpoints of that octahedron\'s edges. ' : 'Pull the points back to see it inside the octahedron where the two tetrahedra cross. ') + (S.cstruts ? 'The twelve ' + cw('ctrStruts', 'purple ') + 'struts run from the center to its corners, each as long as an edge. ' : '') + 'This is the series ' + serTxt('even') + ' and on (edge ' + serF('even') + ' …).');
    if (aloneOn()) body = 'The cuboctahedron on its own, Buckminster Fuller\'s vector equilibrium. It is Archimedean: one of the thirteen Archimedean solids, convex, with regular faces of more than one kind, alike at every corner. It has 12 corners, 8 triangles and 6 squares, and every edge is the same length' + (S.cstruts ? ', the same as each ' + cw('ctrStruts', 'purple ') + 'strut to the center' : '') + '. It is not Platonic and not regular: the five Platonic solids have one kind of face with the same number at every corner, and this one has two kinds of face. In the star fill it is the shape where eight tetrahedra and six half-octahedra meet at the center.';
    tail = li(['One tetrahedron of edge ' + f + ': ' + T.vol + ' = ' + nT(T.T) + ' + ' + nO(T.O) + ', each octahedron worth 4 tetrahedra', 'The star: ' + T.star + ' in all, the eight points (' + T.vol + ') and the shared octahedron of edge ' + f / 2 + ' (' + T.vol / 2 + ': ' + nT(T.Tc) + ' + ' + nO(T.Oc) + ')', 'Lengths here are in small-tetrahedron edges, not the unit chosen under Explore']) + '<p class="fine">Tetrahedra alone do not fill space, and neither do octahedra; together they do.</p>';
  }
  if (name === 'fill-dodeca') {
    const G = dodecaFill(), deg = (r) => (r / DEG).toFixed(3), dc = solidCounts('dodeca'), touch = dv('dodecahedra.touching') ?? dc.F + 1, need = dv('dihedral.cell120.sphericalDihedral') ?? 120;
    extra = chips(name, [['one', 'One'], ['ring', faceWord('dodecahedron') + ' around it'], ['gaps', 'The gaps'], ['close', 'Close one']]);
    if (sv === 'one') { val = 'edge ' + eT(EX.dode) + ' · dihedral angle ' + deg(G.dihedral) + '°'; body = 'One dodecahedron. At each edge two pentagons meet at ' + deg(G.dihedral) + '°. To fill the space around an edge, whole copies have to add up to 360°.'; }
    else if (sv === 'ring') { val = '1 + ' + dc.F + ' = ' + touch + ', no overlap'; body = 'A dodecahedron on each of the ' + dc.F + ' pentagons, sharing the whole face: each is the first one mirrored in that face. The ' + touch + ' overlap nowhere (the largest overlap found between any two is ' + G.worst.toExponential(0) + ', which is rounding). Each touches the first across a whole face; neighbors touch one another only along edges and at corners.'; }
    else if (sv === 'gaps') { val = '3 × ' + deg(G.dihedral) + '° = ' + deg(3 * G.dihedral) + '° · ' + deg(G.gap) + '° short'; body = 'Around each of the ' + dc.E + ' edges the first dodecahedron and the two beside it take 3 × ' + deg(G.dihedral) + '° = ' + deg(3 * G.dihedral) + '°. The last ' + deg(G.gap) + '° stays open as a thin wedge. The ' + cw('gaps', 'red', 'marked') + ' faces are the ' + 2 * dc.E + ' that bound these ' + dc.E + ' gaps; each meets its partner only along the shared edge. Cubes need 4 × 90° = 360°, which is why they fill space and dodecahedra do not.'; }
    else { val = 'overlaps by ' + fx(G.pick.hit * 100, 0) + '%'; body = 'Close a gap by sharing a face with a neighbor beside it: the new one lands ' + fx(G.pick.hit * 100, 0) + '% of its volume inside the next neighbor. Of the ' + G.cand.length + ' places where another dodecahedron could share a whole face with one of the ' + dc.F + ', ' + G.nOver + ' overlap one of the ' + touch + ' and ' + G.nFree + ' overlap none. The gaps stay open either way: a wedge of ' + deg(G.gap) + '° has no room for a dodecahedron\'s ' + deg(G.dihedral) + '° edge.'; }
    tail = '<p class="fine">The 120-cell has 120 dodecahedral cells, three at every edge. Projected radially onto the 3-sphere it becomes a tiling by slightly inflated spherical dodecahedra, whose dihedral angles are ' + need + '°. A flat dodecahedron has ' + deg(G.dihedral) + '°, so three flat copies around an edge leave ' + deg(G.gap) + '° open, and each angle is ' + (need - G.dihedral / DEG).toFixed(3) + '° short of the spherical one. The ' + need + '° is not the 144° angle between cells of the Euclidean 4D polytope.</p>';
  }
  if (name === 'fill-icosa') {
    const G = icosaFill(), ic = solidCounts('icosa'), touchI = dv('icosahedra.touching') ?? ic.F + 1, deg = (r) => (r / DEG).toFixed(3), pct = (x) => fx(x * 100, 1) + '%';
    extra = chips(name, [['one', 'One'], ['ring', faceWord('icosahedron') + ' around it'], ['overlap', 'Where two overlap'], ['gap', 'Two at an edge'], ['more', 'More places']]);
    if (sv === 'one') { val = 'edge ' + eT(EX.icosa) + ' · dihedral angle ' + deg(G.dihedral) + '°'; body = 'One icosahedron. At each edge two triangles meet at ' + deg(G.dihedral) + '°. Copies around an edge close up when their angles add to 360°.'; }
    else if (sv === 'ring') { val = '1 + ' + ic.F + ' = ' + touchI + ' · ' + G.pairs.length + ' overlaps'; body = 'An icosahedron on each of the ' + ic.F + ' triangles, sharing the whole face: each is the first one mirrored in that face. None of the ' + ic.F + ' overlaps the first (largest overlap found ' + G.worst0.toExponential(0) + ', rounding). But neighbors beside each other do: at each of the ' + ic.E + ' edges the two neighbors across the two faces overlap, ' + G.pairs.length + ' pairs in all, each by ' + pct(G.pairs[0].hit) + ' of an icosahedron.'; }
    else if (sv === 'overlap') { val = 'overlap ' + pct(G.pr.hit) + ' of an icosahedron'; body = 'Around one edge the first icosahedron and the two neighbors across its two faces take 3 × ' + deg(G.dihedral) + '° = ' + deg(3 * G.dihedral) + '°, which is ' + deg(G.excess) + '° more than a full turn. The two neighbors share that extra wedge: ' + pct(G.pr.hit) + ' of one icosahedron. This is the other way round from the dodecahedra, where three take 3 × ' + deg(dodecaFill().dihedral) + '° and leave a gap.'; }
    else if (sv === 'gap') { val = '2 × ' + deg(G.dihedral) + '° = ' + deg(2 * G.dihedral) + '° · ' + deg(G.open2) + '° open'; body = 'With only one neighbor, the first icosahedron and it take 2 × ' + deg(G.dihedral) + '° = ' + deg(2 * G.dihedral) + '° around the edge and leave ' + deg(G.open2) + '° open (the ' + cw('gap', 'red', 'marked') + ' faces). One more icosahedron needs ' + deg(G.dihedral) + '° of room and only ' + deg(G.open2) + '° is open, so it overlaps by the other ' + deg(G.dihedral - G.open2) + '°. No whole number of icosahedra adds to 360°, so they do not fill space.'; }
    else { const M = icosaMore(); val = M.nOver + ' of ' + M.n + ' more places overlap'; body = 'Mirror each of the ' + ic.F + ' across its other faces and you reach ' + M.n + ' new places where another icosahedron could share a whole face. ' + M.nOver + ' of them overlap one of the ' + touchI + ' already placed, by ' + M.vals.map((v) => fx(v * 100, 1) + '%').join(', ') + ' of an icosahedron (the largest, ' + fx(M.max * 100, 1) + '%); ' + M.nFree + ' overlap none.'; }
    tail = '<p class="fine">Recomputed from the faces drawn. Overlaps and placements are numerical estimates (floating point, tolerance 1e-9), not exact values.</p>';
  }
  const nc = nineSquareFit();
  if (nc) tail += '<p class="note">At this size the model holds a 3 × 3 grid of ' + (nc.grid === 2 ? '2 × 2 blocks of ' : '') + 'edges centered on its axis, the grid of <a href="' + NINE_URL + '" target="_blank" rel="noopener">Nine Square</a>. ' + (+exv(nc.layer) ? 'Its circle x² + y² = 10 lies on the grids ' + esc(nc.layer) + ' from the center, and the sphere through them is ' + esc(nc.radius) : 'Its circle x² + y² = 10 is the equator of a sphere of radius ' + esc(nc.radius) + ' here') + ' (the Spheres button).</p>';
  const lit = GOLD.aspects.filter((a) => a.nest === name && (!a.sub || a.sub === sv));   // this model's golden rows, a tap away
  if (lit.length) tail = '<div class="chiplab">Golden aspects</div><div class="chips">' + lit.map((a) => '<button data-lit="' + a.id + '">' + esc(a.title) + '</button>').join('') + '</div>' + tail;
  CARD_OPTS = extra;
  return '<div class="tk">' + sw('#c9a24a') + '<span>' + (N.fill ? 'Filling space' : 'Another nest') + '</span></div><h2>' + esc(N.name) + '</h2><p class="val">' + esc(val) + '</p>' + extra + '<p>' + esc(body) + '</p>' + tail + '<div class="nav"><button id="toGolden">‹ The golden nest</button></div>';
}
function bindChips() {
  bindOpts($('#tour'));
  $('#tour').querySelectorAll('[data-lit]').forEach((b) => b.onclick = () => selectGold(b.dataset.lit, 0, { focus: false }));
  const g = $('#toGolden'); if (g) g.onclick = () => setPreset('golden');
  syncNestOpts();
}

// ---------- navigation ----------
let playT = 0;
function go(i, instant, keepGold) {
  if (!keepGold && S.gold) clearGold(false);   // a tour step clears the Golden tab's highlight
  S.i = Math.max(-1, Math.min(S.steps.length - 1, i));
  applyVisibility(); renderTour(); fitTo(S.i >= 0 ? S.steps[S.i].R : maxVisibleR(), instant);
  setHash(S.i >= 0 ? stepHash(S.steps[S.i], S.i) : '');
}
function stepHash(s, i) { return s.n === 'in' ? 'step-in-' + (i + 1) : 'step-' + s.n; }
function togglePlay() {
  S.playing = !S.playing; clearInterval(playT);
  if (S.playing) { if (S.i >= S.steps.length - 1) go(0); playT = setInterval(() => { if (S.i >= S.steps.length - 1) { S.playing = false; clearInterval(playT); renderTour(); return; } go(S.i + 1); }, reduced ? 6000 : 4200); }
  renderTour();
}
function rebuild() {
  const off = !!(S.gold && goldAspect() && goldAspect().inner && !S.inner); if (off) clearGold(false);   // the row needs the cycle that was just switched off
  const key = S.steps[S.i] && S.steps[S.i].key;
  buildNest(); const j = S.steps.findIndex((s) => s.key === key);
  S.i = j >= 0 ? j : Math.min(S.i, S.steps.length - 1); applyVisibility(); renderTour(); renderSphereSelect(); renderNumbers(); drawGold(); renderGolden();
  if (off) setHash(S.i >= 0 ? stepHash(S.steps[S.i], S.i) : '');
  fitTo(S.i >= 0 ? S.steps[S.i].R : maxVisibleR());
}
function setPreset(name, keepSub) {
  if (S.gold) clearGold(false);
  if (name !== S.preset) S.sphKeys = null;
  S.preset = name; S.playing = false; clearInterval(playT);
  if (name === 'golden') { buildNest(); S.i = -1; } else buildPreset(name);
  sphGroup.clear();
  $('#cycleBox').hidden = name !== 'golden';
  document.querySelectorAll('#nests button, #fills button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.n === name)));
  $('#stNest').textContent = NESTS[name].fill ? NESTS.golden.name : NESTS[name].name; $('#stFill').textContent = NESTS[name].fill ? NESTS[name].name : '';
  applyVisibility(); renderTour(); renderSphereSelect(); fitTo(maxVisibleR());
  setHash(name === 'golden' ? '' : name);
}
function maxVisibleR() { let r = 0.5; for (const L of LAYERS.values()) if (L.g.visible && !L.overlay) r = Math.max(r, L.R); if (S.preset === 'kepler') r = 1; return r; }
let hashLock = false, hashRoute = '';
const SUB_DEFAULT = { ...S.sub }, LOOKS = ['struts', 'glass', 'solid'];
// The hash is a route (nest, step-n, make, golden-id: the old links) plus optional settings joined by &: unit=<UNITS key>, look=struts|glass|solid, out=0|1|2 (cycles further out), in=1 (cycle further in), tet=one|star|eight, opt=<the picked option of the nest or fill>, pull=1 (star tetrahedra: the points pulled back from the vector equilibrium). Only settings that differ from the defaults are written.
function hashParams() {
  const p = [];
  if (S.meas !== 'icosa') p.push('unit=' + S.meas);
  if (S.style !== 'struts') p.push('look=' + S.style);
  if (S.preset === 'golden') { if (S.outer) p.push('out=' + S.outer); if (S.inner) p.push('in=1'); if (S.tet !== 'one') p.push('tet=' + S.tet); }
  else if (S.sub[S.preset] !== undefined && S.sub[S.preset] !== SUB_DEFAULT[S.preset]) p.push('opt=' + S.sub[S.preset]);
  if (S.preset === 'fill-tetra' && S.pull && (+S.sub['fill-tetra'] / 2) % 2 === 0) p.push('pull=1');
  if (S.preset === 'fill-tetra' && (+S.sub['fill-tetra'] / 2) % 2 === 0) { if (S.cstruts) p.push('cstruts=1'); if (S.calone) p.push('calone=1'); }
  return p;
}
function setHash(route) {
  if (route !== undefined) hashRoute = route;
  const h = [hashRoute, ...hashParams()].filter(Boolean).join('&');
  hashLock = true; try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (e) {} hashLock = false;
}
function refreshView() {
  if (S.preset === 'golden') rebuild(); else { buildPreset(S.preset); applyVisibility(); renderTour(); renderSphereSelect(); }
  renderNumbers(); renderGolden(); if ($('#pane-make').innerHTML) renderMake();
}
function applyParams(parts) {   // settings from the hash; a value that is not valid is ignored
  const q = {}; for (const t of parts) { const i = t.indexOf('='); q[t.slice(0, i)] = t.slice(i + 1); }
  let dirty = false;
  if (q.unit && Object.hasOwn(UNITS, q.unit) && q.unit !== S.meas) { S.meas = q.unit; S.size = null; applyUnitLabels(); dirty = true; }
  if (q.look && LOOKS.includes(q.look) && q.look !== S.style) setStyle(q.look);
  if (q.out !== undefined && ['0', '1', '2'].includes(q.out) && +q.out !== S.outer) { S.outer = +q.out; $('#outer').value = q.out; dirty = true; }
  if (q.in !== undefined && (q.in === '1') !== S.inner) { S.inner = q.in === '1'; $('#inner').checked = S.inner; dirty = true; }
  if (q.pull !== undefined && (q.pull === '1') !== S.pull) { S.pull = q.pull === '1'; dirty = true; }
  if (q.tet && ['one', 'star', 'eight'].includes(q.tet) && q.tet !== S.tet) { S.tet = q.tet; dirty = true; }
  if (q.cstruts !== undefined && (q.cstruts === '1') !== S.cstruts) { S.cstruts = q.cstruts === '1'; dirty = true; }
  if (q.calone !== undefined && (q.calone === '1') !== S.calone) { S.calone = q.calone === '1'; dirty = true; }
  return { dirty, opt: q.opt };
}
function fromHash() {
  const parts = location.hash.slice(1).split('&'), h0 = parts.filter((t) => !t.includes('=')).join('');
  const P = applyParams(parts.filter((t) => t.includes('=')));
  if (Object.hasOwn(NESTS, h0) && h0 !== 'golden') {
    setPreset(h0, true);
    if (P.opt !== undefined && P.opt !== S.sub[h0] && document.querySelector('[data-sub="' + CSS.escape(h0 + ':' + P.opt) + '"]')) { S.sub[h0] = P.opt; setPreset(h0, true); }   // only an option the page offers
    if (P.dirty) refreshView(); return;
  }
  if (S.preset !== 'golden') setPreset('golden');
  if (P.dirty) refreshView();
  const m = /^step-(in-)?(\d+)$/.exec(h0);
  if (m) {
    const n = +m[2];
    if (m[1]) { if (!S.inner) { S.inner = true; $('#inner').checked = true; buildNest(); } go(n - 1, true); return; }
    if (n > 9 + 4 * S.outer) { S.outer = n > 13 ? 2 : 1; $('#outer').value = String(S.outer); buildNest(); }
    const j = S.steps.findIndex((s) => s.n === n); if (j >= 0) go(j, true);
  } else if (h0 === 'make') { setSheet(true); setTab('make'); }
  else if (h0 === 'golden' || h0.startsWith('golden-')) { setSheet(true); setTab('golden'); const id = h0.slice(7); if (GOLD.aspects.some((a) => a.id === id)) selectGold(id, 0, { force: true, focus: false }); }
}

// ---------- camera (the tween, fit and panel offsets are in viewer3d.js) ----------
const VIEW_DIRS = { free: [0.62, 0.42, 0.98], pent: [0, PHI, 1], tri: [1, 1, 1], sq: [1, 0, 0.0001] };
function setView(v) {
  document.querySelectorAll('#views button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v && v !== 'fit')));
  const R = S.preset === 'golden' && S.i >= 0 ? S.steps[S.i].R : maxVisibleR();
  if (v === 'fit') { fitTo(R); return; }
  S.view = v; if (v !== 'free') { S.spinWas = controls.autoRotate; setSpin(false); }
  fitTo(R, false, VIEW_DIRS[v]);
}

// ---------- opening: the shells appear from the inside out ----------
let anim = null;
function buildIn() {
  if (reduced || S.preset !== 'golden') return;
  const keys = S.steps.map((s) => s.key); anim = { s: performance.now(), keys };
  for (const L of LAYERS.values()) if (!L.overlay) L.g.scale.setScalar(0.001);
}
function stepAnim(now) {
  const per = 260, t = now - anim.s;
  anim.keys.forEach((k, i) => { const L = LAYERS.get(k), u = Math.min(1, Math.max(0, (t - i * per) / 520)), e = 1 - Math.pow(1 - u, 3); if (L) L.g.scale.setScalar(Math.max(0.001, e)); if (k === 'tet' && LAYERS.get('tetB')) LAYERS.get('tetB').g.scale.setScalar(Math.max(0.001, e)); });
  if (t > anim.keys.length * per + 600) { for (const L of LAYERS.values()) L.g.scale.setScalar(1); anim = null; }
  return true;
}

// ---------- sheet: explore ----------
function renderNests() {
  const list = (fill) => Object.entries(NESTS).filter(([, n]) => !!n.fill === fill).map(([k, n]) => '<button data-n="' + k + '" aria-pressed="' + (S.preset === k) + '">' + esc(n.name) + '<small>' + esc(n.sub) + '</small></button>').join('');
  $('#nests').innerHTML = list(false); $('#fills').innerHTML = list(true);
  document.querySelectorAll('#nests button, #fills button').forEach((b) => b.onclick = () => setPreset(b.dataset.n));
}
// The rows are rebuilt only when the layers (or Customize colors) change, so an open color picker and the focus survive a redraw.
let rowsSig = '', rowPick = new Map();
function renderLayersList() {
  const list = [...LAYERS.values()].filter((L) => !L.overlay && L.key !== 'tetB');
  $('#stLayers').textContent = list.filter((L) => L.g.visible).length + ' of ' + list.length + ' shown';
  $('#colorEdit').setAttribute('aria-pressed', String(S.colorEdit)); $('#colorEdit').textContent = S.colorEdit ? 'Done with colors' : 'Customize colors'; $('#colorNote').hidden = !S.colorEdit;
  const rows = S.colorEdit ? [...LAYERS.values()].filter((L) => !L.overlay) : list, sig = JSON.stringify([S.preset, S.colorEdit, rows.map((L) => [L.key, L.label, L.edgeText, aloneHides(L)])]);
  if (sig !== rowsSig) { rowsSig = sig; buildLayerRows(rows); }
  for (const L of rows) {
    const c = $('#layers').querySelector('[data-l="' + L.key + '"]'); if (c) c.checked = !(L.userHidden || aloneHides(L));
    const s = $('#layers').querySelector('[data-sw="' + L.key + '"]'); if (s) s.style.background = L.color;
    const p = rowPick.get(L.key); if (p) { if (p.pick.get() !== L.color) p.pick.set(L.color); p.reset.classList.toggle('none', L.color === L.base); }
  }
  $('#colorReset').hidden = !S.colorEdit || !rows.some((L) => L.color !== L.base);
}
function buildLayerRows(rows) {
  const box = $('#layers'); rowPick = new Map();
  const tick = (L) => '<input type="checkbox" data-l="' + L.key + '"' + (aloneHides(L) ? ' disabled' : '');
  if (S.colorEdit) {
    box.innerHTML = '';
    for (const L of rows) {
      const name = L.key === 'tetB' && S.preset === 'golden' ? L.label + ', second shade' : L.label, d = document.createElement('div'); d.className = 'crow';
      d.innerHTML = (L.key === 'tetB' ? '<span class="nocheck"></span>' : tick(L) + ' aria-label="Show ' + esc(name) + '">') + '<span class="cname">' + esc(name) + (L.edgeText ? ' <span class="fine">' + esc((L.stell ? 'spikes ' : '') + L.edgeText) + '</span>' : '') + '</span>';
      rowPick.set(L.key, pickRow(d, name + ' color', L.color, (v) => setLayerColor(L.key, v)));
      box.appendChild(d);
    }
  } else box.innerHTML = rows.map((L) => '<label class="tog">' + tick(L) + '><span class="sw" data-sw="' + L.key + '"></span><span>' + esc(L.label) + '</span><small>' + (L.edgeText ? esc((L.stell ? 'spikes ' : '') + L.edgeText) : '') + '</small></label>').join('');
  box.querySelectorAll('input[data-l]').forEach((c) => c.onchange = () => { const L = LAYERS.get(c.dataset.l); L.userHidden = !c.checked; if (c.dataset.l === 'ctrStruts') S.cstruts = c.checked; const B = LAYERS.get('tetB'); if (c.dataset.l === 'tet' && B) B.userHidden = L.userHidden; applyVisibility(); });
}
// A row of the color picker: the swatch and hex box of js/color-picker.js, and a reset that shows once the color is your own. set(hex) stores a pick, set(null) drops it.
function pickRow(row, label, value, set) {
  const pick = colorField({ label, value, onInput: (v) => { set(v); recolorSoon(); }, onCommit: (v) => { set(v); recolored(); } });
  const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'creset none'; reset.textContent = '↺'; reset.title = 'Back to the default color'; reset.setAttribute('aria-label', 'Reset: ' + label);
  reset.onclick = () => { set(null); recolored(); row.querySelector('.color-in input').focus({ preventScroll: true }); };
  row.append(pick.el, reset); return { pick, reset };
}
function setLayerColor(key, hex) { const L = LAYERS.get(key), id = S.preset + '/' + key; if (!L) return; if (hex && hex !== L.base) CUST.layers[id] = hex; else delete CUST.layers[id]; L.color = ownColor(key) || L.base; }
function setHiColor(k, hex) { delete CUST.hi[k]; if (hex && hex !== hiBase(k)) CUST.hi[k] = hex; }
let recT = 0;
const recolorSoon = () => { if (!recT) recT = requestAnimationFrame(() => { recT = 0; recolor(); }); };   // while a color is dragged: once a frame
function recolor() {   // everything on the model that takes a color
  for (const pass of [false, true]) for (const L of LAYERS.values()) if (!!L.overlay === pass) paintLayer(L);   // layers first: a highlight is measured against them
  if (S.gold) drawGold();
  if (nineSquareFit() && S.sphN && S.sphRuler) renderNine(); else if (sphereMode() === 'three' && spheresOn()) renderSpheres();   // the dots and the list's swatches
  renderLayersList(); syncHiColors(); invalidate();
}
function recolored() { saveColors(); recolor(); renderTour(); renderGolden(); if ($('#pane-make').innerHTML) renderMake(); }   // a settled pick: kept, and the cards and nets follow
// Look: the highlight colors
const hiPick = new Map();
function renderHiColors() {
  const box = $('#hiColors'), group = (t, keys) => { const l = document.createElement('div'); l.className = 'chiplab'; l.textContent = t; box.appendChild(l);
    for (const k of keys) { const d = document.createElement('div'); d.className = 'crow'; d.innerHTML = '<span class="cname"><b>' + HI[k].sym + '</b>' + esc(HI[k].name) + '</span>'; hiPick.set(k, pickRow(d, (HI[k].ruler ? 'Golden ruler, ' : 'Golden cuts, ') + HI[k].sym + ' ' + HI[k].name + ' color', hiBase(k), (v) => setHiColor(k, v))); box.appendChild(d); } };
  box.innerHTML = '<h3>Highlight colors</h3><p class="fine">Kept in this browser and used by every row and cut in the Golden tab, the golden cuts above and the golden ruler. Φ² and Φ³ follow Φ until you give them their own.</p>';
  group('Golden cuts (Golden tab)', ['phi', 'phi2', 'phi3', 'one', 'ring', 'extra']);
  if (dv('nineSquare.ruler')) group('Golden ruler steps (Sphere checker)', ['rOne', 'rPhi', 'rPhi2']);
  const b = document.createElement('div'); b.className = 'cbar'; b.innerHTML = '<button type="button" id="hiReset" hidden>Reset the highlight colors</button>'; box.appendChild(b);
  $('#hiReset').onclick = () => { CUST.hi = {}; recolored(); }; syncHiColors();
}
function syncHiColors() { for (const [k, p] of hiPick) { const v = hiBase(k); if (p.pick.get() !== v) p.pick.set(v); p.reset.classList.toggle('none', !CUST.hi[k]); } if ($('#hiReset')) $('#hiReset').hidden = !Object.keys(CUST.hi).length; }
function renderSphereSelect() {
  // Solids drawn now come first; picking one that is not drawn brings it in (its tour step, or its layer switched back on), so a sphere never shows round a solid you cannot see.
  const list = [...LAYERS.values()].filter((L) => L.solid && SPH[L.solid.kind] && !L.overlay && L.key !== 'tetB');
  const stepOf = (L) => { const j = S.preset === 'golden' ? S.steps.findIndex((s) => s.key === L.key) : -1; return j >= 0 ? S.steps[j] : null; };
  const opt = (L) => { const st = stepOf(L); return '<option value="' + L.key + '">' + esc(L.label + (L.edgeText ? ' · ' + L.edgeText : '') + (st && !L.g.visible ? ' (step ' + st.n + ')' : '')) + '</option>'; };
  const shown = list.filter((L) => L.g.visible), hidden = list.filter((L) => !L.g.visible);
  $('#sphSolid').innerHTML = (S.preset === 'golden' ? '<option value="auto">Follow the tour</option>' : '')
    + (hidden.length ? '<optgroup label="Drawn now">' + shown.map(opt).join('') + '</optgroup><optgroup label="' + (S.preset === 'golden' ? 'Other steps: picking one goes there' : 'Switched off: picking one shows it') + '">' + hidden.map(opt).join('') + '</optgroup>' : shown.map(opt).join(''));
  const on = sphereLayers(), one = !S.sphKeys && S.preset === 'golden' ? 'auto' : on.length === 1 && threeOf(on[0]) ? on[0].key : 'many';
  if (one === 'many') $('#sphSolid').insertAdjacentHTML('afterbegin', '<option value="many">' + (!list.length ? 'No solid to check here' : on.length === 1 ? esc(on[0].label) + ' (tips)' : on.length ? on.length + ' layers, picked on the list' : 'No layer picked') + '</option>');   // picked on the closed info card's list
  $('#sphSolid').value = one;
  const nine = !!nineSquareFit();
  $('#sec-spheres').hidden = S.preset === 'kepler' || (!!NESTS[S.preset].fill && !nine);
  $('#sphSolidRow').hidden = nine; $('#sphNRow').hidden = !nine; $('#sphRulerRow').hidden = !nine; $('#sphRulerLines').hidden = !nine; document.querySelectorAll('.sphTri').forEach((el) => { el.hidden = nine; });
}
function pickSphereSolid(key) {
  if (key === 'many') return;
  const L = LAYERS.get(key);
  if (key !== 'auto' && L && !L.g.visible) {
    const j = S.preset === 'golden' ? S.steps.findIndex((s) => s.key === key) : -1;
    L.userHidden = false; if (key === 'tet' && LAYERS.get('tetB')) LAYERS.get('tetB').userHidden = false;
    if (j >= 0 && j > S.i && S.i >= 0) { S.sphKeys = [key]; go(j); return; } S.sphKeys = [key]; applyVisibility(); renderLayersList(); fitTo(maxVisibleR());
  } else S.sphKeys = key === 'auto' ? null : [key];
  renderSphereSelect(); renderSpheres();
}

// ---------- numbers ----------
function dihedralOf(s) { const [a, b] = s.E[0], fs = s.F.filter((f) => f.idx.includes(a) && f.idx.includes(b)); return Math.PI - Math.acos(dot(fs[0].n, fs[1].n)); }
function renderNumbers() {
  const rows = [
    ['1', 'Icosahedron', EX.icosa, 'its corners cut the octahedron\'s edges Φ : 1'],
    ['2', 'Octahedron', EX.octa, 'its corners: the tetrahedron\'s edge midpoints, the cube\'s face centers'],
    ['3', 'Tetrahedron, one or star', EX.tetra, 'its edges: diagonals of the cube\'s faces'],
    ['3', 'Eight small tetrahedra', EX.octa, 'on the octahedron\'s faces; their tips: the cube\'s corners. The same picture as the star of two'],
    ['4', 'Cube', EX.cube, 'its edges: diagonals of the dodecahedron\'s pentagons'],
    ['5', 'Dodecahedron', EX.dode, 'the cube\'s corners are eight of its twenty'],
    ['6', 'Small stellated dodecahedron', P3(1), 'golden-triangle spikes on the 12 pentagons', true],
    ['7', 'Icosahedron', P3(2), 'corners at the 12 spike tips'],
    ['8', 'Great stellated dodecahedron', P3(3), 'golden-triangle spikes on the 20 triangles', true],
    ['9', 'Dodecahedron', P3(3), 'corners at the 20 spike tips'],
  ];
  const tips = stellCycle(0), meas = [S0.icosa.edge, S0.octa.edge, S0.tetA.edge, S0.octa.edge, S0.cube.edge, S0.dode.edge, dist(...spikes(S0.dode, PHI).segs[0]), tips.ico.edge, dist(...tips.gsd.segs[0]), tips.d2.edge];
  const tipOk = tips.ssd.tips.every((t) => tips.ico.V.some((v) => dist(t, v) < 1e-9)) && tips.gsd.tips.every((t) => tips.d2.V.some((v) => dist(t, v) < 1e-9));
  const sc = spikes(S0.icosa, 1).tips.every((t) => BASE.dode.some((v) => dist(t, v) < 1e-9));
  let worst = 0; rows.forEach((r, i) => { worst = Math.max(worst, Math.abs(meas[i] - monoV(r[2]))); });
  const sph = [['Icosahedron ' + eT(EX.icosa), S0.icosa], ['Octahedron ' + eT(EX.octa), S0.octa], ['Tetrahedron ' + eT(EX.tetra), S0.tetA], ['Cube ' + eT(EX.cube), S0.cube], ['Dodecahedron ' + eT(EX.dode), S0.dode], ['Icosahedron ' + eT(P3(2)), tips.ico], ['Dodecahedron ' + eT(P3(3)), tips.d2]];
  const kr = keplerRadii(), rd = (e) => eT(e) + ' ≈ ' + fx(eV(e), 3);
  const di = [['Tetrahedron', 'tetra'], ['Cube', 'cube'], ['Octahedron', 'octa'], ['Dodecahedron', 'dodeca'], ['Icosahedron', 'icosa']].map(([n, key]) => { const t = DIH[key] / DEG, k = Math.floor(360 / t + 1e-9), left = 360 - k * t; return [n, t, k, left]; });
  const dT = di[0][1], dO = di[2][1], cyc = dvf('cycle');
  const cubeRows = (dv('cubeStacks.n') || []).map((n) => cubeFacts(n)), tetRows = (dv('starTetrahedra.f') || []).map((f) => tetraFacts(f)), ser = dv('starTetrahedra.series'), sj = (a) => a.join(', ');
  $('#pane-numbers').innerHTML =
    '<h2>The nine steps</h2><p class="fine">Lengths in units of ' + esc(UNITS[S.meas].what) + ' (change it under Explore). For a stellation, the length of a spike\'s side.</p>'
    + '<div class="scroll"><table><thead><tr><th>#</th><th>Solid</th><th>Edge</th><th class="num">≈</th></tr></thead><tbody>' + rows.map((r) => '<tr><td>' + r[0] + '</td><td>' + esc(r[1]) + '<br><span class="fine">' + esc(r[3]) + '</span></td><td>' + (r[4] ? 'spikes ' : '') + esc(eT(r[2])) + '</td><td class="num">' + fx(eV(r[2]), 4) + '</td></tr>').join('') + '</tbody></table></div>'
    + '<p class="box"><span class="ok">✓ Recomputed here</span> from the coordinates drawn: every edge within <span class="num">' + worst.toExponential(0) + '</span>; the spike tips land on the next solid\'s corners: ' + (tipOk ? '<span class="ok">yes</span>' : 'no') + '; spikes of ' + eT(P3(0)) + ' on the icosahedron ' + eT(EX.icosa) + ' reach the dodecahedron\'s corners: ' + (sc ? '<span class="ok">yes</span>' : 'no') + '. tools/check-solids.py checks the same claims in exact arithmetic (SymPy).</p>'
    + '<h3>The cycle</h3><p>Steps 5 to 9 take the dodecahedron ' + esc(eT(EX.dode)) + ' to the dodecahedron ' + esc(eT(P3(3))) + ', and the first icosahedron ' + esc(eT(EX.icosa)) + ' to the icosahedron ' + esc(eT(P3(2))) + '. Each round multiplies every length by ' + esc(cyc.length) + ' (' + esc(cyc.note) + ' ≈ ' + fx(PHI ** 3, 3) + '), every area by ' + esc(cyc.area) + ' and every volume by ' + esc(cyc.volume) + '.</p>'
    + '<div class="box"><b>Φ and φ.</b> Phi is the 21st letter of the Greek alphabet. Here capital Φ = (1 + √5)/2 ≈ 1.618 is the golden ratio, and small φ = 1/Φ = Φ − 1 ≈ 0.618. Powers step by adding: Φ² = Φ + 1, Φ³ = 2Φ + 1.</div>'
    + '<h2>Terms</h2><ul class="plain terms">' + ['Stellated dodecahedron: a star whose faces are pentagrams that cut through one another. It looks like a solid with a pyramid ("spike") on each face: the small one like 12 spikes on a dodecahedron, the great one like 20 spikes on an icosahedron.', 'Midsphere: the sphere that touches every edge of a solid; on the Platonic solids it does so at the midpoints.', 'Vector equilibrium: the cuboctahedron, whose center-to-corner distance equals its edge, so twelve equal vectors balance.', 'Nine Square sphere: the sphere that contains the Nine Square circle of a fill holding a centered 3 × 3 grid of edges (see the Sphere checker).'].map((x) => { const i = x.indexOf(':'); return '<li><b>' + esc(x.slice(0, i)) + '</b>' + esc(x.slice(i)) + '</li>'; }).join('') + '</ul>'
    + '<h2>Spheres</h2><p class="fine">The sphere through a solid\'s corners, the one touching its edges at their midpoints, and the one touching its faces at their centers. Radii for the edge shown, in the same unit.</p>'
    + '<div class="scroll"><table><thead><tr><th>Solid</th><th class="num">Corners</th><th class="num">Edges</th><th class="num">Faces</th></tr></thead><tbody>' + sph.map(([n, s]) => { const f = sphereFacts(s); return '<tr><td>' + esc(n) + '</td>' + f.map((x) => '<td class="num">' + fx(inU(x.r), 4) + '</td>').join('') + '</tr>'; }).join('') + '</tbody></table></div>'
    + '<p class="fine">' + Object.values(SPH).map((v) => v.name + ': ' + v.t.map((t, i) => /√\(/.test(t) ? t + ' = a' + sym(v.fac[i]).replace(/^1(?=\/)/, '') : t).join(', ')).map(esc).join(' · ') + '</p>'
    + '<h3>Spheres that coincide or step by Φ</h3><ul class="plain">'
    + ['One sphere passes through the corners of the tetrahedron, the cube and the dodecahedron: radius ' + rd([1, -2, 1]) + '.', 'One sphere passes through the octahedron\'s corners, touches the tetrahedron\'s edges and touches the cube\'s faces: radius ' + rd([1, -2, 0]) + '.', 'One sphere touches the faces of the icosahedron, the octahedron and the tetrahedron: radius ' + rd([1, -2, -1]) + '. Eight of the icosahedron\'s faces lie in the octahedron\'s face planes, and four of the octahedron\'s in the tetrahedron\'s.', 'The icosahedron\'s edge sphere has radius ' + rd([0, -2, 0]) + '. Times Φ it is the octahedron\'s corner sphere (' + eT([1, -2, 0]) + '); times Φ² the dodecahedron\'s edge sphere (' + eT([2, -2, 0]) + ').', 'Each sphere of the second cycle is Φ³ times its partner in the first.'].map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>'
    + '<h2>Filling space</h2><p class="fine">Around an edge, copies of a solid close up when their dihedral angles add to 360°. ' + (DATA ? 'Angles from the exact cosines in data/platonic-solids.json.' : 'Measured from the faces drawn.') + '</p>'
    + '<div class="scroll"><table><thead><tr><th>Solid</th><th class="num">Dihedral</th><th>Around an edge</th></tr></thead><tbody>' + di.map(([n, t, k, left]) => '<tr><td>' + n + '</td><td class="num">' + t.toFixed(3) + '°</td><td>' + (left < 1e-6 ? k + ' fit exactly' : k + ' leave ' + left.toFixed(3) + '°') + '</td></tr>').join('') + '</tbody></table></div>'
    + '<p>Only the cube closes up on its own. A tetrahedron\'s and an octahedron\'s angles add to ' + (dT + dO).toFixed(3) + '°, so two of each close up around an edge: tetrahedra and octahedra together fill space.</p>'
    + '<p>An icosahedron\'s ' + di[4][1].toFixed(3) + '° is too wide for three around an edge and too narrow for two to close it: two leave ' + di[4][3].toFixed(3) + '° open, three overshoot by ' + (3 * di[4][1] - 360).toFixed(3) + '°, so copies sharing faces overlap. The Filling space nests show it for dodecahedra and icosahedra.</p>'
    + '<h3>Cubes</h3><div class="scroll"><table><thead><tr><th class="num">n</th><th class="num">Cubes n³</th><th>The center</th></tr></thead><tbody>' + cubeRows.map((c) => '<tr><td class="num">' + c.n + '</td><td class="num">' + c.total + '</td><td>' + (c.odd ? 'a cube (a space)' : 'a point') + '</td></tr>').join('') + '</tbody></table></div>'
    + '<h3>Star tetrahedra</h3><p class="fine">Edge f in small-tetrahedron edges. A tetrahedron of edge f is worth f³ small ones, and so are the eight points of the star.</p>'
    + '<div class="scroll"><table><thead><tr><th class="num">f</th><th class="num">f³</th><th class="num">Tetra</th><th class="num">Octa</th><th>The center</th></tr></thead><tbody>' + tetRows.map((t) => '<tr><td class="num">' + t.f + '</td><td class="num">' + t.vol + '</td><td class="num">' + t.T + '</td><td class="num">' + t.O + '</td><td>' + (t.odd ? 'regular octahedron' : 'vector equilibrium') + '</td></tr>').join('') + '</tbody></table></div>'
    + (ser ? '<p>Center space (a regular octahedron): ' + sj(ser.odd.cubes) + ' … for edge ' + sj(ser.odd.f) + '. Center point (a vector equilibrium): ' + sj(ser.even.cubes) + ' … for edge ' + sj(ser.even.f) + '. Doubling the edge, ' + sj(ser.doubling.f) + ', gives ' + sj(ser.doubling.cubes) + ': the first has a space at its center, the rest a point.</p>' : '<p class="fine">The series need data/platonic-solids.json.</p>')
    + '<h2>Kepler\'s nest and the planets</h2><p class="fine">Thin spheres, each touching the faces of the solid outside it and the corners of the one inside, against today\'s mean distances from the Sun (semi-major axes, Earth = 1). Kepler used thick shells for each orbit, so his own fit was closer than this. The Spheres column is geometry alone, fixed by the five solids; the Planets column is today\'s published values. The two are set side by side, and the model does not predict the planets.</p>'
    + '<div class="scroll"><table><thead><tr><th>Pair</th><th>Solid between</th><th class="num">Spheres</th><th class="num">Planets</th></tr></thead><tbody>' + KEPLER.slice(0, 5).map((p, i) => { const kv = dv('kepler.ratios'), m = kv ? kv[i] : kr[i] / kr[i + 1], a = p[1] / KEPLER[i + 1][1]; return '<tr><td>' + p[0] + ' : ' + KEPLER[i + 1][0] + '</td><td>' + SPH[KEPLER_SOLIDS[i][0]].name + '</td><td class="num">' + fx(m, 3) + '</td><td class="num">' + fx(a, 3) + '</td></tr>'; }).join('') + '</tbody></table></div>'
    + '<p class="foot">By Giacomo Aureo. Made with AI.</p>';
}

// ---------- make it: nets, struts, history ----------
function poly(n, a, b) { const P = [a, b]; const ext = 2 * Math.PI / n; let ang = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let i = 2; i < n; i++) { ang += ext; const q = P[i - 1]; P.push([q[0] + Math.cos(ang), q[1] + Math.sin(ang)]); } return P; }
function attach(par, e, n) { return poly(n, par[(e + 1) % par.length], par[e]); }
function nets() {
  const tri0 = poly(3, [0, 0], [1, 0]), sq0 = poly(4, [0, 0], [1, 0]), pent0 = poly(5, [0, 0], [1, 0]);
  const tet = [tri0, attach(tri0, 0, 3), attach(tri0, 1, 3), attach(tri0, 2, 3)];
  const cube = [sq0]; for (let e = 0; e < 4; e++) cube.push(attach(sq0, e, 4)); cube.push(attach(cube[3], 2, 4));
  const T = [tri0]; for (let k = 0; k < 3; k++) T.push(attach(T[T.length - 1], 2, 3));
  const B1 = attach(T[0], 1, 3), B2 = attach(B1, 1, 3), B3 = attach(B2, 2, 3), B4 = attach(B3, 2, 3); const oct = [...T, B1, B2, B3, B4];
  const U0 = tri0, D0 = attach(U0, 1, 3), U1 = attach(D0, 1, 3), D1 = attach(U1, 2, 3), U2 = attach(D1, 1, 3), D2 = attach(U2, 2, 3), U3 = attach(D2, 1, 3), D3 = attach(U3, 2, 3), U4 = attach(D3, 1, 3), D4 = attach(U4, 2, 3);
  const ico = [U0, D0, U1, D1, U2, D2, U3, D3, U4, D4, ...[D0, D1, D2, D3, D4].map((d) => attach(d, 2, 3)), attach(U0, 0, 3), ...[U1, U2, U3, U4].map((u) => attach(u, 1, 3))];
  const C1 = pent0, Pk = [0, 1, 2, 3, 4].map((e) => attach(C1, e, 5)), Q = attach(Pk[0], 2, 5), C2 = attach(Q, 3, 5), Rk = [1, 2, 3, 4].map((e) => attach(C2, e, 5));
  const dod = [C1, ...Pk, Q, C2, ...Rk];
  const cubeWide = cube.map((q) => q.map(([x, y]) => [-y, x]));   // turned a quarter so the long strip of four runs across
  return [['icosa', 'Icosahedron', ico, EX.icosa, 20], ['octa', 'Octahedron', oct, EX.octa, 8], ['tetra', 'Tetrahedron', tet, EX.tetra, 4], ['cube', 'Cube', cubeWide, EX.cube, 6], ['dodeca', 'Dodecahedron', dod, EX.dode, 12]];
}
// Which boundary edges meet when the net is folded: fold it in 3D (each face turned by the solid's dihedral angle about the edge it hangs from) and match edges whose ends land on the same two points.
function dihedralsFrom(data) {   // each solid's dihedral angle: from the exact cosine in the data, else measured from the drawn faces
  const o = {}; for (const k of Object.keys(SOLID_NAME)) o[k] = data ? Math.acos(exactNum(data.dihedral[SOLID_NAME[k]].cos)) : dihedralOf(S0[SOLID_S0[k]]);
  return o;
}
const DIH = dihedralsFrom(DATA);
function rotAbout(p, o, u, t) { const v = sub(p, o), c = Math.cos(t), s = Math.sin(t); return add(o, add(add(mul(v, c), mul(cross(u, v), s)), mul(u, dot(u, v) * (1 - c)))); }
function netPairs(P, dih) {
  const k2 = (p) => (Math.round(p[0] * 1e4) + 0) + ',' + (Math.round(p[1] * 1e4) + 0), ek = (a, b) => { const x = k2(a), y = k2(b); return x < y ? x + '|' + y : y + '|' + x; };
  const map = new Map(); P.forEach((f, i) => f.forEach((a, j) => { const k = ek(a, f[(j + 1) % f.length]); if (!map.has(k)) map.set(k, []); map.get(k).push([i, j]); }));
  const T = new Array(P.length).fill(null), q = [0]; T[0] = (p) => p;
  while (q.length) {
    const i = q.shift();
    P[i].forEach((a, j) => {
      const b = P[i][(j + 1) % P[i].length], l = map.get(ek(a, b)); if (l.length < 2) return;
      const o = l.find((x) => x[0] !== i); if (T[o[0]]) return;
      const A = [a[0], a[1], 0], u = unit([b[0] - a[0], b[1] - a[1], 0]), Ti = T[i];
      T[o[0]] = (p) => Ti(rotAbout(p, A, u, Math.PI - dih)); q.push(o[0]);
    });
  }
  const B = []; P.forEach((f, i) => f.forEach((a, j) => { const b = f[(j + 1) % f.length]; if (map.get(ek(a, b)).length === 1) B.push({ i, j, a3: T[i]([a[0], a[1], 0]), b3: T[i]([b[0], b[1], 0]) }); }));
  const used = new Set(), out = [];
  B.forEach((e, x) => {
    if (used.has(x)) return;
    const y = B.findIndex((f, yy) => yy !== x && !used.has(yy) && ((dist(f.a3, e.a3) < 1e-6 && dist(f.b3, e.b3) < 1e-6) || (dist(f.a3, e.b3) < 1e-6 && dist(f.b3, e.a3) < 1e-6)));
    if (y >= 0) { used.add(x); used.add(y); out.push([e, B[y]]); }
  });
  return out;
}
function convexClear(A, B) {   // true when two convex polygons share no area (touching is fine)
  for (const Q of [A, B]) for (let i = 0; i < Q.length; i++) {
    const a = Q[i], b = Q[(i + 1) % Q.length], nx = b[1] - a[1], ny = a[0] - b[0], L = Math.hypot(nx, ny) || 1;
    const pr = (R) => R.map((p) => (p[0] * nx + p[1] * ny) / L), pa = pr(A), pb = pr(B);
    if (Math.max(...pa) <= Math.min(...pb) + 1e-6 || Math.max(...pb) <= Math.min(...pa) + 1e-6) return true;
  }
  return false;
}
// One glue tab on one edge of each pair that meets (a narrow trapezoid, turned outward from the net). The first edge of a pair is used unless its tab would lie over a face or another tab, then its mate.
function netTabs(P, dih) {
  const D = 0.22, tabs = [], pairs = netPairs(P, dih);
  const trap = (e, ang) => { const INS = D / Math.tan(ang * Math.PI / 180), f = P[e.i], a = f[e.j], b = f[(e.j + 1) % f.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = uy, ny = -ux;
    return [a, b, [b[0] - ux * INS + nx * D, b[1] - uy * INS + ny * D], [a[0] + ux * INS + nx * D, a[1] + uy * INS + ny * D]]; };
  const clear = (t) => P.every((f) => convexClear(t, f)) && tabs.every((u) => convexClear(t, u.poly));
  pairs.forEach(([e1, e2], n) => {   // a steeper tab where the net leaves only a narrow gap (a dodecahedron corner with three faces leaves 36°)
    let pick = null;
    for (const ang of [55, 40, 30, 20]) { for (const [e, m] of [[e1, e2], [e2, e1]]) { const t = trap(e, ang); if (clear(t)) { pick = { poly: t, from: e, mate: m }; break; } } if (pick) break; }
    if (!pick) pick = { poly: trap(e1, 20), from: e1, mate: e2 };
    tabs.push({ n: n + 1, ...pick });
  });
  return tabs;
}
function netParts(P, edgeMm, color, tabs) {   // markup in millimeters with the net's top left at 0,0, and its size
  const pts = P.flat().concat((tabs || []).flatMap((t) => t.poly)), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), y1 = Math.max(...ys), pad = 0.15;
  const W = (Math.max(...xs) - x0 + 2 * pad) * edgeMm, H = (y1 - Math.min(...ys) + 2 * pad) * edgeMm;
  const f2 = (v) => v.toFixed(2), X = (p) => f2((p[0] - x0 + pad) * edgeMm), Yy = (p) => f2((y1 - p[1] + pad) * edgeMm);
  const key = (a, b) => { const k1 = a.map((v) => v.toFixed(5)).join(','), k2 = b.map((v) => v.toFixed(5)).join(','); return k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1; };
  const cnt = new Map(), fold = new Set((tabs || []).map((t) => { const f = P[t.from.i]; return key(f[t.from.j], f[(t.from.j + 1) % f.length]); }));
  P.forEach((q) => q.forEach((a, i) => { const b = q[(i + 1) % q.length], k = key(a, b); if (!cnt.has(k)) cnt.set(k, { n: 0, a, b, k }); cnt.get(k).n++; }));
  const fs = Math.max(2.2, Math.min(3.5, 0.11 * edgeMm)), P2 = (p) => X(p) + ',' + Yy(p);
  let s = P.map((q) => '<polygon points="' + q.map(P2).join(' ') + '" fill="' + color + '" fill-opacity="0.16" stroke="none"/>').join('');
  s += (tabs || []).map((t) => '<polygon points="' + t.poly.map(P2).join(' ') + '" fill="' + color + '" fill-opacity="0.08" stroke="none"/>').join('');
  for (const { n, a, b, k } of cnt.values()) { const dashed = n > 1 || fold.has(k); s += '<line x1="' + X(a) + '" y1="' + Yy(a) + '" x2="' + X(b) + '" y2="' + Yy(b) + '" stroke="' + (dashed ? color : '#1d1a16') + '" stroke-width="' + (dashed ? 0.35 : 0.5) + '"' + (dashed ? ' stroke-dasharray="2 1.4"' : '') + '/>'; }
  for (const t of tabs || []) {
    const [, , c, d] = t.poly; s += '<polyline points="' + [t.poly[1], c, d, t.poly[0]].map(P2).join(' ') + '" fill="none" stroke="#1d1a16" stroke-width="0.5" stroke-linejoin="round"/>';
    const lab = (x, y) => '<text x="' + x + '" y="' + f2(parseFloat(y) + fs * 0.35) + '" font-size="' + f2(fs) + '" font-family="Helvetica,Arial,sans-serif" text-anchor="middle" fill="#1d1a16">' + t.n + '</text>';
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    s += lab(...[mid(c, d)].map((m) => [X(m), Yy(m)])[0]);
    const fm = P[t.mate.i], ma = fm[t.mate.j], mb = fm[(t.mate.j + 1) % fm.length], cen = fm.reduce((u, p) => [u[0] + p[0] / fm.length, u[1] + p[1] / fm.length], [0, 0]), em = mid(ma, mb), g = [em[0] + (cen[0] - em[0]) * 0.22, em[1] + (cen[1] - em[1]) * 0.22];
    s += lab(X(g), Yy(g));
  }
  return { w: W, h: H, body: s };
}
function netSvg(P, edgeMm, color, tabs, title) {
  const { w, h, body } = netParts(P, edgeMm, color, tabs);
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w.toFixed(1) + 'mm" height="' + h.toFixed(1) + 'mm" viewBox="0 0 ' + w.toFixed(1) + ' ' + h.toFixed(1) + '">' + (title ? '<title>' + esc(title) + '</title>' : '') + body + '</svg>';
}
// default size: the step 5 dodecahedron's edge about 3 cm (1.2 in), so every net fits a page at its default
function netSettings() { const unit = S.unit || 'cm', size = S.size || Math.round((unit === 'in' ? 1.2 : 3) / eV(EX.dode) * 10) / 10; return { unit, size, mmPer: unit === 'cm' ? 10 : 25.4 }; }
// Print area for the nets in mm, safe on both A4 and Letter with 10 mm margins: portrait 190 × 259, landscape 259 × 190 (less a heading).
const PAGE = { w: 190, h: 259, head: 14 };
function fitNet(P, tabs, edgeMm) {   // turn the net (whole degrees) so it fits a portrait page, else a landscape one (I9, I18)
  const pts = P.flat().concat(tabs.flatMap((t) => t.poly)), pad = 0.15;
  const dims = (c, sn) => { const xs = pts.map(([x, y]) => x * c - y * sn), ys = pts.map(([x, y]) => x * sn + y * c); return [(Math.max(...xs) - Math.min(...xs) + 2 * pad) * edgeMm, (Math.max(...ys) - Math.min(...ys) + 2 * pad) * edgeMm]; };
  const pick = (angles) => {
    let best = null;
    for (const t of angles) {
      const c = Math.cos(t), sn = Math.sin(t), [w, h] = dims(c, sn), hh = h + PAGE.head;
      const fitsP = w <= PAGE.w && hh <= PAGE.h, fitsL = w <= PAGE.h && hh <= PAGE.w;
      const score = fitsP ? w : fitsL ? 1e4 + w : 1e8 + Math.max(w - PAGE.h, 0) + Math.max(hh - PAGE.w, 0);   // portrait first, then the narrowest
      if (!best || score < best.score - 1e-9) best = { score, c, sn, wide: !fitsP, fits: fitsP || fitsL };
    }
    return best;
  };
  // first the turns that lay one of the net's edges level, then any whole degree
  const level = [...new Set(P.flatMap((q) => q.map((a, i) => { const b = q[(i + 1) % q.length]; return ((-Math.atan2(b[1] - a[1], b[0] - a[0]) % Math.PI) + Math.PI) % Math.PI; }).map((t) => Math.round(t * 1e6) / 1e6)))];
  const A = pick(level), B = A.score < 1e4 ? A : pick(Array.from({ length: 180 }, (_, d) => d * DEG)), best = Math.floor(B.score / 1e4) < Math.floor(A.score / 1e4) ? B : A;
  const f = ([x, y]) => [x * best.c - y * best.sn, x * best.sn + y * best.c];
  return { P: P.map((q) => q.map(f)), tabs: tabs.map((t) => ({ ...t, poly: t.poly.map(f) })), wide: best.wide, fits: best.fits };
}
const netColor = (k) => { const own = ownColor({ icosa: 'ico1', octa: 'oct', tetra: 'tet', cube: 'cube', dodeca: 'dod1' }[k], 'golden'); return own ? paperInk(own) : COL[k]; };   // the nets take the golden nest's colors
function netList() {   // the five nets at the chosen size, each with its tabs, turned to fit a page
  const { unit, size, mmPer } = netSettings();
  return nets().map(([k, name, P0, e, f]) => { const edgeMm = eV(e) * size * mmPer, fit = fitNet(P0, netTabs(P0, DIH[k]), edgeMm); return { k, name, P: fit.P, f, edge: eV(e) * size, edgeMm, tabs: fit.tabs, wide: fit.wide, fits: fit.fits, color: netColor(k), unit }; });
}
function netTitle(n) { return n.name + ', edge ' + fx(n.edge, 2) + ' ' + n.unit; }
const SCALE_W = 140;
function scaleBar(y) {   // a line of known length (5 cm or 2 in) to check a print against
  const inch = netSettings().unit === 'in', bar = inch ? 50.8 : 50, txt = inch ? '2 in' : '5 cm', ln = (x1, y1, x2, y2) => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#1d1a16" stroke-width="0.5"/>';
  return ln(0, y + 2, bar, y + 2) + ln(0, y, 0, y + 4) + ln(bar, y, bar, y + 4) + '<text x="' + (bar + 3) + '" y="' + (y + 3.2) + '" font-size="3.2" font-family="Helvetica,Arial,sans-serif" fill="#1d1a16">Scale check: this line is ' + txt + ' long on a print at 100%</text>';
}
function sheetSvg(L) {   // all five nets in one true-size SVG, packed into rows at most as wide as a portrait page (190 mm) or the widest net
  const parts = L.map((n) => ({ n, ...netParts(n.P, n.edgeMm, n.color, n.tabs) })), GAP = 8, HEAD = 7, rowMax = Math.max(190, ...parts.map((p) => p.w));
  let x = 0, y = 0, rowH = 0, W = 0, g = '';
  for (const p of parts) {
    if (x > 0 && x + p.w > rowMax) { x = 0; y += rowH + GAP; rowH = 0; }
    g += '<g transform="translate(' + x.toFixed(2) + ' ' + (y + HEAD).toFixed(2) + ')">' + p.body + '</g><text x="' + x.toFixed(2) + '" y="' + (y + HEAD - 2).toFixed(2) + '" font-size="3.6" font-family="Helvetica,Arial,sans-serif" font-weight="600" fill="#1d1a16">' + esc(netTitle(p.n) + ' · ' + p.n.f + ' faces') + '</text>';
    x += p.w + GAP; W = Math.max(W, x - GAP); rowH = Math.max(rowH, p.h + HEAD);
  }
  y += rowH + GAP; const H = y + 8;
  g += scaleBar(y);
  W = Math.max(W, SCALE_W);
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W.toFixed(1) + 'mm" height="' + H.toFixed(1) + 'mm" viewBox="0 0 ' + W.toFixed(1) + ' ' + H.toFixed(1) + '"><title>Platonic Solids: paper nest, true size</title><rect width="' + W.toFixed(1) + '" height="' + H.toFixed(1) + '" fill="#fff"/>' + g + '</svg>';
}
function buildNetSheet() {   // the page's print sheet: the five nets at true size, one block each
  const L = netList(), { unit, size } = netSettings();
  $('#print-sheet').innerHTML = '<h1>Platonic Solids: a paper nest</h1><p class="ps-sub">Forms · the unit is ' + fx(size, 1) + ' ' + unit + ' (' + esc(UNITS[S.meas].short) + ')</p>'
    + '<p>Print at 100% (no “fit to page”) and check the scale line below. Cut on the solid lines, fold on the dashed ones. Each numbered glue tab goes under the edge with the same number inside the net: fold the tab, glue it, and press the edges together.</p>'
    + '<svg xmlns="http://www.w3.org/2000/svg" class="ps-scale" width="' + SCALE_W + 'mm" height="8mm" viewBox="0 0 ' + SCALE_W + ' 8">' + scaleBar(1) + '</svg>'
    + [L.filter((n) => !n.wide), L.filter((n) => n.wide)].map((G, j) => G.length ? '<div class="ps-nets' + (j ? ' ps-wide' : '') + '">' + G.map((n) => '<div class="ps-net"><h2>' + esc(n.name) + '</h2><p class="ps-meta">edge ' + fx(n.edge, 2) + ' ' + unit + ' · ' + n.f + ' faces · ' + n.tabs.length + ' glue tabs</p>' + netSvg(n.P, n.edgeMm, n.color, n.tabs) + '</div>').join('') + '</div>' : '').join('')
    + '<p class="ps-foot">Forms by Giacomo Aureo · Made with AI · ' + esc(location.origin + location.pathname) + '</p>'
;
}
function netFitText(N) {
  const wide = N.filter((n) => n.wide), big = N.filter((n) => !n.fits), names = (G) => G.map((n) => n.name.toLowerCase()).join(', ');
  if (big.length) return 'At this size the ' + names(big) + ' net' + (big.length > 1 ? 's do' : ' does') + ' not fit a page even in landscape (about 259 × 190 mm of print area): make the unit smaller, or print it on larger paper.';
  if (wide.length) return 'Every net fits a page. The ' + names(wide) + ' net' + (wide.length > 1 ? 's go' : ' goes') + ' on a landscape page of its own; the print sheet turns that page by itself. The others fit portrait pages, small ones side by side.';
  return 'Every net fits a portrait page (about 190 × 259 mm of print area), small ones side by side.';
}
function renderMake() {
  const { unit: unitSel, size, mmPer } = netSettings(), N = netList();
  const counts = [['Tetrahedron', 4, 6, 4, EX.tetra], ['Cube', 8, 12, 6, EX.cube], ['Octahedron', 6, 12, 8, EX.octa], ['Dodecahedron', 20, 30, 12, EX.dode], ['Icosahedron', 12, 30, 20, EX.icosa]];
  $('#pane-make').innerHTML =
    '<h2>Fold a paper nest</h2><p>Each net is drawn at the nest\'s own size, so the folded solids fit inside one another. Each net is turned to its narrowest, and small nets share a row. Cut on the solid lines, fold on the dashed ones. One edge of each pair that meets carries a numbered glue tab: fold it and glue it under the edge with the same number.</p>'
    + '<div class="row" style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="field"><span>' + esc(UNITS[S.meas].short) + ' (the unit)</span><input id="netSize" type="number" min="0.1" max="40" step="0.1" value="' + size + '"></label><label class="field"><span>Unit</span><select id="netUnit"><option value="cm"' + (unitSel === 'cm' ? ' selected' : '') + '>cm</option><option value="in"' + (unitSel === 'in' ? ' selected' : '') + '>in</option></select></label></div>'
    + '<p class="fine">Paper has thickness: make each inner solid a little smaller (about 98%) so it slips inside the next one. Print sheet puts all five nets at true size on paper (print at 100%, no “fit to page”); Copy SVG and Download SVG give the nets at true size for a drawing, cutting or print program.</p>'
    + '<div class="btnrow"><button id="netPrint">Print sheet</button><button id="netCopyAll">Copy SVG (all five)</button><button id="netDlAll">Download SVG (all five)</button></div>'
    + '<p class="fine num" id="netFit">' + netFitText(N) + '</p>'
    + N.map((n, i) => '<div class="net"><div class="nh"><div><b>' + n.name + '</b><span class="fine num">edge ' + fx(n.edge, 2) + ' ' + unitSel + ' · ' + n.f + ' faces · ' + n.tabs.length + ' glue tabs</span></div><div class="nbtn"><button data-copy="' + i + '">Copy SVG</button><button data-dl="' + i + '">Download SVG</button></div></div>' + netSvg(n.P, n.edgeMm, n.color, n.tabs) + '</div>').join('')
    + '<p class="fine">For the eight small tetrahedra of step 3, fold eight tetrahedra with the octahedron\'s edge and set one on each of its faces.</p>'
    + '<div id="printBox"></div>'
    + '<h2>Build it with struts</h2><p>Straws and pipe cleaners, dowels and rubber joints, or a 3D printer. The strut lengths below follow the size above.</p>'
    + '<div class="scroll"><table><thead><tr><th>Solid</th><th class="num">Corners</th><th class="num">Edges</th><th class="num">Faces</th><th class="num">Strut</th></tr></thead><tbody>' + counts.map((c) => '<tr><td>' + c[0] + '</td><td class="num">' + c[1] + '</td><td class="num">' + c[2] + '</td><td class="num">' + c[3] + '</td><td class="num">' + fx(eV(c[4]) * size, 2) + ' ' + unitSel + '</td></tr>').join('') + '</tbody></table></div>'
    + '<p class="fine">Every row keeps Euler\'s count: corners − edges + faces = 2.</p>'
    + '<p>The <a href="https://www.thingiverse.com/thing:693660" target="_blank" rel="noopener">Nested Platonic Solids model by wwebber on Thingiverse (thing 693660)</a> prints the five Platonic shells in one piece, in the order of steps 1 to 5. Measured from its file, each shell\'s edge is within 0.2% of the values on this page.</p>'
    + '<h2>Draw them</h2><ul class="plain"><li>Start from the Pentagon view: looking down a five-fold axis, the dodecahedron is a pentagon inside a pentagon, the figure of the <a href="https://sacred-geometry.github.io/golden-section/pentagon/" target="_blank" rel="noopener">pentagon page</a>.</li><li>Leonardo da Vinci drew the solids both solid and as open frames, like the Struts style here, for Luca Pacioli\'s <i>De divina proportione</i> (1509), a book on the golden ratio.</li><li>Kepler drew the small and great stellated dodecahedra in <i>Harmonices Mundi</i> (1619).</li></ul>'
    + '<h2>Where they come from</h2><ul class="plain"><li>Plato\'s <i>Timaeus</i> (about 360 BC) gives four solids to the elements: tetrahedron fire, cube earth, octahedron air, icosahedron water, and the dodecahedron to the whole cosmos. The default colors here follow it.</li><li>Euclid\'s <i>Elements</i>, Book XIII (about 300 BC), constructs all five in a sphere and shows there are no others.</li><li>Kepler\'s <i>Mysterium Cosmographicum</i> (1596) nested them between the planets\' spheres (Nests → Kepler).</li><li>Louis Poinsot described the great dodecahedron and great icosahedron in 1809, completing the four regular star polyhedra with Kepler\'s two.</li></ul>'
    + '<h3>Sources</h3><ul class="plain"><li><a href="https://mathcs.clarku.edu/~djoyce/elements/bookXIII/bookXIII.html" target="_blank" rel="noopener">Euclid, Elements Book XIII (D. E. Joyce)</a></li><li><a href="https://en.wikipedia.org/wiki/Platonic_solid" target="_blank" rel="noopener">Platonic solid</a> · <a href="https://en.wikipedia.org/wiki/Kepler%E2%80%93Poinsot_polyhedron" target="_blank" rel="noopener">Kepler–Poinsot polyhedron</a> · <a href="https://en.wikipedia.org/wiki/Mysterium_Cosmographicum" target="_blank" rel="noopener">Mysterium Cosmographicum</a> · <a href="https://en.wikipedia.org/wiki/De_divina_proportione" target="_blank" rel="noopener">De divina proportione</a> (Wikipedia)</li><li><a href="https://www.thingiverse.com/thing:693660" target="_blank" rel="noopener">Nested Platonic Solids by wwebber, Thingiverse thing 693660 (2015)</a></li><li>Golden nest: some steps were inspired by Dan Winter\'s Star-Mother Kit, among others who shared designs online.</li><li><a href="https://sacred-geometry.github.io/golden-section/" target="_blank" rel="noopener">Golden Section: the 2D pages</a></li></ul>'
    + '<p class="foot">By Giacomo Aureo. Made with AI.</p>';
  $('#netSize').onchange = (e) => { const v = parseFloat(e.target.value); if (v > 0) { S.size = v; renderMake(); } };
  $('#netUnit').onchange = (e) => { S.unit = e.target.value; renderMake(); };
  renderPrint();
  const copySvg = (txt, ok) => { try { navigator.clipboard.writeText(txt).then(() => toast(ok), () => toast('Copy was blocked here.')); } catch (er) { toast('Copy was blocked here.'); } };
  const saveSvg = (txt, name) => dlBlob(new Blob([txt], { type: 'image/svg+xml' }), name).then((r) => toast(r === 'saved' ? 'SVG saved: ' + name : r === 'declined' ? 'Not saved.' : 'Could not save here. Try Copy SVG, or open the page in a browser.'));
  const one = (i) => { const n = N[i]; return netSvg(n.P, n.edgeMm, n.color, n.tabs, netTitle(n)); }, stem = (i) => 'platonic-net-' + N[i].name.toLowerCase();
  $('#pane-make').querySelectorAll('[data-copy]').forEach((b) => b.onclick = () => copySvg(one(+b.dataset.copy), 'SVG copied at true size.'));
  $('#pane-make').querySelectorAll('[data-dl]').forEach((b) => b.onclick = () => saveSvg(one(+b.dataset.dl), stem(+b.dataset.dl) + '-' + fx(size, 1) + unitSel + '.svg'));
  $('#netPrint').onclick = () => { buildNetSheet(); window.print(); };
  $('#netCopyAll').onclick = () => copySvg(sheetSvg(N), 'SVG of all five nets copied at true size.');
  $('#netDlAll').onclick = () => saveSvg(sheetSvg(N), 'platonic-nets-' + fx(size, 1) + unitSel + '.svg');
}

// ---------- print and capture what is on screen ----------
const SPH80 = (() => { const t = []; for (const f of S0.icosa.F) { const [a, b, c] = f.idx.map((i) => unit(S0.icosa.V[i])), ab = unit(add(a, b)), bc = unit(add(b, c)), ca = unit(add(c, a)); t.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]); } return t; })();
function printParts() {   // the struts and joints of every layer that is showing
  const segs = [], joints = [], seenS = new Set(), seenJ = new Set(), k = (p) => p.map((v) => v.toFixed(5)).join(',');
  for (const L of LAYERS.values()) {
    if (L.overlay || !L.g.visible) continue;
    for (const [a, b] of L.segs) { const ka = k(a), kb = k(b), key = ka < kb ? ka + '|' + kb : kb + '|' + ka; if (!seenS.has(key)) { seenS.add(key); segs.push([a, b]); } }
    for (const p of L.jointsPts) { const key = k(p); if (!seenJ.has(key)) { seenJ.add(key); joints.push(p); } }
  }
  return { segs, joints };
}
function printPlan() {
  const { segs, joints } = printParts(); if (!segs.length) return null;
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const [a, b] of segs) for (const p of [a, b]) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); }
  const ext = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]), size = S.pSize, dia = S.pDia, scale = Math.max(1e-9, size - 1.6 * dia) / ext;
  let short = Infinity; for (const [a, b] of segs) short = Math.min(short, dist(a, b));
  const tris = segs.length * 40 + joints.length * 80;
  return { segs, joints, mn, mx, ext, size, dia, scale, short: short * scale, n: segs.length, nj: joints.length, tris, mb: (84 + 50 * tris) / 1048576 };
}
function printMesh() {   // triangles in millimeters, z up, standing on the bed: 9 numbers a triangle
  const P = printPlan(); if (!P) return null;
  const { segs, joints, mn, mx, scale, dia } = P, r = dia / 2, SIDES = 10, out = [];
  const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
  const T = (p) => [(p[0] - cx) * scale, -(p[2] - cz) * scale, (p[1] - mn[1]) * scale + r * 1.6];
  const tri = (a, b, c) => out.push(...a, ...b, ...c);
  for (const [A0, B0] of segs) {
    const A = T(A0), B = T(B0), d = unit(sub(B, A)), u = unit(cross(d, Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u), ra = [], rb = [];
    for (let i = 0; i < SIDES; i++) { const t = i / SIDES * 2 * Math.PI, o = add(mul(u, Math.cos(t) * r), mul(v, Math.sin(t) * r)); ra.push(add(A, o)); rb.push(add(B, o)); }
    for (let i = 0; i < SIDES; i++) { const j = (i + 1) % SIDES; tri(ra[i], ra[j], rb[j]); tri(ra[i], rb[j], rb[i]); tri(A, ra[j], ra[i]); tri(B, rb[i], rb[j]); }
  }
  for (const p0 of joints) { const c = T(p0), rj = r * 1.6; for (const [a, b, d] of SPH80) tri(add(c, mul(a, rj)), add(c, mul(b, rj)), add(c, mul(d, rj))); }
  return { tris: out, n: out.length / 9, plan: P };
}
function stlBinary(m) {
  const n = m.n, buf = new ArrayBuffer(84 + 50 * n), dv = new DataView(buf), t = m.tris;
  new Uint8Array(buf, 0, 80).set(new TextEncoder().encode('Platonic Solids, golden section. Units: mm'));
  dv.setUint32(80, n, true);
  for (let i = 0; i < n; i++) {
    const o = 84 + 50 * i, a = [t[9 * i], t[9 * i + 1], t[9 * i + 2]], b = [t[9 * i + 3], t[9 * i + 4], t[9 * i + 5]], c = [t[9 * i + 6], t[9 * i + 7], t[9 * i + 8]], nn = cross(sub(b, a), sub(c, a)), L = len(nn) || 1;
    [nn[0] / L, nn[1] / L, nn[2] / L, ...a, ...b, ...c].forEach((x, j) => dv.setFloat32(o + 4 * j, x, true));
  }
  return buf;
}
function stlAscii(m) {
  const t = m.tris, lines = ['solid platonic'];
  for (let i = 0; i < m.n; i++) {
    const a = [t[9 * i], t[9 * i + 1], t[9 * i + 2]], b = [t[9 * i + 3], t[9 * i + 4], t[9 * i + 5]], c = [t[9 * i + 6], t[9 * i + 7], t[9 * i + 8]], nn = cross(sub(b, a), sub(c, a)), L = len(nn) || 1, f = (p) => p.map((x) => x.toFixed(4)).join(' ');
    lines.push(' facet normal ' + f(mul(nn, 1 / L)), '  outer loop', '   vertex ' + f(a), '   vertex ' + f(b), '   vertex ' + f(c), '  endloop', ' endfacet');
  }
  lines.push('endsolid platonic'); return lines.join('\n');
}
let DL = null;   // the host's save service where there is one (the artifact viewer); resolved in the background
try { if (typeof claude !== 'undefined' && claude.use) claude.use('downloads').then((d) => { DL = d || null; }, () => {}); } catch (e) {}
function dlBlob(blob, name) {   // resolves to 'saved', 'declined' or 'failed'
  if (DL) return DL.save({ filename: name, data: blob }).then(() => 'saved', (e) => (e && e.code === 'declined' ? 'declined' : 'failed'));
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  return Promise.resolve('saved');
}
const saveMsg = (r, ok) => r === 'saved' ? ok : r === 'declined' ? 'Not saved.' : 'Could not save here. Try Copy STL text, or open the page in a browser.';
const fileStem = () => 'platonic-' + (S.preset === 'golden' ? (S.i >= 0 && S.steps[S.i] ? 'step-' + S.steps[S.i].n : 'nest') : S.preset);
function snapshot() {   // the canvas as drawn now, without the view offset the panels cause, on a flat page-colored ground
  camera.clearViewOffset(); camera.updateProjectionMatrix(); renderer.render(scene, camera);
  const w = renderer.domElement.width, h = renderer.domElement.height, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), rgb = (getComputedStyle(document.body).color.match(/\d+/g) || [0, 0, 0]).map(Number), dark = (rgb[0] + rgb[1] + rgb[2]) / 3 > 128;
  g.fillStyle = dark ? '#12131a' : '#f4efe4'; g.fillRect(0, 0, w, h); g.drawImage(renderer.domElement, 0, 0);
  invalidate(); return c;
}
function updatePrintStats() {
  const el = $('#printStats'); if (!el) return;
  const P = printPlan();
  if (!P) { el.innerHTML = '<li style="--c:#c43c2a">Nothing is showing. Switch a layer on under Explore.</li>'; return; }
  const lis = ['<li>Scale: 1 unit of the model = ' + fx(P.scale, 3) + ' mm · ' + P.n + ' struts, ' + P.nj + ' joints</li>', '<li>Shortest strut: ' + fx(P.short, 2) + ' mm · about ' + P.tris.toLocaleString() + ' triangles, ' + fx(P.mb, 1) + ' MB</li>'];
  const warn = [];
  if (P.dia < 1) warn.push('Struts thinner than about 1 mm often fail to print; that depends on the material and the printer.');
  if (P.size > 200) warn.push('Longer than the build volume of many desktop printers, which is often around 200 mm. Check yours.');
  if (P.short < P.dia * 3) warn.push('The shortest strut is under 3 times the thickness, so joints may fuse into lumps. Make the model larger or the struts thinner.');
  el.innerHTML = lis.join('') + warn.map((x) => '<li style="--c:#c43c2a">' + esc(x) + '</li>').join('');
}
function renderPrint() {
  const box = $('#printBox'); if (!box) return;
  box.innerHTML = '<h2>Print or capture what is on screen</h2><p>The STL is the model as it is shown now, drawn as struts and joints; layers you have switched off are left out. Sizes are in millimeters.</p>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="field"><span>Longest side (mm)</span><input id="pSize" type="number" min="10" max="400" step="5" value="' + S.pSize + '"></label><label class="field"><span>Strut thickness (mm)</span><input id="pDia" type="number" min="0.2" max="10" step="0.1" value="' + S.pDia + '"></label></div>'
    + '<ul class="readout" id="printStats"></ul>'
    + '<div class="btnrow"><button id="dlStl">Download STL</button><button id="cpStl" title="For when a download is blocked">Copy STL text</button><button id="snap">Screenshot</button></div><div id="snapOut"></div>'
    + '<p class="fine">Printers have limits. Thin wires are the usual trouble: about 1 mm is a common minimum for a strut, and it depends on the material and process (some resin and metal printers go finer, a coarse nozzle needs more). The model also has to fit the build volume, often around 200 mm on a side for desktop printers. Overlapping struts are normally merged by the slicer. Labels are not in the screenshot.</p>';
  $('#pSize').onchange = (e) => { const v = parseFloat(e.target.value); if (v > 0) S.pSize = v; updatePrintStats(); };
  $('#pDia').onchange = (e) => { const v = parseFloat(e.target.value); if (v > 0) S.pDia = v; updatePrintStats(); };
  $('#dlStl').onclick = () => { const m = printMesh(); if (!m) return toast('Nothing is showing to print.'); dlBlob(new Blob([stlBinary(m)], { type: 'model/stl' }), fileStem() + '.stl').then((r) => toast(saveMsg(r, 'STL saved: ' + m.n.toLocaleString() + ' triangles, ' + fx(m.plan.mb, 1) + ' MB.'))); };
  $('#cpStl').onclick = () => { const m = printMesh(); if (!m) return toast('Nothing is showing to print.'); try { navigator.clipboard.writeText(stlAscii(m)).then(() => toast('STL text copied. Paste it into a file ending in .stl.'), () => toast('Copy was blocked here.')); } catch (e) { toast('Copy was blocked here.'); } };
  $('#snap').onclick = () => {
    const c = snapshot(), url = c.toDataURL('image/png');
    $('#snapOut').innerHTML = '<div class="net"><img alt="Screenshot of the model as shown" src="' + url + '" style="display:block;width:100%;height:auto;border-radius:8px"><div class="btnrow" style="margin:8px 0 0"><button id="dlPng">Download PNG</button><button id="cpPng">Copy image</button></div></div>';
    $('#dlPng').onclick = () => c.toBlob((b) => dlBlob(b, fileStem() + '.png').then((r) => toast(saveMsg(r, 'Screenshot saved.'))));
    $('#cpPng').onclick = () => c.toBlob((b) => { try { navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(() => toast('Image copied.'), () => toast('Copy was blocked here.')); } catch (e) { toast('Copy was blocked here.'); } });
  };
  updatePrintStats();
}

// ---------- golden aspects: the Golden tab (data golden; tools/check-solids.py checks every point, cut, length and count) ----------
// A row lights its aspect on the tour step (or in the nest or fill) that shows all its points: the picked cut's long part gold, its short part in red dashes, a ring on the
// cut point, its other copies under the nest's turns as thin lines; a plane's outlines and lines; one edge of each solid; or the spheres.
const GOLD = dv('golden') || { groups: [], aspects: [] };
const G_LAYER = { 1: 'ico1', 2: 'oct', 3: 'tet', 4: 'cube', 5: 'dod1', 7: 'ico2', 9: 'dod2' };
const G_COL = { 1: COL.icosa, 2: COL.octa, 3: COL.tetra, 4: COL.cube, 5: COL.dodeca, 7: COL.ico2, 9: COL.dod2 };
const gBase = (st) => ownColor(G_LAYER[st], 'golden') || G_COL[st];   // a step's color, as picked
const G_NAME = { 1: 'icosahedron', 2: 'octahedron', 3: 'tetrahedron', 4: 'cube', 5: 'dodecahedron', 7: 'step 7 icosahedron', 9: 'step 9 dodecahedron' };
const G_SHORT = { 1: 'icosahedron', 2: 'octahedron', 3: 'tetrahedron', 4: 'cube', 5: 'dodecahedron', 7: 'icosahedron (7)', 9: 'dodecahedron (9)' };
const cutRatio = () => { const a = goldAspect(); return a && a.kind === 'figure' ? a.ratio : a && a.cuts ? a.cuts[Math.min(S.goldCut, a.cuts.length - 1)].ratio : 'Φ'; };
const GC = { get long() { return hiTone(ratioKey(cutRatio())); }, get short() { return hiTone('one'); }, get rule() { return tone('#a8874f'); }, get ring() { return hiTone('ring', 3); }, get fill() { return GC.long; }, get extra() { return hiTone('extra'); }, dashed: true };   // the short part in red dashes (owner's pick, S17)
const goldGroup = new THREE.Group(); world.add(goldGroup);
const gPts = (a) => (a.points || []).map(([, q]) => q.map(exv));
const lenT = (x) => { const e = ident(x); return e ? eT(e) : fx(inU(x), 4); };   // a length in the chosen unit, exactly where it is a monomial
const powT = (r) => { for (let n = 1; n <= 6; n++) if (Math.abs(r / Math.pow(PHI, n) - 1) < 1e-9) return pw(n); return fx(r, 4); };
const dec12 = (v) => v.toFixed(12);
// the turns of the nest: Th = the cyclic turns of the axes × all sign changes (24), T = its turns (12), Ih = Th and a fifth of a turn about an icosahedron corner (120), I = its turns (60)
const GROUPS = (() => {
  const mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), same = (A, B) => A.every((r, i) => r.every((x, j) => Math.abs(x - B[i][j]) < 1e-9));
  const cy = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]]], Th = [];
  for (const c of cy) for (const a of [1, -1]) for (const b of [1, -1]) for (const d of [1, -1]) Th.push(mm(c, [[a, 0, 0], [0, b, 0], [0, 0, d]]));
  const det = (M) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
  const k = unit([0, PHI, 1]), c5 = Math.cos(2 * Math.PI / 5), s5 = Math.sin(2 * Math.PI / 5);
  const R5 = [0, 1, 2].map((i) => [0, 1, 2].map((j) => (i === j ? c5 : 0) + (1 - c5) * k[i] * k[j] + s5 * [[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]][i][j]));
  let Ih = [...Th], grew = true;
  while (grew) { grew = false; for (const A of [...Ih]) for (const B of [R5, ...Th.slice(0, 3)]) { const C = mm(A, B); if (!Ih.some((D) => same(C, D))) { Ih.push(C); grew = true; } } }
  return { Th, T: Th.filter((M) => det(M) > 0), Ih, I: Ih.filter((M) => det(M) > 0) };
})();
const apply = (M, p) => [0, 1, 2].map((i) => M[i][0] * p[0] + M[i][1] * p[1] + M[i][2] * p[2]);
function gClear() { goldGroup.traverse((o) => { if (o.element && o.element.remove) o.element.remove(); }); goldGroup.clear(); }
function gStruts(segs, color, r, opacity = 1) {
  const m = new THREE.InstancedMesh(CYL, new THREE.MeshStandardMaterial({ color: tone(color), metalness: 0.4, roughness: 0.3, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }), Math.max(1, segs.length));
  m.count = segs.length; strutMatrices(m, segs, r); m.renderOrder = 5; goldGroup.add(m); return m;
}
function gDashes(B, C, color, r) {   // the short part as dashes: about one dash per 7 strut widths, a gap after each
  const L = dist(B, C), n = Math.max(3, Math.round(L / (r * 7))), segs = [];
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 0.58) / n; segs.push([add(B, mul(sub(C, B), t0)), add(B, mul(sub(C, B), t1))]); }
  gStruts(segs, color, r * 1.05);
}
function gBalls(pts, color, r) {
  const m = new THREE.InstancedMesh(BALL, new THREE.MeshStandardMaterial({ color: tone(color), emissive: tone(color), emissiveIntensity: 0.25, metalness: 0.35, roughness: 0.3 }), Math.max(1, pts.length));
  m.count = pts.length; ballMatrices(m, pts, r); goldGroup.add(m);
}
function gRing(p, axis, r) {   // a ring round the cut point, square to the line
  const t = new THREE.Mesh(new THREE.TorusGeometry(r * 3.6, r * 0.55, 10, 48), new THREE.MeshStandardMaterial({ color: GC.ring, emissive: CUST.hi.ring ? GC.ring : '#b08a2a', emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.3 }));
  t.position.set(...p); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...unit(axis))); goldGroup.add(t);
}
function gTag(text, pos) { const d = document.createElement('div'); d.className = 'tag gtag'; d.textContent = text; const o = new CSS2DObject(d); o.position.set(...pos); goldGroup.add(o); }
const goldAspect = () => GOLD.aspects.find((a) => a.id === S.gold) || null;
const goldNest = (a) => a.nest || 'golden';
// A golden figure (kind "figure"): lines drawn in a nest between any points, each with its own label; one unit for the whole drawing
const FIG_WORD = { short: ['one', 'red', true], extra: ['extra', 'purple'] };
const say = (t) => esc(t).replace(/\{(\w+)\}/g, (m, k) => (FIG_WORD[k] ? cutKey(FIG_WORD[k][0], FIG_WORD[k][2]) + (hiOwn(FIG_WORD[k][0]) ? '' : FIG_WORD[k][1]) : m));   // {short}, {extra}: a swatch and the color's name, or the swatch alone once the visitor has picked another color
const figLine = (a, kind) => a.lines.find((l) => l[2] === kind), figLen = (l) => dist(l[0].map(exv), l[1].map(exv));
const figUnit = (a) => 'The labels take ' + (a.unit === 'short' ? 'the short part' : "the icosahedron's edge") + ' as 1.';
function drawFigure(a, r) {
  const at = (p) => p.map(exv), out = (p) => mul(p, 1.09), same = (p, q) => dist(p, q) < 1e-9, L = a.solid && LAYERS.get(a.solid), C = L && gCol(a.solid), th = r * 0.8;
  if (L) { goldGroup.add(sphereViz(L.R, C, null, 0, 0.2, { lines: 0 })); gStruts(L.segs, C, th * 0.7); gBalls(L.jointsPts, C, th * 1.5); }   // the inner solid and the sphere through its corners
  if (a.edge) gTag(a.edge[2], out(mul(add(at(a.edge[0]), at(a.edge[1])), 0.5)));
  if (a.ring) {
    const [c, p] = a.ring.map(at), t = new THREE.Mesh(new THREE.TorusGeometry(dist(c, p), th * 0.3, 8, 96), new THREE.MeshBasicMaterial({ color: C }));
    t.position.set(...c); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...unit(c))); goldGroup.add(t);
  }
  for (const f of a.fill || []) {
    const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(f.slice(2).flatMap((q, i) => [f[0], f[i + 1], q]).flatMap(at), 3)), new THREE.MeshBasicMaterial({ color: figLine(a, 'extra') ? GC.extra : GC.long, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
    m.renderOrder = 6; goldGroup.add(m);
  }
  const seen = new Set(), ends = [], spots = [];
  for (const [p, q, kind, label] of a.lines) {
    const A = at(p), B = at(q), key = kind + label;
    if (kind === 'short' && GC.dashed) gDashes(A, B, GC.short, th); else gStruts([[A, B]], GC[kind], kind === 'extra' ? th * 0.8 : th);
    if (!seen.has(key)) { const m = mul(add(A, B), 0.5), at2 = spots.some((x) => same(x, m)) ? add(mul(A, 0.8), mul(B, 0.2)) : m; gTag(label, out(at2)); spots.push(m); seen.add(key); }   // two lines crossing at their middles: the second label moves along
    for (const e of [A, B]) if (!ends.some((x) => same(x, e))) ends.push(e);
  }
  const solids = [...LAYERS.values()].filter((l) => l.solid && l.g.visible);
  for (const e of ends) { const l = solids.find((l) => l.jointsPts.some((x) => same(x, e))); gBalls([e], l ? gCol(l.key) : GC.ring, th * 1.7); }
}
function goldR(a) { const st = a.nest ? null : S.steps.find((x) => x.n === a.step); return st ? st.R : maxVisibleR(); }
// A point's tag: a step of the golden nest (a number), a layer key, or "a×b" where an edge of layer a crosses one of layer b
const isX = (t) => typeof t === 'string' && t.includes('×');
function gCol(t) { if (typeof t === 'number') return tone(gBase(t)); if (isX(t)) return GC.ring; const L = LAYERS.get(t); return L ? tone(L.color) : GC.rule; }
function gNm(a, t, short) {
  if (typeof t === 'number') return (short ? G_SHORT : G_NAME)[t];
  if (isX(t)) return t.split('×').map((k) => gNm(a, k, short)).join(' × ');
  const L = LAYERS.get(t); return (a.names && a.names[t]) || (L ? L.label.replace(/^The /, '').replace(/^\w/, (c) => c.toLowerCase()) : t);
}
const gPt = (a, j) => { const t = a.points[j][0]; return isX(t) ? 'where the ' + t.split('×').map((k) => gNm(a, k)).join(' and the ') + ' cross' : 'the ' + gNm(a, t) + ' corner'; };
const gSw = (a, t) => '<span class="gsw" style="background:' + gCol(t) + '"></span>';
function drawGold() {
  gClear();
  const a = goldAspect(); if (!a || S.preset !== goldNest(a)) { invalidate(); return; }
  const R = goldR(a), r = 0.015 * R + 0.015, P = gPts(a);
  if (a.kind === 'line' || a.kind === 'plane') {
    if (a.kind === 'line') {   // the other copies of the line, thin
      const ends = [P[0], P[P.length - 1]], seen = [], segs = [];
      for (const M of GROUPS[a.symmetry] || []) {
        const q = ends.map((p) => apply(M, p));
        if (dist(q[0], ends[0]) + dist(q[1], ends[1]) < 1e-9 || dist(q[0], ends[1]) + dist(q[1], ends[0]) < 1e-9) continue;
        if (seen.some((o) => dist(o[0], q[0]) + dist(o[1], q[1]) < 1e-9 || dist(o[0], q[1]) + dist(o[1], q[0]) < 1e-9)) continue;
        seen.push(q); segs.push(q);
      }
      if (segs.length) gStruts(segs, GC.rule, r * 0.32, segs.length > 30 ? 0.3 : 0.55);   // many copies: fainter
      gStruts([[P[0], P[P.length - 1]]], GC.rule, r * 0.5);
    } else {
      (a.rules || []).forEach((l, i) => gStruts([[P[l[0]], P[l[l.length - 1]]]], a.ruleLayers ? gCol(a.ruleLayers[i]) : GC.rule, r * (a.ruleLayers ? 0.55 : 0.4), 0.8));
      for (const o of a.outlines || []) gStruts(o.map((j, t) => [P[j], P[o[(t + 1) % o.length]]]), gCol(a.points[o[0]][0]), r * 0.7);
      const big = (a.outlines || []).slice(-1)[0];
      if (big) {   // the plane, faintly
        const pos = []; for (let t = 1; t < big.length - 1; t++) pos.push(...P[big[0]], ...P[big[t]], ...P[big[t + 1]]);
        const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.MeshBasicMaterial({ color: GC.fill, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }));
        m.renderOrder = 4; goldGroup.add(m);
      }
    }
    const c = a.cuts[Math.min(S.goldCut, a.cuts.length - 1)], A = P[c.from], B = P[c.at], C = P[c.to];
    gStruts([[A, B]], GC.long, r); if (GC.dashed) gDashes(B, C, GC.short, r); else gStruts([[B, C]], GC.short, r);
    gRing(B, sub(C, A), r);
    a.points.forEach(([st], j) => gBalls([P[j]], gCol(st), r * (j === c.at ? 1.9 : isX(st) ? 1.25 : 1.6)));
    gTag(lenT(dist(A, B)), mul(add(A, B), 0.5)); gTag(lenT(dist(B, C)), mul(add(B, C), 0.5));
  } else if (a.kind === 'figure') {
    drawFigure(a, r);
  } else if (a.kind === 'edges') {
    const d = unit(VIEW_DIRS.free);
    for (const [st] of a.edges) {
      const L = LAYERS.get(G_LAYER[st]); if (!L || !L.solid) continue;
      const s = L.solid, e = s.E.reduce((b, [i, j]) => { const m = mul(add(s.V[i], s.V[j]), 0.5), sc = dot(unit(m), d); return sc > b.sc ? { sc, seg: [s.V[i], s.V[j]] } : b; }, { sc: -2 });
      gStruts([e.seg], gBase(st), L.rad * 2.1); gBalls(e.seg, gBase(st), L.rad * 2.6);
      gTag(lenT(dist(...e.seg)), mul(add(...e.seg), 0.5));
    }
  } else if (a.kind === 'spheres') {
    for (const [st, which] of a.spheres) {
      const L = LAYERS.get(G_LAYER[st]); if (!L || !L.solid) continue;
      const f = sphereFacts(L.solid)[which];
      goldGroup.add(sphereViz(f.r, gBase(st), f.P, L.R * 0.025, 0.05, { center: f.C }));
      gTag(lenT(f.r), add(f.C, [0, f.r, 0]));
    }
  }
  invalidate();
}
function goldView(a) {
  if (a.view === 'pent' || a.view === 'tri' || a.view === 'sq') return VIEW_DIRS[a.view];
  if (Array.isArray(a.view)) return a.view;
  if (a.kind === 'line') {   // look square at the line, from the side the free view is on
    const P = gPts(a), u = unit(sub(P[P.length - 1], P[0])), m = mul(add(P[0], P[P.length - 1]), 0.5);
    let n = cross(u, len(m) > 1e-6 ? m : [0, 1, 0]); if (len(n) < 1e-6) n = cross(u, [1, 0, 0]);
    n = unit(n); if (dot(n, VIEW_DIRS.free) < 0) n = mul(n, -1);
    return len(m) > 1e-6 ? add(n, mul(unit(m), 0.35)) : n;   // a line through the center has its midpoint there: no direction to lean toward (unit(0) was NaN and blanked the model)
  }
  return VIEW_DIRS.free;
}
function selectGold(id, cut = 0, opts = {}) {
  const a = GOLD.aspects.find((x) => x.id === id);
  if (a && id === S.gold && cut !== S.goldCut && !opts.force) { S.goldCut = cut; drawGold(); renderGolden(); renderTour(); return; }   // another cut of the same aspect: keep the view
  if (!a || (id === S.gold && cut === S.goldCut && !opts.force)) { clearHighlight(); return; }
  if (a.nest) {   // another nest or fill: open it (with its option), dim its shells and draw the aspect there
    if (S.preset !== a.nest || (a.sub && S.sub[a.nest] !== a.sub)) { if (a.sub) S.sub[a.nest] = a.sub; setPreset(a.nest, true); }
    else if (S.gold) clearGold(false);
    S.gold = id; S.goldCut = cut; applyVisibility(); renderTour();
  } else {
    if (S.preset !== 'golden') setPreset('golden');
    if (a.inner && !S.inner) { S.inner = true; $('#inner').checked = true; buildNest(); }   // the cycle further in
    S.gold = id; S.goldCut = cut;
    const j = S.steps.findIndex((x) => x.n === a.step);
    go(j, false, true);
  }
  drawGold(); renderGolden(); syncClear();
  setSpin(false);   // hold still so the lit part stays square to the view (Spin turns it again)
  S.view = 'free'; document.querySelectorAll('#views button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  fitTo(goldR(a), false, goldView(a));
  setHash('golden-' + id);
  if (opts.row && matchMedia('(max-width: 820px)').matches) { setSheet(false, { focus: true }); return; }   // on a phone the sheet covers the model: the tour card carries the cut
  if (opts.focus !== false) { const b = document.querySelector('.gold-row[data-g="' + id + '"]'); if (b) b.focus({ preventScroll: true }); }
}
function clearGold(hash = true) {
  const had = !!S.gold; S.gold = null; S.goldCut = 0; gClear(); invalidate();
  if (had) { applyVisibility(); renderGolden(); if (hash) setHash('golden'); }
  syncClear();
}
// Clear the highlight: on the title card, on the bar it leaves when closed, and in the Golden tab. The view stays where it is; the tour card goes back to the step or nest.
function clearHighlight() {
  if (!S.gold) return;
  clearGold(false); renderTour(); setHash(S.preset !== 'golden' ? S.preset : S.i >= 0 ? stepHash(S.steps[S.i], S.i) : '');
}
function syncClear() { document.querySelectorAll('.clearHi').forEach((b) => b.setAttribute('aria-disabled', String(!S.gold))); }
function goldRowEq(a) {
  if (a.kind === 'line') { const P = gPts(a); return P.slice(1).map((p, i) => lenT(dist(P[i], p))).join(' · '); }
  if (a.kind === 'plane') { const P = gPts(a); return 'sides ' + a.outlines.map((o) => lenT(dist(P[o[0]], P[o[1]]))).join(', '); }
  if (a.kind === 'edges') return a.edges.map(([, v]) => lenT(exv(v))).join(' · ');
  if (a.kind === 'spheres') return 'r = ' + a.spheres.map(([, , v]) => lenT(exv(v))).join(' · ');
  return 'long ÷ short = ' + a.ratio;
}
function goldDetail(a) {
  const P = gPts(a), dl = (rows) => '<dl class="gfacts">' + rows.filter(Boolean).map(([t, d]) => '<dt>' + t + '</dt><dd>' + d + '</dd>').join('') + '</dl>';
  const pn = (j) => gSw(a, a.points[j][0]) + esc(gPt(a, j));
  let h = '<h3 id="gold-title">' + esc(a.title) + '</h3>';
  if (a.kind === 'line' || a.kind === 'plane') {
    const k = Math.min(S.goldCut, a.cuts.length - 1), c = a.cuts[k], lo = dist(P[c.from], P[c.at]), sh = dist(P[c.at], P[c.to]), target = exv(c.ratio);
    if (a.cuts.length > 1) h += '<div class="chips gcuts" role="group" aria-label="Cuts">' + a.cuts.map((q, i) => '<button data-gcut="' + i + '" aria-pressed="' + (i === k) + '">' + [q.from, q.at, q.to].map((j) => esc(gNm(a, a.points[j][0], true))).join(' · ') + ' <b>' + esc(q.ratio) + '</b></button>').join('') + '</div>';
    h += '<p class="gstate num">long ÷ short = ' + esc(c.ratio) + '</p>'
      + dl([['Where', esc(a.where)],
        ['Cut', pn(c.at) + ' cuts the line from ' + pn(c.from) + ' to ' + pn(c.to) + '.'],
        ['Long', '<span class="gk" style="background:' + GC.long + '"></span><span class="num">' + esc(lenT(lo)) + ' ≈ ' + fx(inU(lo), 4) + '</span>'],
        ['Short', '<span class="gk' + (GC.dashed ? ' dash' : '') + '" style="background:' + GC.short + '"></span><span class="num">' + esc(lenT(sh)) + ' ≈ ' + fx(inU(sh), 4) + '</span>'],
        a.kind === 'plane' ? ['Outlines', a.outlines.map((o) => gSw(a, a.points[o[0]][0]) + o.length + ' sides of ' + esc(lenT(dist(P[o[0]], P[o[1]])))).join('<br>')] : null,
        ['Exactly', esc(a.work)],
        ['Computed', '<span class="num">long ÷ short = ' + dec12(lo / sh) + '<br>' + esc(c.ratio) + ' = ' + dec12(target) + '</span><br><span class="muted">gap ' + (Math.abs(lo / sh - target) < 1e-15 ? '0' : Math.abs(lo / sh - target).toExponential(1)) + ', computer rounding</span>'],
        a.countText ? ['Copies', esc(a.countText.charAt(0).toUpperCase() + a.countText.slice(1)) + (a.kind === 'line' ? '; the thin lines are the others.' : '.')] : null]);
  } else if (a.kind === 'edges' || a.kind === 'spheres') {
    const list = a.kind === 'edges' ? a.edges.map(([st, v]) => [st, exv(v), 'edge']) : a.spheres.map(([st, w, v]) => [st, exv(v), w === 0 ? 'through the corners' : 'touching the edges']);
    h += '<p class="gstate num">each ÷ the one before = Φ</p>' + dl([['Where', esc(a.where)]])
      + '<div class="scroll"><table><thead><tr><th>Solid</th><th class="num">' + (a.kind === 'edges' ? 'Edge' : 'Radius') + '</th><th class="num">÷ before</th></tr></thead><tbody>'
      + list.map(([st, v, what], i) => '<tr><td><span class="gsw" style="background:' + gBase(st) + '"></span>' + esc(G_NAME[st]) + (a.kind === 'spheres' ? ', ' + what : '') + '</td><td class="num">' + esc(lenT(v)) + ' ≈ ' + fx(inU(v), 4) + '</td><td class="num">' + (i ? powT(v / list[i - 1][1]) : '') + '</td></tr>').join('') + '</tbody></table></div>'
      + dl([['Exactly', esc(a.work)]]);
  }
  if (a.kind === 'figure') {
    const lo = figLen(figLine(a, 'long')), sh = figLen(figLine(a, 'short')), target = exv(a.ratio);
    h += '<p class="gstate num">long ÷ short = ' + esc(a.ratio) + '</p>' + dl([['Where', say(a.where)],
      ['Long', cutKey(ratioKey(a.ratio)) + '<span class="num">' + esc(figLine(a, 'long')[3]) + '</span>'], ['Short', cutKey('one', GC.dashed) + '<span class="num">' + esc(figLine(a, 'short')[3]) + '</span>'], ['Unit', esc(figUnit(a))],
      ['Exactly', say(a.work)], ['Computed', '<span class="num">long ÷ short = ' + dec12(lo / sh) + '<br>' + esc(a.ratio) + ' = ' + dec12(target) + '</span>']]);
  }
  if (a.note) h += '<p class="gnote">' + esc(a.note) + '</p>';
  return h;
}
function goldCard(a) {   // the tour card while a Golden row is lit: the cut in short, its chips, the way back to the tour and to the working
  const P = gPts(a), g = GOLD.groups.find((x) => x.id === a.group), st = a.nest ? null : S.steps[S.i];
  let val = '', body = '', chips = '';
  if (a.kind === 'line' || a.kind === 'plane') {
    const k = Math.min(S.goldCut, a.cuts.length - 1), c = a.cuts[k], lo = dist(P[c.from], P[c.at]), sh = dist(P[c.at], P[c.to]);
    val = 'long ÷ short = ' + esc(c.ratio);
    if (a.cuts.length > 1) chips = '<div class="chips gcuts" role="group" aria-label="Cuts">' + a.cuts.map((q, i) => '<button data-gcut="' + i + '" aria-pressed="' + (i === k) + '">' + (i + 1) + ' · ' + esc(q.ratio) + '</button>').join('') + '</div>';
    body = '<p><span class="gk" style="background:' + GC.long + '"></span>' + esc(lenT(lo)) + ' ÷ <span class="gk' + (GC.dashed ? ' dash' : '') + '" style="background:' + GC.short + '"></span>' + esc(lenT(sh)) + ' ≈ ' + fx(lo / sh, 6) + '. ' + [c.from, c.at, c.to].map((j) => esc(gNm(a, a.points[j][0], true))).join(' → ') + '.</p>';
  } else if (a.kind === 'figure') {
    val = 'long ÷ short = ' + esc(a.ratio); body = '<p class="fine">' + esc(figUnit(a)) + '</p>';
  } else {
    val = 'each Φ times the last';
    body = '<p>' + esc(goldRowEq(a)) + '</p>';
  }
  return '<div class="tk">' + sw(GC.long) + '<span>Golden · ' + esc(g ? g.title : '') + (st ? ' · step ' + st.n : '') + '</span></div><h2>' + esc(a.title) + '</h2><p class="val">' + val + '</p>' + chips + body
    + '<p class="note">' + say(a.where) + '</p>'
    + '<div class="nav"><button id="goldBack">‹ ' + (a.nest ? esc(NESTS[a.nest].name) : 'The tour') + '</button><button id="goldWork">The working ›</button></div>' + (a.nest ? '' : dotsHtml());
}
function bindGoldCard(t) {
  t.querySelectorAll('[data-gcut]').forEach((b) => b.onclick = () => selectGold(S.gold, +b.dataset.gcut, { focus: false }));
  $('#goldBack').onclick = () => { if (S.preset === 'golden') go(S.i); else { clearGold(); renderTour(); setHash(S.preset); } };
  $('#goldWork').onclick = () => { setSheet(true); setTab('golden'); };
  if (S.preset === 'golden') bindDots();
}
function renderGolden() {
  const box = $('#pane-golden'); if (!box) return;
  const a = goldAspect(), had = box.contains(document.activeElement) ? document.activeElement.dataset.g || (document.activeElement.dataset.gcut !== undefined ? 'cut' : '') : '';
  const rows = (g) => GOLD.aspects.filter((x) => x.group === g.id).map((x) => '<li><button type="button" class="gold-row" data-g="' + x.id + '" aria-pressed="' + (x.id === S.gold) + '"><span class="gname">' + esc(x.title) + '</span><span class="geq num">' + esc(goldRowEq(x)) + '</span></button></li>').join('');
  let sect = null; const head = (g) => { const k = g.nest ? 'other' : 'golden'; if (k === sect) return ''; sect = k; return '<h3 class="gold-nest">' + (k === 'golden' ? esc(NESTS.golden.name) : 'The other nests and fills') + '</h3>'; };
  box.innerHTML = '<p class="fine">Golden cuts and ratios found so far in the golden nest and the other nests and fills, each checked in SymPy (tools/check-solids.py; tools/find-golden.py searches a nest for more). Lengths are in ' + esc(UNITS[S.meas].what) + '.</p>'
    + '<div id="gold-detail" class="gold-detail" aria-live="polite">' + (a ? goldDetail(a) : '<p class="fine">Pick a row. Its corners and lines light up on the model at the step that shows them: the ' + cutKey('phi') + 'long part solid, the ' + cutKey('one', true) + 'short part in dashes, with a ring on the cut point.'
      + ' The exact lengths and the ratio are worked out here.</p>') + '</div>'
    + '<div class="cbar">' + (a ? '<button type="button" id="gold-clear">Clear the highlight</button>' : '') + '<button type="button" id="gold-colors">Highlight colors</button></div>'
    + GOLD.groups.map((g) => head(g) + '<h4 class="gold-group">' + esc(g.title) + '</h4>' + (g.intro ? '<p class="fine">' + esc(g.intro) + '</p>' : '') + '<ul class="gold-list">' + rows(g) + '</ul>').join('')
    + (GOLD.searched ? '<p class="fine gold-searched">' + esc(GOLD.searched) + '</p>' : '')
    + '<p class="foot">By Giacomo Aureo. Made with AI.</p>';
  box.querySelectorAll('.gold-row').forEach((b) => b.onclick = () => selectGold(b.dataset.g, 0, { row: true }));
  box.querySelectorAll('[data-gcut]').forEach((b) => b.onclick = () => selectGold(S.gold, +b.dataset.gcut, { focus: false }));
  const cl = $('#gold-clear'); if (cl) cl.onclick = () => { clearHighlight(); $('#gold-colors').focus({ preventScroll: true }); };
  $('#gold-colors').onclick = () => { setTab('explore'); $('#sec-look').open = true; $('#hiColors').scrollIntoView({ block: 'center' }); const f = $('#hiColors input'); if (f) f.focus({ preventScroll: true }); };
  if (had === 'cut') { const b = box.querySelector('[data-gcut][aria-pressed="true"]'); if (b) b.focus({ preventScroll: true }); }
}

// ---------- shell ----------
window.addEventListener('beforeprint', buildNetSheet);   // Ctrl+P prints the nets sheet
const fitR = () => (S.preset === 'golden' && S.i >= 0 ? S.steps[S.i].R : maxVisibleR()) * (pinsShown() ? PIN_ROOM : 1);
const { setSheet, setTab } = bindShell(V, { tabs: ['explore', 'golden', 'numbers', 'make'], fitR, onTab: (t) => { if (t === 'make' && !$('#pane-make').innerHTML) renderMake(); if (t === 'golden') renderGolden(); updatePrintStats(); } });
new MutationObserver(syncHints).observe($('#sheet'), { attributes: true, attributeFilter: ['class'] });
new MutationObserver(syncHints).observe($('#tourBox'), { attributes: true, attributeFilter: ['hidden'] });
$('#sheetHint button').onclick = () => $('#tourShow').click();
function setStyle(v) { S.style = v; $('#style').value = v; $('#style2').value = v; for (const L of LAYERS.values()) styleLayer(L); $('#stLook').textContent = { struts: 'struts', glass: 'glass', solid: 'solid' }[v]; invalidate(); }

document.querySelectorAll('#views button').forEach((b) => b.onclick = () => setView(b.dataset.v));
$('#style').onchange = (e) => { setStyle(e.target.value); setHash(); }; $('#style2').onchange = (e) => { setStyle(e.target.value); setHash(); };
$('#spinSpeed').onchange = (e) => V.setSpinSpeed(e.target.value);
$('#sphN').onchange = (e) => { S.sphN = e.target.checked; renderSpheres(); };
$('#sphRuler').onchange = (e) => { S.sphRuler = e.target.checked; renderSpheres(); };
$('#sphRulerSteps').onchange = (e) => { S.rulerSteps = e.target.checked; renderSpheres(); };
document.querySelectorAll('[data-rl]').forEach((el) => el.onchange = () => { S.rulerLines[el.dataset.rl] = el.checked; renderSpheres(); });
$('#barFold').onclick = () => { S.barFold = !S.barFold; syncSpheres(); };
$('#spheres').onclick = $('#barSph').onclick = () => setSpheres(!spheresOn());
TRI.forEach((id) => $('#' + id).onchange = (e) => { S[id] = e.target.checked; S.sphOn = TRI.some((k) => S[k]); renderSpheres(); });
document.querySelectorAll('#barTri [data-sph]').forEach((b, i) => { b.firstElementChild.style.background = SPHC[i]; b.onclick = () => { S[b.dataset.sph] = !S[b.dataset.sph]; renderSpheres(); }; });   // with all three off the checker stays on, so the next one can be picked
$('#sphSolid').onchange = (e) => pickSphereSolid(e.target.value);
$('#cuts').onchange = (e) => { S.cuts = e.target.checked; S.cutsTouched = true; applyVisibility(); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyVisibility(); if (S.gold) drawGold(); if (nineSquareFit() && S.sphN) renderNine(); renderTour(); renderGolden(); syncHiColors(); });   // the line colors follow the scheme (tone)
document.querySelectorAll('.clearHi').forEach((b) => b.onclick = clearHighlight);
$('#colorEdit').onclick = () => { S.colorEdit = !S.colorEdit; renderLayersList(); };
$('#colorReset').onclick = () => { for (const L of LAYERS.values()) setLayerColor(L.key, null); recolored(); $('#colorEdit').focus(); };
$('#dimPast').onchange = (e) => { S.dimPast = e.target.checked; applyVisibility(); };
$('#inner').onchange = (e) => { S.inner = e.target.checked; rebuild(); setHash(); };
function applyUnitLabels() { $('#unitLine').textContent = UNITS[S.meas].line; $('#stUnit').textContent = UNITS[S.meas].short + ' = 1'; $('#unitSel').value = S.meas; }
$('#unitSel').innerHTML = Object.entries(UNITS).map(([k, u]) => '<option value="' + k + '">' + esc(u.label) + '</option>').join('');
$('#unitSel').onchange = (e) => { S.meas = e.target.value; S.size = null; applyUnitLabels(); if (S.preset === 'golden') rebuild(); else { buildPreset(S.preset); applyVisibility(); renderTour(); renderSphereSelect(); drawGold(); } renderNumbers(); renderGolden(); if ($('#pane-make').innerHTML) renderMake(); setHash(); };
$('#outer').onchange = (e) => { S.outer = +e.target.value; rebuild(); setHash(); };
addEventListener('hashchange', () => { if (!hashLock) fromHash(); });
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest('input,select,textarea'))) return;   // the tabs and the focused model use the arrow keys themselves
  if (S.preset !== 'golden') return;
  if (e.key === 'ArrowRight') go(Math.min(S.steps.length - 1, S.i + 1)); else if (e.key === 'ArrowLeft') go(S.i - 1);
});
V.onFrame((now) => anim ? stepAnim(now) : false);
V.onLabels(() => {   // each pinned label's leader runs from its point up to just above the model's outline (the fitted sphere), clamped to the screen
  const R = (S.preset === 'golden' && S.i >= 0 ? S.steps[S.i].R : maxVisibleR()), dd = camera.position.distanceTo(controls.target), k = innerHeight / 2 / Math.tan(camera.fov * DEG / 2);
  const c = controls.target.clone().project(camera), cy = (1 - c.y) / 2 * innerHeight, top = cy - R / Math.sqrt(Math.max(1e-6, dd * dd - R * R)) * k;
  const v = new THREE.Vector3();
  for (const L of LAYERS.values()) if (L.g.visible && L.tagObjs) for (const o of L.tagObjs) {
    if (!o.userData.pin) continue;
    o.getWorldPosition(v); v.project(camera);
    const y = (1 - v.y) / 2 * innerHeight, lead = Math.max(28, Math.min(y - 30, y - top + 10));
    o.element.style.setProperty('--lead', Math.round(lead) + 'px');
  }
});
V.onLabels(() => { if (labelObjs.length) { const k = innerHeight / 2 / Math.tan(camera.fov * DEG / 2), dd = camera.position.distanceTo(controls.target); labelObjs.forEach((o) => { o.visible = o.userData.rad / dd * k > 72; }); } });

// ---------- start ----------
applyUnitLabels(); renderNests(); renderHiColors(); buildNest(); applyVisibility(); renderTour(); renderSphereSelect(); renderNumbers(); renderGolden(); setStyle('struts');
$('#stNest').textContent = NESTS.golden.name;
camera.position.set(...mul(unit(VIEW_DIRS.free), distFor(S.steps[S.steps.length - 1].R)));
if (location.hash) fromHash(); else buildIn();
V.start();
if (!DATA) { $('#dataWhy').textContent = dataWhy; $('#dataNote').hidden = false; $('#dataRetry').onclick = () => location.reload(); }
loaded('__psReady');
window.__ps = { goldGroup, checkLayers, sphereLayers, layerFacts, spheresOn, CUST, HI, recolor, tone, dimTone, liftTone, hiTone, minRatio, rgbOf, apart, selectGold, clearGold, clearHighlight, drawGold, GC, GOLD, GROUPS, exv, nineSquareFit, nineGeom, printMesh, printPlan, stlBinary, snapshot, S, LAYERS, eT, eV, sym, overlapVol, dodecaFill, tetraFacts, cubeFacts, tetIcosaFacts, go, setPreset, setStyle, setView, BASE, S0, spikes, stellCycle, sphereFacts, render: () => { applyOffset(); renderer.render(scene, camera); labelR.render(scene, camera); }, controls, camera };
}
