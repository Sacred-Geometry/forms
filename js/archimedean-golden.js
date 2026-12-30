// archimedean-golden.js · the Golden tab of the Archimedean Solids page: each row of the data's `golden` lights one ratio on the model, with its working.
// Every point, length and ratio in the data is checked in tools/check-archimedean.py.
import { THREE } from './viewer3d.js?v=7';
import { sub, mul, len, dot, dist } from './polyhedra.js';
import { middle } from './archimedean-forms.js?v=1';

// the kinds of line and the points: each has a color of its own on the page (`gLong` … `gPoint` in BASE), so nothing here is drawn in a color the visitor can't change
const KEY = { long: 'gLong', short: 'gShort', mid: 'gMid', extra: 'gExtra', point: 'gPoint' }, WORD = { long: 'gold', short: 'red', mid: 'blue', extra: 'purple' };
export function initGolden(ctx) {
  const { S, D, num, esc, $, $$, platonic, entryOf } = ctx, LY = () => ctx.layers();
  const aspect = (id = S.gold) => D.golden.aspects.find((a) => a.id === id);
  let before = null;   // the settings a row changed, to put back when it is cleared
  const SETS = ['tet', 'dual', 'cmp', 'by', 'sph', 'pair', 'hand', 'ghost'];
  function unlight() {   // drop the row and what it switched on, unless the visitor has changed it since
    if (S.gold && before) for (const k of SETS) if (S[k] === before.set[k]) S[k] = before.was[k];
    S.gold = ''; before = null;
  }
  function light(id) {
    const a = aspect(id); if (!a) return; unlight();
    if (a.solid) ctx.pick(a.solid); else ctx.goStop(a.slide.from, a.slide.move, a.slide.stop);
    const was = Object.fromEntries(SETS.map((k) => [k, S[k]])), set = { ...was, tet: false, dual: a.dual || 'off', cmp: a.compare || '', by: 'edge', sph: a.sph || '', pair: 'off', hand: a.hand || S.hand, ghost: a.wire ? false : S.ghost };
    before = { was, set }; Object.assign(S, set); S.gold = id; ctx.rebuild();
  }
  const raw = (a) => (a.solid ? num(entryOf(a.solid).coordinates.edge) : num(platonic(a.slide.from).coordinates.edge));
  const plane = (P, kind) => { const g = new THREE.BufferGeometry().setFromPoints([0, 1, 2, 0, 2, 3].slice(0, P.length === 3 ? 3 : 6).map((i) => new THREE.Vector3(...P[i]))); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: hue(kind), transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 6; LY().L.add(m); mark(kind); };
  const hue = (kind) => (kind === 'ball' ? (ctx.picked(KEY.mid) ? ctx.colorOf(KEY.mid) : '#7aa7d8') : ctx.colorOf(KEY[kind]));   // the sphere is a paler blue until the blue is changed
  const mark = (kind) => { LY().L.children.at(-1).material.userData.kind = kind; };   // the part just added, for recolor()
  const line = (p, q, kind, r) => { LY().line(p, q, hue(kind), r); mark(kind); }, dots = (P, kind, r) => { LY().dots(P, hue(kind), r); mark(kind); };
  // a color word in the data, {mid} and so on: a swatch and the word, or the swatch alone once the visitor has picked another color
  const key = (kind) => '<span class="gk" style="background:var(--' + KEY[kind] + ')"></span><span class="gw" data-kind="' + kind + '">' + (ctx.picked(KEY[kind]) ? '' : WORD[kind]) + '</span>';
  const say = (t) => esc(t).replace(/\{(\w+)\}/g, (m, kind) => (WORD[kind] ? key(kind) : m));
  function recolor() {   // colors alone, so a pick shows while it is dragged
    LY().L.traverse((o) => { if (o.material && o.material.userData.kind) o.material.color.set(hue(o.material.userData.kind)); });
    $$('.gw').forEach((e) => { e.textContent = ctx.picked(KEY[e.dataset.kind]) ? '' : WORD[e.dataset.kind]; });
  }
  function draw(k) {   // k: from the solid's edge = 1 to the drawing
    const a = aspect(); if (!a) return; const { tag } = LY(), u = k / raw(a), at = (p) => p.map((t) => num(t) * u), out = (p) => mul(p, 1.07), parts = a.ratio.split(' : '), one = 'Φ√'.includes(a.ratio[0]) || a.ratio.includes('+') ? [a.ratio, '1'] : null;
    if (a.ball) { const g = new THREE.Mesh(new THREE.SphereGeometry(num(a.ball) * u, 56, 36), new THREE.MeshStandardMaterial({ color: hue('ball'), transparent: true, opacity: 0.42, depthWrite: false })); g.renderOrder = 3; LY().L.add(g); mark('ball'); }
    if (a.wire) { const P = a.wire.map(at); P.forEach((p, i) => P.slice(i + 1).forEach((q) => line(p, q, 'mid', 0.013))); dots(P, 'mid', 0.034); }   // a regular solid drawn by its corners, here the tetrahedron
    if (a.edge) tag(a.edge[2], out(middle([at(a.edge[0]), at(a.edge[1])])));   // that solid's edge, named once
    if (a.ring) { const [c, p] = a.ring.map(at), g = new THREE.Mesh(new THREE.TorusGeometry(dist(c, p), 0.006, 8, 96), new THREE.MeshBasicMaterial({ color: hue('mid'), depthTest: false, transparent: true })); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...c).normalize()); g.position.set(...c); g.renderOrder = 8; LY().L.add(g); mark('mid'); }   // a circle square to the line from the center
    if (a.box) {
      const h = a.box.map((t) => num(t) * u), C = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x * h[0], y * h[1], z * h[2]]))), size = [...h].sort((x, y) => x - y), color = (x) => (x > size[1] + 1e-9 ? 'long' : x > size[0] + 1e-9 ? 'mid' : 'short');
      C.forEach((p, i) => [4, 2, 1].forEach((bit, ax) => { if (!(i & bit)) line(p, C[i | bit], color(h[ax]), 0.022); }));
      for (const f of [[0, 1, 3, 2], [4, 5, 7, 6]]) plane(f.map((i) => C[i]), 'long');
      const V = ctx.drawn().V.map((p) => mul(p, k)); dots(C.filter((p) => V.some((q) => dist(p, q) < 1e-6)), 'point', 0.05);
      const names = [...parts], order = [0, 1, 2].sort((x, y) => h[x] - h[y]); order.forEach((ax, i) => { const p = [h[0], h[1], h[2]]; p[ax] = 0; tag(names[i], out(p)); });
    }
    if (a.rect) {
      const P = a.rect.map(at), s = [dist(P[0], P[1]), dist(P[1], P[2])], L = s[0] > s[1] ? 0 : 1; plane(P, 'long');
      for (let i = 0; i < 4; i++) line(P[i], P[(i + 1) % 4], i % 2 === L ? 'long' : 'short', 0.024); dots(P, 'point', 0.045);
      const best = (o) => [o, o + 2].map((i) => middle([P[i], P[(i + 1) % 4]])).sort((x, y) => dot(y, [0.45, 0.6, 0.9]) - dot(x, [0.45, 0.6, 0.9]))[0]; const [tl, ts] = a.tags || one; tag(tl, out(best(L))); tag(ts, out(best(1 - L)));
    }
    if (a.fill) plane(a.fill.map(at), 'extra');   // a triangle to look at, tinted
    if (a.lines) {
      const seen = new Set(); for (const [p, q, kind, label] of a.lines) { const A = at(p), B = at(q); line(A, B, kind, a.wire ? 0.02 : 0.03); const name = label || (kind === 'long' ? one[0] : one[1]), once = kind + name; if (!seen.has(once)) tag(name, out(middle([A, B]))); seen.add(once); }
      const ends = a.lines.flatMap(([p, q]) => [at(p), at(q)]), P = ends.filter((p, i) => ends.findIndex((q) => dist(p, q) < 1e-9) === i); dots(P, 'point', a.wire ? 0.034 : 0.05);
    }
    if (a.face) {
      const m = ctx.drawn(), f = m.F.filter((x) => x.idx.length === a.face).sort((x, y) => dot(y.n, [0.45, 0.33, 0.9]) - dot(x.n, [0.45, 0.33, 0.9]))[0], P = f.idx.map((i) => mul(m.V[i], k * 1.004));
      for (let i = 0; i < 5; i++) line(P[i], P[(i + 2) % 5], 'long', 0.02); line(P[0], P[1], 'short', 0.03); tag('Φ', out(middle([P[2], P[4]]))); tag('1', out(middle([P[0], P[1]])));
    }
    if (a.compare) {   // a sphere of the other solid at the same edge: the same kind as this solid's, or `vs`
      const f = LY().factsOf(a.compare), v = a.vs || a.sph, r = v === 'corner' ? f.corner : v === 'mid' ? f.mid : num(entryOf(a.compare).faces.find((x) => 'in' + x.n === v).distance), g = new THREE.Mesh(new THREE.SphereGeometry(r * k, 48, 32), new THREE.MeshStandardMaterial({ color: hue('short'), transparent: true, opacity: 0.35, depthWrite: false })); g.renderOrder = 3; LY().L.add(g); mark('short');
      const R = LY().radii().find((x) => x.key === a.sph).r * k, y = 0.02; line([0, y, 0], [R, y, 0], 'long', 0.024); line([0, -y, 0], [0, -y - r * k, 0], 'short', 0.024); tag(a.ratio, [R * 1.05, y, 0]); tag('1', [0, -r * k * 1.08, 0]); dots([[0, 0, 0]], 'point', 0.045);
    }
  }
  function render() {
    const G = D.golden, a = aspect(), P = $('#pane-golden');
    P.innerHTML = '<h2>Golden ratios</h2><p>' + esc(G.intro) + '</p><div class="gold-detail" aria-live="polite">' + (a ? '<h3>' + esc(a.title) + '</h3><p class="gstate">' + esc(a.ratio) + '</p><p>' + say(a.text) + '</p><p class="fine">' + say(a.work) + '</p><button type="button" class="clearGold">Clear</button>' : '<p>Pick a row to see it on the model. The longer part shows in ' + key('long') + ', the shorter in ' + key('short') + '.</p>') + '<button type="button" id="goldColors">Change the line colors</button></div>'
      + G.groups.map((g) => '<h3>' + esc(g.name) + '</h3>' + (g.text ? '<p class="fine">' + say(g.text) + '</p>' : '') + G.aspects.filter((x) => x.group === g.id).map((x) => '<button type="button" class="gold-row" data-g="' + x.id + '" aria-pressed="' + (x.id === S.gold) + '"><span class="gname">' + esc(x.title) + '</span><span class="geq">' + esc(x.ratio) + '</span></button>').join('')).join('')
      + '<div class="box"><b>Φ and φ.</b> Phi is the 21st letter of the Greek alphabet. Here capital Φ = (1 + √5)/2 ≈ 1.618 is the golden ratio, and small φ = 1/Φ = Φ − 1 ≈ 0.618. Powers step by adding: Φ² = Φ + 1, Φ³ = 2Φ + 1.</div><p class="fine">Each row is checked in exact arithmetic with SymPy.</p><p class="foot">By Giacomo Aureo. Made with AI.</p>';
    P.querySelectorAll('.gold-row').forEach((b) => b.onclick = () => { const y = $('#sheet').scrollTop; if (b.dataset.g === S.gold) ctx.clearGold(); else { S.tour = -1; light(b.dataset.g); if (innerWidth <= 820) return ctx.closeSheet(); } $('#sheet').scrollTop = y; const n = $('.gold-row[data-g="' + b.dataset.g + '"]'); if (n) n.focus({ preventScroll: true }); });
    $('#goldColors').onclick = ctx.openColors;
    P.querySelectorAll('.clearGold').forEach((b) => b.onclick = () => { ctx.clearGold(); $('#tab-golden').focus(); });
  }
  return { aspect, light, unlight, draw, render, recolor, say };
}
