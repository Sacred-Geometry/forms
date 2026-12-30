// archimedean-make.js · the Make tab of the Archimedean Solids page: paper nets with a print sheet (js/archimedean-nets.js), an STL of what is shown, and an image.
import { THREE, toast } from './viewer3d.js?v=7';
import { netOf, pieceSvg, cornerPiece, letters, stlMesh, stlBinary, PAGE } from './archimedean-nets.js?v=2';

let DL = null;   // the host's save service where there is one (the artifact viewer); resolved in the background
try { if (typeof claude !== 'undefined' && claude.use) claude.use('downloads').then((d) => { DL = d || null; }, () => {}); } catch (e) {}
function save(blob, name) {   // resolves to 'saved', 'declined' or 'failed'
  if (DL) return DL.save({ filename: name, data: blob }).then(() => 'saved', (e) => (e && e.code === 'declined' ? 'declined' : 'failed'));
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); return Promise.resolve('saved');
}
export function initMake(ctx) {
  const { S, D, V, num, esc, low, $, entryOf, platonic, colorOf } = ctx, M = { cm: 0, unit: 'cm', corners: '', size: 89, dia: 2, style: 'struts' }, nets = new Map();
  const e = () => entryOf(S.id || S.last || D.start), perUnit = () => (M.unit === 'cm' ? 1 : 2.54), edgeCm = () => M.cm || D.netEdge[e().id], said = (m) => (r) => toast(r === 'saved' ? m : r === 'declined' ? 'Not saved.' : 'Could not save here. Open the page in a browser to save files.');
  // the nets of the solid, and of the corners cut from the Platonic solid it comes from
  function net() { const id = e().id, key = id + S.hand + edgeCm(); if (!nets.has(key)) { if (nets.size > 8) nets.clear(); nets.set(key, netOf(ctx.modelOf(id), edgeCm() * 10)); } return nets.get(key); }
  const cutFrom = () => e().from.filter(([, how]) => how === 'cut').map(([p]) => { const P = platonic(p); return { id: p, name: P.name, n: P.faces[0].n, count: ctx.famOf(p).P.V.length, at: ctx.famOf(p).sides[1] }; });
  const cornerNet = () => { const c = cutFrom().find((x) => x.id === M.corners); return c && { ...c, net: netOf(cornerPiece(c.n, c.at), edgeCm() * 10, 5) }; };
  const paper = (n) => { const h = colorOf(n); return h; };
  const svg = (p, title) => '<svg xmlns="http://www.w3.org/2000/svg" width="' + p.w.toFixed(1) + 'mm" height="' + p.h.toFixed(1) + 'mm" viewBox="0 0 ' + p.w.toFixed(1) + ' ' + p.h.toFixed(1) + '">' + (title ? '<title>' + esc(title) + '</title>' : '') + pieceSvg(p, p.mm, paper) + '</svg>';
  const sized = (N) => N.pieces.map((p) => ({ ...p, mm: N.mm })), edgeText = () => +(edgeCm() / perUnit()).toFixed(2) + ' ' + M.unit;
  const pieceName = (N, i) => (N.pieces.length > 1 ? 'Piece ' + (i + 1) + ' of ' + N.pieces.length : 'The net') + ' · ' + N.pieces[i].faces.length + (N.pieces[i].faces.length > 1 ? ' faces' : ' face');
  const bar = () => { const inch = M.unit === 'in', w = inch ? 50.8 : 50, l = (a, b, c, d) => '<line x1="' + a + '" y1="' + b + '" x2="' + c + '" y2="' + d + '" stroke="#1d1a16" stroke-width="0.5"/>'; return '<svg xmlns="http://www.w3.org/2000/svg" width="140mm" height="8mm" viewBox="0 0 140 8">' + l(0.3, 3, w + 0.3, 3) + l(0.3, 1, 0.3, 5) + l(w + 0.3, 1, w + 0.3, 5) + '<text x="' + (w + 3) + '" y="4.2" font-size="3.2" font-family="Helvetica,Arial,sans-serif" fill="#1d1a16">Scale check: this line is ' + (inch ? '2 in' : '5 cm') + ' long on a print at 100%</text></svg>'; };
  function sheet() {
    const N = net(), c = cornerNet(); if (!N) { $('#print-sheet').innerHTML = '<h1>' + esc(e().name) + '</h1><p>At an edge of ' + edgeText() + ' a single face is larger than a page. Pick a shorter edge on the Make tab.</p>'; return; }
    let out = '<h1>' + esc(e().name) + '</h1><p class="ps-sub">Forms · edge ' + edgeText() + '</p><p>Print at 100% (no “fit to page”) and check the line below. Cut on the solid lines, then fold every dashed one away from you, so the print stays outside. Each glue tab goes under the edge with the same label: numbers join edges of one piece, letters join two pieces.</p>' + bar() + '<div class="ps-nets">' + sized(N).map((p, i) => ({ p, i })).sort((a, b) => (a.p.h > 170) - (b.p.h > 170)).map(({ p, i }) => '<div class="ps-net"><p class="ps-meta">' + pieceName(N, i) + '</p>' + svg(p) + '</div>').join('') + '</div>';
    if (c && c.net) out += '<h2 class="ps-new">The corners cut from the ' + low(c.name) + '</h2><p>Fold ' + c.count + ' of these and set one on each ' + ctx.POLY[c.at][0] + ' left by a cut to get the ' + low(c.name) + ' back.</p><div class="ps-nets">' + Array.from({ length: c.count }, () => sized(c.net).map((p) => '<div class="ps-net">' + svg(p) + '</div>').join('')).join('') + '</div>';
    $('#print-sheet').innerHTML = out + '<p class="ps-foot">Forms by Giacomo Aureo · Made with AI · ' + esc(location.origin + location.pathname) + '</p>';
  }
  function oneSvg() {   // every piece in one true-size drawing, one above the other
    const N = net(), c = cornerNet(), list = [...sized(N).map((p, i) => [p, pieceName(N, i)]), ...(c && c.net ? sized(c.net).map((p) => [p, 'Corner of the ' + low(c.name) + ', make ' + c.count]) : [])]; let y = 0, W = 0, g = '';
    for (const [p, t] of list) { g += '<text x="1.5" y="' + (y + 5) + '" font-size="3.6" font-family="Helvetica,Arial,sans-serif" fill="#1d1a16">' + esc(e().name + ', edge ' + edgeText() + ' · ' + t) + '</text><g transform="translate(0 ' + (y + 7).toFixed(2) + ')">' + pieceSvg(p, p.mm, paper) + '</g>'; y += p.h + 12; W = Math.max(W, p.w); }
    W = Math.max(W, 120); return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W.toFixed(1) + 'mm" height="' + y.toFixed(1) + 'mm" viewBox="0 0 ' + W.toFixed(1) + ' ' + y.toFixed(1) + '"><title>' + esc(e().name) + ': paper net, true size</title><rect width="100%" height="100%" fill="#fff"/>' + g + '</svg>';
  }
  const mesh = () => stlMesh(ctx.shapesNow(), M.style, M.size, M.dia), stem = () => 'archimedean-' + ctx.stem();
  function stats() {
    const m = mesh(), el = $('#printStats'); if (!m) { el.innerHTML = '<li>Nothing is showing to print.</li>'; return; }
    const li = [m.n.toLocaleString() + ' triangles, ' + ((84 + 50 * m.n) / 1048576).toFixed(1) + ' MB'], warn = [];
    if (M.style === 'struts') { li.push('Shortest strut ' + m.short.toFixed(1) + ' mm'); if (M.dia < 1) warn.push('Struts under about 1 mm often fail to print.'); if (m.short < 3 * M.dia) warn.push('The shortest strut is under 3 times its thickness. Make the model larger or the struts thinner.'); }
    if (M.size > 200) warn.push('Larger than many desktop printers can hold, often around 200 mm.');
    if (S.fill && S.gap < 0.01 && M.style === 'solid') warn.push('The cells touch. Pull them apart on the Space tab to print them loose.');
    el.innerHTML = li.map((x) => '<li>' + x + '</li>').join('') + warn.map((x) => '<li style="--c:#c43c2a">' + x + '</li>').join('');
  }
  function render() {
    const P = $('#pane-make'), x = e(), N = net(), cuts = cutFrom(); if (!cuts.some((c) => c.id === M.corners)) M.corners = ''; const c = cornerNet(), faces = x.faces.reduce((a, f) => a + f.count, 0), opt = (l, v) => l.map(([k, t]) => '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + esc(t) + '</option>').join('');
    P.innerHTML = '<h2>Fold it from paper</h2><label class="field"><span>Solid</span><select id="netSolid">' + D.families.map((f) => '<optgroup label="' + esc(f.name) + '">' + opt(f.solids.map((id) => [id, entryOf(id).name]), x.id) + '</optgroup>').join('') + '</select></label>'
      + '<div class="two"><label class="field"><span>Edge length</span><input id="netSize" type="number" inputmode="decimal" min="0.2" max="20" step="0.1" value="' + +(edgeCm() / perUnit()).toFixed(2) + '"></label><label class="field"><span>Unit</span><select id="netUnit">' + opt([['cm', 'cm'], ['in', 'in']], M.unit) + '</select></label></div>'
      + (cuts.length ? '<label class="field"><span>Cut-off corners</span><select id="netCorners">' + opt([['', 'Leave out'], ...cuts.map((k) => [k.id, 'Of the ' + low(k.name)])], M.corners) + '</select></label>' : '')
      + (N ? '<p class="fine" id="netFit">' + faces + ' faces in ' + (N.pieces.length === 1 ? 'one piece' : N.pieces.length + ' pieces') + ', each small enough for an A4 or Letter page. ' + (N.failed ? N.failed + ' edges have no room for a tab: use tape there. ' : '') + 'Folded, it is ' + (2 * num(x.cornerRadius) * edgeCm() / perUnit()).toFixed(1) + ' ' + M.unit + ' across its corners.' + (N.least < 0.12 && !N.failed ? ' Some tabs are narrow, so use a glue that sets fast.' : '') + '</p>'
        + '<div class="btnrow"><button type="button" id="netPrint">Print sheet</button><button type="button" id="netCopy">Copy SVG</button><button type="button" id="netDl">Download SVG</button></div><p class="fine">Print at 100%. Cut on the solid lines, fold every dashed one so the print stays outside, and glue each tab under the edge with the same label. Numbers join edges of one piece, letters join two pieces.</p>'
        + sized(N).map((p, i) => '<figure class="net"><figcaption class="fine">' + pieceName(N, i) + '</figcaption>' + svg(p, pieceName(N, i)) + '</figure>').join('')
        + (c && c.net ? '<h3>A corner of the ' + low(c.name) + '</h3><p class="fine">Make ' + c.count + '. One on each ' + ctx.POLY[c.at][0] + ' left by a cut gives the ' + low(c.name) + ' back.</p>' + sized(c.net).map((p) => '<figure class="net">' + svg(p, 'Corner piece') + '</figure>').join('') : '')
        : '<p role="alert">At this size a single face is larger than a page. Pick a shorter edge.</p>')
      + '<h2>Print it in 3D</h2><p class="fine">The STL is the shape as shown now, at any slider position, with its dual, its mirror image or the block of the Space tab when they show.</p><label class="field"><span>Shape</span><select id="pStyle">' + opt([['struts', 'Struts and joints'], ['solid', 'Closed solid']], M.style) + '</select></label><div class="two"><label class="field"><span>Longest side (mm)</span><input id="pSize" type="number" min="10" max="400" step="1" value="' + M.size + '"></label><label class="field"><span>Strut (mm)</span><input id="pDia" type="number" min="0.4" max="10" step="0.1" value="' + M.dia + '"></label></div><ul class="readout" id="printStats"></ul><div class="btnrow"><button type="button" id="dlStl">Download STL</button></div>'
      + '<h2>Save an image</h2><p class="fine">The model as it stands, without its labels.</p><div class="btnrow"><button type="button" id="snap">Screenshot</button></div><div id="snapOut"></div><p class="foot">By Giacomo Aureo. Made with AI.</p>';
    const again = (id) => { const y = $('#sheet').scrollTop; render(); $('#sheet').scrollTop = y; $(id).focus({ preventScroll: true }); };
    $('#netSolid').onchange = (ev) => { const y = $('#sheet').scrollTop; M.cm = 0; ctx.pick(ev.target.value); if (S.id !== x.id) $('#sheet').scrollTop = y; $('#netSolid').focus({ preventScroll: true }); };
    $('#netSize').onchange = (ev) => { const v = parseFloat(ev.target.value); if (v > 0) M.cm = Math.max(0.2, Math.min(30, v * perUnit())); again('#netSize'); }; $('#netUnit').onchange = (ev) => { M.unit = ev.target.value; again('#netUnit'); };
    if (cuts.length) $('#netCorners').onchange = (ev) => { M.corners = ev.target.value; again('#netCorners'); };
    if (N) {
      $('#netPrint').onclick = () => { sheet(); window.print(); }; const name = 'net-' + x.id + '-' + edgeText().replace(' ', '') + '.svg';
      $('#netCopy').onclick = () => { try { navigator.clipboard.writeText(oneSvg()).then(() => toast('SVG copied at true size.'), () => toast('Copy was blocked here.')); } catch (er) { toast('Copy was blocked here.'); } }; $('#netDl').onclick = () => save(new Blob([oneSvg()], { type: 'image/svg+xml' }), name).then(said('SVG saved: ' + name));
    }
    for (const [id, k, lo, hi] of [['#pSize', 'size', 10, 400], ['#pDia', 'dia', 0.4, 10]]) $(id).onchange = (ev) => { const v = parseFloat(ev.target.value); if (v > 0) M[k] = Math.max(lo, Math.min(hi, v)); ev.target.value = M[k]; stats(); };
    $('#pStyle').onchange = (ev) => { M.style = ev.target.value; $('#pDia').disabled = M.style === 'solid'; stats(); }; $('#pDia').disabled = M.style === 'solid';
    $('#dlStl').onclick = () => { const m = mesh(); if (m) save(new Blob([stlBinary(m)], { type: 'model/stl' }), stem() + '.stl').then(said('STL saved: ' + m.n.toLocaleString() + ' triangles.')); };
    $('#snap').onclick = () => { const c2 = snapshot(); $('#snapOut').innerHTML = '<div class="net"><img alt="Screenshot of the model as shown" src="' + c2.toDataURL('image/png') + '"><div class="btnrow"><button type="button" id="dlPng">Download PNG</button><button type="button" id="cpPng">Copy image</button></div></div>'; $('#dlPng').onclick = () => c2.toBlob((b) => save(b, stem() + '.png').then(said('Image saved.'))); $('#cpPng').onclick = () => c2.toBlob((b) => { try { navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(() => toast('Image copied.'), () => toast('Copy was blocked here.')); } catch (er) { toast('Copy was blocked here.'); } }); };
    stats();
  }
  function snapshot() {   // the canvas as drawn now, without the view offset the panels cause, on a flat ground in the page's color
    const { camera, renderer, scene } = V; camera.clearViewOffset(); camera.updateProjectionMatrix(); renderer.render(scene, camera); const src = renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const g = c.getContext('2d'); g.fillStyle = ctx.isDark() ? '#12131a' : '#f4efe4'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0); V.applyOffset(); V.invalidate(); return c;
  }
  return { render, sheet, net, oneSvg, mesh, snapshot, M };
}
