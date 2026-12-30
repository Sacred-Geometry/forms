// archimedean-space.js · the Space tab of the Archimedean Solids page: blocks of solids that fill space (data `space`), as instanced meshes, with a size, a gap and a switch for each kind of cell.
// tools/check-archimedean.mjs checks that every inner face is shared by two cells and that the volumes of one period add up.
import { THREE } from './viewer3d.js?v=7';
import { add, sub, mul, len, unit, cross, dot } from './polyhedra.js';
import { solidFor } from './archimedean-math.js?v=1';
import { cellsOf, cellShape } from './archimedean-forms.js?v=1';

export function initSpace(ctx) {
  const { S, D, G, SIZE, num, esc, POLY, glyph, $, $$, entryOf, platonic, names } = ctx;
  const fill = (id = S.fill) => D.space.fills.find((f) => f.id === id), solids = new Map(), hidden = new Set();
  const solidOfId = (id) => { if (!solids.has(id)) solids.set(id, solidFor(entryOf(id) || platonic(id), names)); return solids.get(id); };
  const NAMES = { 'octagonal-prism': 'Octagonal prism', 'cube-diagonal': 'Cube' }, nameOf = (id) => NAMES[id] || (entryOf(id) || platonic(id)).name, sizeNow = () => S.size || fill().start;
  let parts = [], cells = [], k = 1, far = 1;
  const shapes = () => fill().cells.map((c) => cellShape(c, solidOfId));
  // the block drawn: whole cells whose centers lie in a cube of `size` periods, on one of the kinds' centers or the period's corner
  const block = () => cellsOf(fill(), num(fill().period), sizeNow());
  function build() {
    parts = []; cells = block(); const list = shapes(), R = list.map((s) => len(s.V[0])); far = Math.max(...cells.map((c) => len(c.c))); k = SIZE / Math.max(...cells.map((c) => len(c.c) + R[c.kind]));
    const r = Math.min(0.03, 0.045 * k) * (S.look === 'struts' ? 1 : 0.55), edge = new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.4 }), meshes = [];
    list.forEach((s, kind) => {
      const mine = cells.filter((c) => c.kind === kind); if (!mine.length || hidden.has(fill().cells[kind].solid.replace('cube-diagonal', 'cube'))) return;
      const put = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, mine.length); o.frustumCulled = false; o.userData = { n }; G.add(o); parts.push({ o, mine }); return o; };
      if (S.look !== 'struts') for (const n of new Set(s.F.map((f) => f.idx.length))) {
        const F = s.F.filter((f) => f.idx.length === n), g = ctx.geoOf(F.length * (n - 2)); let i = 0;
        for (const f of F) for (let j = 1; j < n - 1; j++) for (const q of [0, j, j + 1]) { g.attributes.position.setXYZ(i, ...mul(s.V[f.idx[q]], k)); g.attributes.normal.setXYZ(i++, ...f.n); }
        const glass = S.look === 'glass'; meshes.push(put(g, new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.05, envMapIntensity: 0.45, transparent: glass, opacity: glass ? 0.8 : 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), n));
      }
      put(tubes(s, r), edge, 0);
    });
    place(); return { meshes, edge };
  }
  function tubes(s, r) {   // every edge of a cell as an open five-sided tube, in one geometry
    const N = 5, g = ctx.geoOf(s.E.length * N * 2); let i = 0; const v = (p, n) => { g.attributes.position.setXYZ(i, ...p); g.attributes.normal.setXYZ(i++, ...n); };
    for (const [a, b] of s.E) { const A = mul(s.V[a], k), B = mul(s.V[b], k), d = unit(sub(B, A)), u = unit(cross(d, Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), w = cross(d, u), n = Array.from({ length: N }, (_, q) => add(mul(u, Math.cos(2 * Math.PI * q / N)), mul(w, Math.sin(2 * Math.PI * q / N)))); for (let q = 0; q < N; q++) { const m = n[q], z = n[(q + 1) % N], x = (P, o) => add(P, mul(o, r)); v(x(A, m), m); v(x(A, z), z); v(x(B, z), z); v(x(A, m), m); v(x(B, z), z); v(x(B, m), m); } }
    return g;
  }
  const M = new THREE.Matrix4();
  function place() { for (const { o, mine } of parts) { mine.forEach((c, i) => o.setMatrixAt(i, M.makeTranslation(...mul(c.c, k * (1 + S.gap))))); o.instanceMatrix.needsUpdate = true; } }
  const reach = () => 1 + S.gap * far * k / SIZE;
  const kinds = () => { const m = new Map(); fill().cells.forEach((c) => { const id = c.solid.replace('cube-diagonal', 'cube'); m.set(id, (m.get(id) || 0) + c.at.length); }); return [...m]; };
  const facts = () => { const V = num(fill().period) ** 3, vol = (id) => { const c = fill().cells.find((x) => x.solid === id) || fill().cells.find((x) => x.solid === 'cube-diagonal'), s = cellShape(c, solidOfId); return s.F.reduce((a, f) => { const P = f.idx.map((i) => s.V[i]); let x = 0; for (let j = 1; j < P.length - 1; j++) x += dot(P[0], cross(P[j], P[j + 1])) / 6; return a + x; }, 0); }; return kinds().map(([id, n]) => ({ id, name: nameOf(id), n, share: n * vol(id) / V })); };
  function render() {
    const f = S.fill && fill(), P = $('#pane-space');
    P.innerHTML = '<h2>Filling space</h2><p>' + esc(D.space.intro) + '</p>'
      + (f ? '<div class="gold-detail"><h3>' + esc(f.name) + '</h3><p>' + esc(f.text) + '</p><div class="scroll"><table><thead><tr><th>Cell</th><th class="num">Per repeat</th><th class="num">Volume</th></tr></thead><tbody>' + facts().map((x) => '<tr><td><label class="tog"><input type="checkbox" data-cell="' + x.id + '"' + (hidden.has(x.id) ? '' : ' checked') + '> ' + esc(x.name) + '</label></td><td class="num">' + x.n + '</td><td class="num">' + (x.share * 100).toFixed(1) + '%</td></tr>').join('') + '</tbody></table></div><p class="fine">It repeats every ' + esc(f.period) + ' = ' + num(f.period).toFixed(3) + ' edges along three square directions.</p>'
        + '<p class="fine">Block size</p><div class="chips" role="group" aria-label="Block size">' + [1, 2, 3].map((n) => '<button type="button" data-size="' + n + '" aria-pressed="' + (n === sizeNow()) + '">' + n + (n === 1 ? ' repeat' : ' repeats') + '</button>').join('') + '</div><label for="gap">Pull apart <b class="kval" id="gapV">' + Math.round(S.gap * 100) + '%</b></label><input type="range" class="kin" id="gap" min="0" max="1" step="0.01" value="' + S.gap + '" aria-valuetext="' + Math.round(S.gap * 100) + ' percent"><button type="button" id="fillEnd">Back to the solids</button></div>' : '')
      + '<div>' + D.space.fills.map((x) => '<button type="button" class="gold-row" data-fill="' + x.id + '" aria-pressed="' + (x.id === S.fill) + '"><span class="gname">' + esc(x.name) + '</span></button>').join('') + '</div><p class="foot">By Giacomo Aureo. Made with AI.</p>';
    const keep = (sel, go) => { const y = $('#sheet').scrollTop; go(); $('#sheet').scrollTop = y; const n = $(sel); if (n) n.focus({ preventScroll: true }); };
    P.querySelectorAll('[data-fill]').forEach((b) => b.onclick = () => { S.tour = -1; keep('[data-fill="' + b.dataset.fill + '"]', () => show(b.dataset.fill)); if (innerWidth <= 820) ctx.closeSheet(); else $('#sheet').scrollTop = 0; });
    if (!f) return;
    P.querySelectorAll('[data-size]').forEach((b) => b.onclick = () => keep('[data-size="' + b.dataset.size + '"]', () => { S.size = +b.dataset.size === f.start ? 0 : +b.dataset.size; ctx.rebuild(); }));
    P.querySelectorAll('[data-cell]').forEach((b) => b.onchange = () => keep('[data-cell="' + b.dataset.cell + '"]', () => { b.checked ? hidden.delete(b.dataset.cell) : hidden.add(b.dataset.cell); ctx.rebuild(); }));
    $('#gap').oninput = (e) => { S.gap = +e.target.value; $('#gapV').textContent = Math.round(S.gap * 100) + '%'; e.target.setAttribute('aria-valuetext', Math.round(S.gap * 100) + ' percent'); place(); ctx.invalidate(); }; $('#gap').onchange = () => { ctx.fit(); ctx.setHash(); };
    $('#fillEnd').onclick = () => { ctx.endFill(); $('#tab-space').focus(); };
  }
  function show(id, o = {}) { const f = fill(id); if (!f) return; ctx.leave(); hidden.clear(); S.fill = id; S.size = o.size || 0; S.gap = o.gap || 0; ctx.settle(f.cells.find((c) => entryOf(c.solid)).solid); ctx.rebuild(); }
  const nextFill = (d) => { const l = D.space.fills; show(l[(l.findIndex((f) => f.id === S.fill) + d + l.length) % l.length].id, { gap: S.gap }); };
  const solidsNow = () => { const list = shapes(); return cells.filter((c) => !hidden.has(c.solid.replace('cube-diagonal', 'cube'))).map((c) => ({ ...list[c.kind], V: list[c.kind].V.map((p) => mul(add(p, mul(c.c, 1 + S.gap)), k)) })); };
  return { fill, build, place, reach, render, show, nextFill, facts, solidsNow, count: () => cells.length };
}
