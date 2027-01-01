// archimedean-layers.js · what the Archimedean Solids page can lay over a solid: its spheres, length labels, its dual, the tetrahedron round it, a snub's mirror image and another solid to compare with.
// Also the near miss with its cap slider. initLayers(ctx) gets the page's state and drawing helpers from js/archimedean-solids.js; draw() runs after every change of the model.
import { THREE, CSS2DObject } from './viewer3d.js?v=7';
import { add, mul, len, unit, dot, dist } from './polyhedra.js';
import { solidFor, snubOf, faceArea } from './archimedean-math.js?v=1';
import { dualOf, flatFace, capTurned, nearMiss, middle } from './archimedean-forms.js?v=1';

export const LAYER_DEFAULTS = { sph: '', labels: false, dual: 'off', pair: 'off', tet: false, near: null, cmp: '', by: 'edge', gold: '', fill: '', size: 0, gap: 0, tour: -1 };   // sph: the spheres shown, 'corner mid in3 in6'
const TET_C = '#2e8b57', DUAL_C = '#c0457a', PAIR_C = '#2f78c4', CMP_C = '#c8452f';
export function initLayers(ctx) {
  const { S, D, V, G, num, exactOf, low, article, esc, dec, colorOf, glyph, POLY, SIZE, HOLD_C, $, $$, entryOf, platonic, everything, modelOf, faceMesh, geoOf, names } = ctx, { CYL, BALL, strutMatrices, ballMatrices } = V;
  const L = new THREE.Group(); V.world.add(L);
  const solo = () => S.near === null && !S.fill;   // one of the 13 is what is drawn
  const chosen = (k) => S.sph.split(' ').includes(k);
  const duals = new Map(), dualFor = (id) => { const key = id + S.hand; if (!duals.has(key)) duals.set(key, dualOf(modelOf(id))); return duals.get(key); };
  function clear() { L.traverse((o) => { if (o.isMesh || o.isLineSegments) { if (o.geometry !== CYL && o.geometry !== BALL) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); o.material.dispose(); } if (o.isCSS2DObject) o.element.remove(); }); L.clear(); }

  // ---------- the spheres ----------
  const COR = '#b98a2f';
  // the radii of what is shown, in edges: through the corners, touching the (nearest) edges, touching each kind of face
  function radii() {
    const e = ctx.at(), out = [];
    if (S.near !== null) { const m = entryOf(D.nearMiss.of); return [{ key: 'corner', name: 'Through the corners', r: num(m.cornerRadius), t: m.cornerRadius, color: COR }]; }
    if (e) { out.push({ key: 'corner', name: 'Through the corners', r: num(e.cornerRadius), t: e.cornerRadius, color: COR }, { key: 'mid', name: 'Touching the edges', r: num(e.edgeRadius), t: e.edgeRadius, color: HOLD_C }); for (const f of e.faces) out.push({ key: 'in' + f.n, n: f.n, name: 'Touching the ' + POLY[f.n][1], r: num(f.distance), t: f.distance, color: colorOf(f.n) }); return out; }
    const h = ctx.here(); out.push({ key: 'corner', name: 'Through the corners', r: h.f.corner, color: COR }, { key: 'mid', name: 'Touching the nearest edges', r: h.f.nearest, color: HOLD_C });
    ctx.kindSides().forEach(({ n, distance, two }) => out.push({ key: 'in' + n, n, name: 'Touching ' + (two ? 'the nearest ' : '') + POLY[n][1], r: distance, color: colorOf(n) })); return out;
  }
  const BALL_G = new THREE.SphereGeometry(1, 56, 36);
  function drawSpheres(k) {
    for (const s of radii()) if (chosen(s.key)) {
      const m = new THREE.Mesh(BALL_G.clone(), new THREE.MeshStandardMaterial({ color: s.color, transparent: true, opacity: s.key === 'corner' ? 0.14 : 0.32, depthWrite: false, roughness: 0.6 })); m.scale.setScalar(s.r * k); m.renderOrder = 3; L.add(m);
      const pts = touching(s, k); if (pts.length) { const dots = new THREE.InstancedMesh(BALL, new THREE.MeshBasicMaterial({ color: s.color }), pts.length); ballMatrices(dots, pts, 0.034); L.add(dots); }
    }
  }
  const touched = (m, s) => m.F.filter((f) => f.idx.length === s.n && dot(f.n, m.V[f.idx[0]]) < s.r * (1 + 1e-6));   // between stops, faces with as many sides can lie farther out
  const midsAt = (m, s) => m.E.map(([a, b]) => middle([m.V[a], m.V[b]])).filter((p) => Math.abs(len(p) / s.r - 1) < 1e-6);   // the folds of a bent square can lie nearer in, and are left out
  function touching(s, k) {   // where a sphere meets the solid
    const m = ctx.drawn(), at = (p) => mul(p, k);
    if (s.key === 'corner') return m.V.map(at); if (s.key === 'mid') return midsAt(m, s).map(at);
    return touched(m, s).map((f) => at(mul(f.n, dot(f.n, m.V[f.idx[0]]))));
  }

  // ---------- length labels: lines from the center, drawn through the faces ----------
  const near = (P) => P.reduce((a, b) => (dot(b, [0.45, 0.33, 0.9]) / len(b) > dot(a, [0.45, 0.33, 0.9]) / len(a) ? b : a));
  const tag = (text, pos) => { const d = document.createElement('div'); d.className = 'tag'; d.textContent = text; const o = new CSS2DObject(d); o.position.set(...pos); L.add(o); };
  function line(a, b, color, r = 0.016) { const m = new THREE.InstancedMesh(CYL, new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true }), 1); strutMatrices(m, [[a, b]], r); m.renderOrder = 9; L.add(m); }
  function dots(P, color, r) { const m = new THREE.InstancedMesh(BALL, new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true }), P.length); ballMatrices(m, P, r); m.renderOrder = 10; L.add(m); }
  function drawLabels(k) {
    const m = ctx.drawn(), P = m.V.map((p) => mul(p, k)), say = (s) => ctx.lengthText(s.r, s.t), o = [0, 0, 0];
    const spots = { corner: () => near(P), mid: () => { const mids = midsAt(m, radii().find((s) => s.key === 'mid')).map((p) => mul(p, k)), side = mids.filter((p) => p[0] < -0.2 && p[2] > 0); return near(side.length ? side : mids); } };
    for (const s of radii()) { const p = spots[s.key] ? spots[s.key]() : (() => { const c = touched(m, s).map((f) => mul(f.n, dot(f.n, P[f.idx[0]]))), up = c.filter((q) => (s.n % 4 === 2 ? q[0] > 0 : q[1] < 0) && q[2] > 0); return near(up.length ? up : c); })(); line(o, p, s.color); tag(innerWidth > 820 ? 'to ' + (s.key === 'corner' ? 'a corner ' : s.key === 'mid' ? 'an edge ' : article(POLY[s.n][0]) + ' ') + say(s) : (s.key === 'corner' ? 'corner ' : s.key === 'mid' ? 'edge ' : POLY[s.n][0] + ' ') + say(s).split(' = ').pop(), mul(p, 1.05)); }
    if (ctx.at() || S.near !== null) { const e = m.E.map((x) => x).sort((a, b) => dot(add(P[b[0]], P[b[1]]), [0.2, 0.9, 0.5]) - dot(add(P[a[0]], P[a[1]]), [0.2, 0.9, 0.5]))[0]; line(P[e[0]], P[e[1]], CMP_C, 0.03); tag('edge length ' + ctx.lengthText(1, '1'), mul(middle([P[e[0]], P[e[1]]]), 1.08)); }
  }

  // ---------- other solids laid over it ----------
  function wire(s, k, color, r, at = [0, 0, 0]) { const P = s.V.map((p) => add(mul(p, k), at)), mat = () => new THREE.MeshStandardMaterial({ color, metalness: 0.2, roughness: 0.5 }), a = new THREE.InstancedMesh(CYL, mat(), s.E.length), b = new THREE.InstancedMesh(BALL, mat(), P.length); strutMatrices(a, s.E.map(([i, j]) => [P[i], P[j]]), r); ballMatrices(b, P, r * 1.45); L.add(a, b); }
  function skin(s, F, k, color, opacity) {
    const g = geoOf(F.reduce((a, f) => a + f.idx.length - 2, 0)); let i = 0; for (const f of F) for (let j = 1; j < f.idx.length - 1; j++) for (const q of [0, j, j + 1]) { g.attributes.position.setXYZ(i, ...mul(s.V[f.idx[q]], k)); g.attributes.normal.setXYZ(i++, ...f.n); }
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.6, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: opacity < 1 ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })); m.renderOrder = 4; L.add(m);
  }
  const cmpModel = () => { const e = entryOf(S.cmp) || platonic(S.cmp); return e && (e.corners ? snubOf(e, names, S.hand) : solidFor(e, names)); };
  const facts = new Map();   // corner radius, edge radius, area and volume of any solid at edge 1
  const factsOf = (id) => { if (!facts.has(id)) { const e = entryOf(id) || platonic(id), s = entryOf(id) ? modelOf(id) : solidFor(e, names), area = s.F.reduce((a, f) => a + faceArea(s, f), 0), volume = s.F.reduce((a, f) => a + faceArea(s, f) * dot(f.n, f.c) / 3, 0); facts.set(id, { corner: len(s.V[0]), mid: len(middle(s.E[0].map((i) => s.V[i]))), area, volume, round: Math.cbrt(36 * Math.PI * volume * volume) / area }); } return facts.get(id); };
  const BY = { edge: ['Equal edges', () => 1], corner: ['Equal corner spheres', (f) => f.corner], volume: ['Equal volumes', (f) => Math.cbrt(f.volume)] };
  const cmpScale = () => BY[S.by][1](factsOf(S.id)) / BY[S.by][1](factsOf(S.cmp));   // the other's edge ÷ this one's
  const drawnCmp = () => !!(S.cmp && ctx.at() && solo());
  // side: the mirror image stands beside the solid
  const side = () => S.pair === 'side' && ctx.at() && ctx.at().chiral && solo();
  // the regular tetrahedron round the solid: its faces lie in the planes of four of the solid's faces, those across the four three-fold axes of a tetrahedron.
  // Those faces come in two sets of four; where the sets differ (the truncated tetrahedron) the nearer one gives the tetrahedron it was cut from.
  const AXES = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], tetOn = () => !!(S.tet && ctx.at() && solo());
  function tetOf(m) {
    const sets = [1, -1].map((q) => { const N = AXES.map((a) => mul(unit(a), q)), F = N.map((n) => m.F.find((f) => dot(f.n, n) > 1 - 1e-9)), d = dot(F[0].n, m.V[F[0].idx[0]]); return { F, d, n: F[0].idx.length, V: N.map((n) => mul(n, -3 * d)) }; });
    const t = sets[0].d < sets[1].d - 1e-9 ? sets[0] : sets[1]; return { ...t, E: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]], edge: 2 * Math.sqrt(6) * t.d };
  }
  function reach() { let r = 1; if (S.fill) return ctx.space.reach(); if (tetOn()) r = 3 * tetOf(modelOf(S.id)).d / factsOf(S.id).corner; if (side()) r = Math.max(r + 1.15, 2.25); if (ctx.at() && solo() && S.dual !== 'off') r = Math.max(r, Math.max(...dualFor(S.id).V.map(len)) / num(ctx.at().cornerRadius)); if (drawnCmp()) r = Math.max(r, factsOf(S.cmp).corner * cmpScale() / factsOf(S.id).corner); return r; }
  function draw() {
    clear(); if (S.fill) { G.position.x = L.position.x = 0; G.visible = true; return; } const e = ctx.at(), k = ctx.scaleNow(), off = side() ? 1.15 * SIZE : 0; G.position.x = L.position.x = -off; G.visible = !(e && S.near === null && S.dual === 'alone'); ctx.centerMark.position.x = -off;
    if (S.sph) drawSpheres(k); if (S.labels && !S.gold) drawLabels(k); if (S.gold) ctx.golden.draw(k);
    if (!e || S.near !== null) return;
    const thin = Math.min(0.04, 0.05 * k), before = L.children.length;
    if (S.dual !== 'off') { const d = dualFor(S.id), alone = S.dual === 'alone', glass = S.look !== 'solid'; if (S.look !== 'struts') skin(d, d.F, k, alone ? '#d9a8bd' : DUAL_C, alone ? (glass ? 0.62 : 1) : 0.16); wire(d, k, DUAL_C, thin * (alone ? 0.7 : 0.55)); }
    if (S.tet) { const m = modelOf(e.id), t = tetOf(m); wire(t, k, TET_C, thin * 0.8); skin(m, t.F, k * 1.002, TET_C, 0.75); }
    if (e.chiral && S.pair !== 'off') { const s = snubOf(e, names, S.hand === 'left' ? 'right' : 'left'); if (off) { for (const f of e.faces) skin(shift(s, 2 * off / k), s.F.filter((x) => x.idx.length === f.n), k, colorOf(f.n), S.look === 'glass' ? 0.7 : 1); wire(s, k, colorOf('edge'), thin * 0.6, [2 * off, 0, 0]); } else wire(s, k, PAIR_C, thin * 0.6); }
    if (drawnCmp()) wire(cmpModel(), k * cmpScale(), CMP_C, thin * 0.5);
    if (ctx.turned() && L.children.length > before) { const q = new THREE.Group(); q.rotation.y = Math.PI / 2; q.add(...L.children.slice(before)); L.add(q); }   // a quarter turn swaps the two ways a tetrahedron stands
  }
  const shift = (s, x) => ({ ...s, V: s.V.map((p) => add(p, [x, 0, 0])) });

  // ---------- the near miss ----------
  let nearFull = null;
  function buildNear() {   // the two parts, with the octagons between them while the cap is on its way
    const s = modelOf(D.nearMiss.of), k = SIZE / len(s.V[0]), parts = capTurned(s, S.near), part = S.near > 0 && S.near < 45, meshes = [];
    const ring = s.V.map((p, i) => i).filter((i) => Math.abs(s.V[i][1] - 0.5) < 1e-9).sort((a, b) => Math.atan2(s.V[a][2], s.V[a][0]) - Math.atan2(s.V[b][2], s.V[b][0]));
    if (S.look !== 'struts') for (const n of [3, 4, ...(part ? [8] : [])]) {
      const list = parts.flatMap((p, i) => (n === 8 ? [{ p, f: { idx: i ? [...ring].reverse() : ring, n: [0, i ? 1 : -1, 0] } }] : p.F.filter((f) => f.idx.length === n).map((f) => ({ p, f })))), g = geoOf(list.length * (n - 2)); let i = 0;
      for (const { p, f } of list) for (let j = 1; j < n - 1; j++) for (const q of [0, j, j + 1]) { g.attributes.position.setXYZ(i, ...mul(p.V[f.idx[q]], k)); g.attributes.normal.setXYZ(i++, ...f.n); }
      const m = faceMesh(g); m.userData.n = n; meshes.push(m);
    }
    const segs = parts.flatMap((p) => p.E.map(([a, b]) => [mul(p.V[a], k), mul(p.V[b], k)]));
    return { k, segs, meshes, pts: segs.flat() };
  }
  const nearSolid = () => nearFull || (nearFull = nearMiss(modelOf(D.nearMiss.of)));

  // ---------- controls ----------
  const chips = (attr, list, label) => '<div class="chips" role="group" aria-label="' + label + '">' + list.map(([k, t]) => '<button type="button" data-' + attr + '="' + k + '" aria-pressed="false">' + t + '</button>').join('') + '</div>';
  const sections = '<details class="sec" id="sec-spheres"><summary>Spheres and lengths <span id="stSph"></span></summary><div class="secBody"><div id="sphRows"></div><p class="fine" id="sphNote"></p><label class="tog"><input type="checkbox" id="lengths"> Lengths on the model</label></div></details>'
    + '<details class="sec" id="sec-dual"><summary>Dual, tetrahedron, mirror image <span id="stDual"></span></summary><div class="secBody"><h3>Dual</h3>' + chips('dual', [['off', 'Off'], ['with', 'With the solid'], ['alone', 'On its own']], 'Dual') + '<div id="dualText"></div><h3>Tetrahedron round it</h3><label class="tog"><input type="checkbox" id="tet"> <span class="sw" style="background:' + TET_C + '"></span> Show it</label><p class="fine" id="tetText"></p><h3>Mirror image</h3>' + chips('pair', [['off', 'Off'], ['side', 'Side by side'], ['over', 'Laid over']], 'Mirror image') + '<p class="fine" id="pairText"></p></div></details>'
    + '<details class="sec" id="sec-near"><summary>The near miss <span id="stNear"></span></summary><div class="secBody"><p class="fine">' + esc(D.nearMiss.text) + '</p><label for="nearU">Turn the cap <b class="kval" id="nearDeg"></b></label><input type="range" class="kin" id="nearU" min="0" max="45" step="0.5"><button type="button" id="nearEnd">Back to the solids</button></div></details>';
  let rowKey = '';
  function bind() {
    $$('[data-dual]').forEach((b) => b.onclick = () => { S.dual = b.dataset.dual; ctx.relayer(); }); $$('[data-pair]').forEach((b) => b.onclick = () => { S.pair = b.dataset.pair; ctx.relayer(); });
    $('#tet').onchange = (e) => { S.tet = e.target.checked; ctx.relayer(); };
    $('#lengths').onchange = (e) => { S.labels = e.target.checked; ctx.relayer(); };
    $('#nearU').oninput = (e) => { let v = +e.target.value; if (v < 1.5) v = 0; if (v > 43.5) v = 45; ctx.setNear(v); }; $('#nearU').onchange = () => ctx.setHash(); $('#nearEnd').onclick = () => { ctx.setNear(null); ctx.setHash(); $('#nearU').focus(); };
  }
  function sync() {
    const list = radii(), key = list.map((s) => s.key + s.name).join();
    if (rowKey !== key) {
      rowKey = key; $('#sphRows').innerHTML = list.map((s) => '<label class="tog"><input type="checkbox" data-sph="' + s.key + '"> <span class="sw"></span> ' + s.name + ' <small></small></label>').join('');
      $$('[data-sph]').forEach((el) => el.onchange = () => { S.sph = [...S.sph.split(' ').filter((k) => k && k !== el.dataset.sph), ...(el.checked ? [el.dataset.sph] : [])].join(' '); ctx.relayer(); });
    }
    list.forEach((s, i) => { const row = $('#sphRows').children[i]; row.firstChild.disabled = !!S.fill; row.firstChild.checked = chosen(s.key); row.querySelector('.sw').style.background = s.color; row.querySelector('small').textContent = ctx.lengthText(s.r, s.t); });
    const e = ctx.at() && solo() ? ctx.at() : null, faces = list.filter((s) => s.n).length;
    $('#sphNote').textContent = faces > 1 ? 'There is one sphere for each kind of face. They sit at different distances from the center, so no single sphere touches them all.' + (e ? ' The dual does have one.' : '') : '';
    $('#lengths').checked = S.labels; $('#lengths').disabled = !!S.fill; $('#stSph').textContent = S.sph || S.labels ? 'on' : 'off';
    $$('[data-dual]').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.dual === S.dual)); b.disabled = !e; }); $$('[data-pair]').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.pair === S.pair)); b.disabled = !(e && e.chiral); });
    $('#stDual').textContent = (e && [S.dual !== 'off' && 'dual', S.tet && 'tetrahedron', e.chiral && S.pair !== 'off' && 'mirror image'].filter(Boolean).join(', ')) || 'off';
    $('#tet').checked = S.tet; $('#tet').disabled = !e; const t = e && tetOf(modelOf(e.id));
    $('#tetText').textContent = !e ? 'Shows for the 13 solids.' : 'Each of the 13 fits in a regular tetrahedron with four of its faces flat against the tetrahedron’s four: here ' + (t.n === 3 ? 'triangles' : 'hexagons') + '. ' + (e.id === D.start ? 'It is the tetrahedron the solid is cut from, with edge ' : 'Its edge is ') + ctx.lengthText(t.edge) + '.';
    $('#dualText').innerHTML = !e ? '<p class="fine">Shows for the 13 solids. Go to a stop that is one of them.</p>' : S.dual === 'off' ? '<p class="fine">A corner over every face and a face for every corner: ' + esc(D.duals[e.id].name) + '.</p>' : dualHtml(e);
    $('#pairText').textContent = e && e.chiral ? 'The two hands are mirror images, and no turn makes one into the other.' : 'Only the snub cube and the snub dodecahedron differ from their mirror image.';
    $('#nearU').value = S.near === null ? 0 : S.near; $('#nearDeg').textContent = S.near === null ? '' : S.near + '°'; $('#stNear').textContent = S.near === null ? 'off' : S.near + '°'; $('#nearEnd').disabled = S.near === null;
  }
  const deg = (x) => { const r = Math.round(x * 100) / 100; return r + '°'; };
  function dualHtml(e) {
    const d = dualFor(e.id), f = flatFace(d, d.F[0]), xs = f.pts.map((p) => p[0]), ys = f.pts.map((p) => p[1]), x0 = Math.min(...xs), W = Math.max(...xs) - x0, H = Math.max(...ys), k = 150 / Math.max(W, 1.4 * H), info = D.duals[e.id], uniqN = (a) => a.reduce((o, x) => (o.some((y) => Math.abs(x - y) < 1e-6) ? o : [...o, x]), []);
    const rh = f.pts.length === 4 && uniqN(f.sides).length === 1 ? [dist([...f.pts[0], 0], [...f.pts[2], 0]), dist([...f.pts[1], 0], [...f.pts[3], 0])].sort((a, b) => b - a) : null;
    return '<p><b>' + esc(info.name) + '</b>: ' + d.V.length + ' corners, ' + d.E.length + ' edges, ' + d.F.length + ' equal faces, ' + esc(info.faces) + '.</p><svg class="flat" viewBox="-6 -6 ' + (W * k + 12).toFixed(1) + ' ' + (H * k + 12).toFixed(1) + '" width="' + (W * k + 12).toFixed(0) + '" role="img" aria-label="One face of the dual"><polygon points="' + f.pts.map(([x, y]) => ((x - x0) * k).toFixed(2) + ',' + ((H - y) * k).toFixed(2)).join(' ') + '"/></svg>'
      + '<p class="fine">Angles ' + uniqN(f.angles).sort((a, b) => a - b).map(deg).join(', ') + '. Sides ' + uniqN(f.sides).sort((a, b) => a - b).map((x) => dec(x, 3)).join(', ') + ' of the solid’s edge.' + (rh ? ' Diagonals ' + (e.id === 'icosidodecahedron' ? 'Φ : 1, a golden rhombus.' : '√2 : 1.') : '') + ' It shares the sphere that touches the edges, where each of its edges crosses one of the solid’s at a right angle.</p>';
  }
  // ---------- comparing, on the Numbers tab ----------
  function compareHtml() {
    const opt = (list) => list.filter((x) => x.id !== S.id).map((x) => '<option value="' + x.id + '"' + (x.id === S.cmp ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('');
    const head = '<h3>Compare</h3><label class="field"><span>With</span><select id="cmp"><option value="">None</option><optgroup label="Archimedean">' + opt(D.solids) + '</optgroup><optgroup label="Platonic">' + opt(D.platonic) + '</optgroup></select></label><label class="field"><span>At</span><select id="cmpBy">' + Object.entries(BY).map(([k, [t]]) => '<option value="' + k + '"' + (k === S.by ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>';
    if (!S.cmp || S.cmp === S.id) return head;
    const a = factsOf(S.id), b = factsOf(S.cmp), k = cmpScale(), row = (n, x, y) => '<tr><td>' + n + '</td><td class="num">' + dec(x, 3) + '</td><td class="num">' + dec(y, 3) + '</td><td class="num">' + dec(x / y, 3) + '</td></tr>', nameB = (entryOf(S.cmp) || platonic(S.cmp)).name;
    return head + '<div class="scroll"><table><thead><tr><th>Measure</th><th class="num">This</th><th class="num">' + esc(nameB) + '</th><th class="num">Ratio</th></tr></thead><tbody>' + row('Edge', 1, k) + row('Corner radius', a.corner, b.corner * k) + row('Edge radius', a.mid, b.mid * k) + row('Area', a.area, b.area * k * k) + row('Volume', a.volume, b.volume * k ** 3) + row('Roundness', a.round, b.round) + '</tbody></table></div><p class="fine">In edges of the ' + low(entryOf(S.id).name) + '. The ' + low(nameB) + ' is drawn over it in red.</p>';
  }
  function bindCompare() { for (const [id, k] of [['#cmp', 'cmp'], ['#cmpBy', 'by']]) { const el = $(id); if (el) el.onchange = () => { S[k] = el.value; ctx.relayer(); $(id).focus({ preventScroll: true }); }; } }
  return { L, line, tag, wire, skin, dots, cmpFactor: () => 1 / cmpScale(), draw, clear, reach, sections, bind, sync, radii, buildNear, nearSolid, nearShape: () => (S.near === 45 ? nearSolid() : modelOf(D.nearMiss.of)), dualFor, tetOf, factsOf, compareHtml, bindCompare };
}
