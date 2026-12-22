// viewer3d.js · the shared 3D viewer of the Forms pages (built from the Platonic Solids page, S4).
// Renderer, lights, camera and OrbitControls, render on demand, the camera tween and fit that keep clear of the panels,
// the shell (title card, info (tour) card, dock, side sheet and its tabs, toast), the WebGL check and the no-WebGL fallback (#noGL).
// A page imports createViewer() and bindShell() and keeps the ids and class names of css/viewer3d.css.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

export { THREE, CSS2DObject };
const $ = (s) => document.querySelector(s);
const DEG = Math.PI / 180;

export function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
}
// Show the still image and the short text in #noGL in place of the viewer
export function showFallback(why) {
  const n = $('#noGL'), l = $('#loader');
  if (n) { n.hidden = false; if (why) { const p = document.createElement('p'); p.className = 'fine'; p.textContent = why; n.firstElementChild.appendChild(p); } }
  if (l) l.classList.add('done');
}

export function createViewer({ fov = 38, camPos = [2.2, 1.6, 3.4], spinSpeed = 1.4 } = {}) {
  if (!hasWebGL()) { showFallback('This browser or device has WebGL switched off or missing.'); throw new Error('no WebGL'); }
  const small = Math.min(innerWidth, innerHeight) < 700;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { showFallback('WebGL could not start here.'); throw e; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 2 : 2.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  $('#view').appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(3, 5, 4); scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xfff6e8, 0x30344a, 0.6));
  const camera = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, 0.01, 2000);
  camera.position.set(...camPos);
  const controls = new OrbitControls(camera, renderer.domElement);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // with reduced motion the model starts still (as the Yin Yang Generator does); Spin in the dock turns it on
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.autoRotate = !reduced;
  controls.minDistance = 0.2; controls.maxDistance = 400;
  const labelR = new CSS2DRenderer({ element: $('#labels') }); labelR.setSize(innerWidth, innerHeight);
  const world = new THREE.Group(); scene.add(world);

  // instanced struts and joints
  const CYL = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), BALL = new THREE.SphereGeometry(1, 20, 14), Y = new THREE.Vector3(0, 1, 0);
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
  function strutMatrices(mesh, segs, r) {
    segs.forEach(([a, b], i) => {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
      tmpQ.setFromUnitVectors(Y, d.normalize()); tmpM.compose(A.add(B).multiplyScalar(0.5), tmpQ, tmpS.set(r, L, r)); mesh.setMatrixAt(i, tmpM);
    });
    mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere();
  }
  function ballMatrices(mesh, pts, r) { pts.forEach((p, i) => { tmpM.compose(tmpV.set(...p), tmpQ.identity(), tmpS.set(r, r, r)); mesh.setMatrixAt(i, tmpM); }); mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); }

  // ---------- render on demand ----------
  let tween = null, dirty = true;
  const invalidate = () => { dirty = true; };
  const frameHooks = [], labelHooks = [];
  // what the panels cover, so the model is centered and fitted in the clear part of the screen
  function panels() {
    const W = innerWidth, wide = W > 820, sheetOpen = !$('#sheet').classList.contains('off'), on = (s) => !$(s).hidden, leftOn = wide && (on('#title') || on('#tourBox'));
    const l = leftOn ? $('#left').offsetWidth + 16 : 0, r = sheetOpen && wide ? $('#sheet').offsetWidth + 16 : 0;
    const top = wide ? 0 : $(on('#title') ? '#title' : '#titleBar').offsetHeight + 10, bot = ($('#dock').hidden ? 0 : $('#dock').offsetHeight + 16) + (wide ? 0 : $(on('#tourBox') ? '#tourBox' : '#tourBar').offsetHeight + 8);
    return { l, r, top, bot };
  }
  function applyOffset() {
    const p = panels(), offX = (p.r - p.l) / 2, offY = (p.bot - p.top) / 2;
    camera.setViewOffset(innerWidth, innerHeight, offX, offY, innerWidth, innerHeight); camera.updateProjectionMatrix();
  }
  function distFor(R) {
    const p = panels(), w = Math.max(200, innerWidth - p.l - p.r - 24), hh = Math.max(200, innerHeight - p.top - p.bot - 24);
    const vf = camera.fov * DEG / 2, f = Math.min(Math.atan(Math.tan(vf) * hh / innerHeight), Math.atan(Math.tan(vf) * w / innerHeight));
    return R * 1.06 / Math.sin(f);
  }
  function fitTo(R, instant, dirArr) {
    let dir = dirArr ? new THREE.Vector3(...dirArr).normalize() : camera.position.clone().sub(controls.target).normalize();
    if (!(dir.lengthSq() > 0.5) || !Number.isFinite(dir.x + dir.y + dir.z)) dir = new THREE.Vector3(0.5, 0.35, 1).normalize();   // never aim the camera at NaN
    tween = { d0: camera.position.clone().sub(controls.target), t0: controls.target.clone(), dir1: dir, dist1: distFor(R), s: performance.now(), dur: instant || reduced ? 1 : 1100 };
    invalidate();
  }
  function stepTween(now) {
    const k = Math.min(1, (now - tween.s) / tween.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const d0 = tween.d0.length(), dir0 = tween.d0.clone().normalize(), q = new THREE.Quaternion().setFromUnitVectors(dir0, tween.dir1), qt = new THREE.Quaternion().slerp(q, e);
    const dir = dir0.applyQuaternion(qt), dd = d0 + (tween.dist1 - d0) * e;
    controls.target.lerpVectors(tween.t0, new THREE.Vector3(), e); camera.position.copy(controls.target).add(dir.multiplyScalar(dd));
    if (k >= 1) tween = null; dirty = true;
  }
  const stopTween = () => { tween = null; };
  function setSpin(on) { controls.autoRotate = on; const b = $('#spin'); if (b) b.setAttribute('aria-pressed', String(on)); invalidate(); }
  // Spin direction, as seen from above: 'cw' clockwise (the default) or 'ccw'. OrbitControls turns the model counterclockwise for a positive speed.
  const spin = { speed: Math.abs(spinSpeed), dir: 'cw' };
  try { const d = localStorage.getItem('forms.spinDir'); if (d === 'cw' || d === 'ccw') spin.dir = d; } catch (e) {}
  const applySpin = () => { controls.autoRotateSpeed = spin.speed * (spin.dir === 'cw' ? -1 : 1); document.querySelectorAll('select.spinDir').forEach((el) => { el.value = spin.dir; }); invalidate(); };
  function setSpinDir(d) { spin.dir = d === 'ccw' ? 'ccw' : 'cw'; try { localStorage.setItem('forms.spinDir', spin.dir); } catch (e) {} applySpin(); }
  function setSpinSpeed(v) { spin.speed = Math.abs(+v) || spin.speed; applySpin(); }
  applySpin();
  function render() { applyOffset(); renderer.render(scene, camera); labelHooks.forEach((f) => f()); labelR.render(scene, camera); }
  function loop(now) {
    requestAnimationFrame(loop);
    if (tween) stepTween(now);
    for (const f of frameHooks) if (f(now)) dirty = true;   // a hook returns true while it animates
    if (controls.update()) dirty = true;
    if (controls.autoRotate) dirty = true;
    if (!dirty) return; dirty = false;
    render();
  }
  controls.addEventListener('change', invalidate);
  // a hand on the model stops a running camera move, and the view is no longer one of the dock's
  const takeOver = () => { tween = null; document.querySelectorAll('#views button').forEach((b) => b.setAttribute('aria-pressed', 'false')); };
  controls.addEventListener('start', takeOver);
  // Keyboard: with the model focused (Tab), the arrow keys turn it, + and − zoom, 0 fits it (the dock's Fit button). A click does not focus it, so a page's own arrow keys still work after a drag.
  const view = $('#view'), ORBIT = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }, sph = new THREE.Spherical();
  view.tabIndex = 0; view.setAttribute('role', 'application');
  view.addEventListener('mousedown', (e) => { e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); });
  view.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const turn = ORBIT[e.key], zoom = e.key === '+' || e.key === '=' ? 1 / 1.1 : e.key === '-' || e.key === '_' ? 1.1 : 0;
    if (e.key === '0') { const f = $('#views [data-v=fit]'); if (f) { e.preventDefault(); f.click(); } return; }
    if (!turn && !zoom) return;
    e.preventDefault(); takeOver();
    sph.setFromVector3(camera.position.clone().sub(controls.target));
    if (turn) { sph.theta += turn[0] * 5 * DEG; sph.phi = Math.min(Math.PI - 0.01, Math.max(0.01, sph.phi - turn[1] * 5 * DEG)); }
    else sph.radius = Math.min(controls.maxDistance, Math.max(controls.minDistance, sph.radius * zoom));
    camera.position.setFromSpherical(sph).add(controls.target); camera.lookAt(controls.target); invalidate();
  });
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; renderer.setSize(innerWidth, innerHeight); labelR.setSize(innerWidth, innerHeight); invalidate(); });
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); toast('The graphics context was lost. Reload the page to draw the model again.'); });
  const spinB = $('#spin'); if (spinB) spinB.setAttribute('aria-pressed', String(controls.autoRotate));

  return {
    THREE, renderer, scene, camera, controls, labelR, world, pmrem, sun, reduced, small,
    CYL, BALL, Y, strutMatrices, ballMatrices,
    invalidate, panels, applyOffset, distFor, fitTo, stopTween, setSpin, setSpinDir, setSpinSpeed, spinDir: () => spin.dir, render,
    onFrame: (f) => frameHooks.push(f), onLabels: (f) => labelHooks.push(f),
    start: () => requestAnimationFrame(loop),
  };
}

// ---------- toast ----------
let toastT = 0;
export function toast(m) { const t = $('#toast'); if (!t) return; t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3200); }

// ---------- shell: title and tour card, dock, sheet and its tabs ----------
// tabs: the sheet's tab keys (buttons #tab-<key>, panes #pane-<key>); onTab(key) runs after a tab shows; fitR() is the radius to fit after the sheet opens or closes
export function bindShell(V, { tabs = [], onTab, fitR } = {}) {
  const invalidate = V.invalidate;
  // A polite live region says what changed (sheet opened or closed, tab picked) without moving focus.
  const say = document.createElement('div'); say.className = 'sr-only'; say.setAttribute('role', 'status'); say.id = 'srStatus'; document.body.appendChild(say);
  const tabName = (k) => { const el = $('#tab-' + k); return el ? el.textContent.trim() : k; };
  let curTab = tabs.find((k) => $('#tab-' + k).getAttribute('aria-selected') === 'true') || tabs[0];
  // focus: true moves focus into the sheet on open (to the selected tab) and back to the button that opened it on close
  function setSheet(open, opt = {}) {
    const was = !$('#sheet').classList.contains('off');
    $('#sheet').classList.toggle('off', !open); $('#sheetBtn').setAttribute('aria-expanded', String(open)); invalidate(); if (fitR) setTimeout(() => V.fitTo(fitR()), 40);
    if (open === was) return;
    if (open && opt.focus) setTimeout(() => { const t = $('#tab-' + curTab); if (t) t.focus({ preventScroll: true }); }, 0);
    if (!open && opt.focus && $('#sheet').contains(document.activeElement)) $('#sheetBtn').focus();
    say.textContent = ''; setTimeout(() => { say.textContent = open ? 'Side panel open, ' + tabName(curTab) + ' tab.' : 'Side panel closed.'; }, 50);
  }
  function setTab(t) {
    curTab = t;
    tabs.forEach((k) => { const el = $('#tab-' + k); el.setAttribute('aria-selected', String(k === t)); el.tabIndex = k === t ? 0 : -1; $('#pane-' + k).hidden = k !== t; });
    $('#sheet').scrollTop = 0; if (onTab) onTab(t);
    say.textContent = ''; setTimeout(() => { say.textContent = tabName(t) + ' tab.'; }, 50);
  }
  tabs.forEach((k) => { $('#tab-' + k).tabIndex = k === curTab ? 0 : -1; });
  // The title card and the info (tour) card close on their own. Closed, the title leaves #titleBar and the info card #tourBar: the Open button and any page control that has to stay in reach.
  const card = (box, bar, min, show) => {
    const put = (open) => { $(box).hidden = !open; $(bar).hidden = open; document.body.classList.toggle(box.slice(1) + '-off', !open); $(open ? min : show).focus({ preventScroll: true }); invalidate(); };
    $(min).onclick = () => put(false); $(show).onclick = () => put(true);
  };
  card('#title', '#titleBar', '#titleMin', '#titleShow'); card('#tourBox', '#tourBar', '#tourMin', '#tourShow');
  const bar = $('#tourBar'); new ResizeObserver(() => { document.body.style.setProperty('--tourbar', bar.offsetHeight + 'px'); invalidate(); }).observe(bar);   // on a phone the sheet's button stands above it
  $('#dockMin').onclick = () => { $('#dock').hidden = true; $('#dockShow').hidden = false; invalidate(); };
  $('#dockShow').onclick = () => { $('#dock').hidden = false; $('#dockShow').hidden = true; invalidate(); };
  $('#sheetBtn').onclick = () => setSheet($('#sheet').classList.contains('off'), { focus: true });
  $('#sheetClose').onclick = () => setSheet(false, { focus: true });
  tabs.forEach((k) => { const el = $('#tab-' + k); el.onclick = () => setTab(k); el.onkeydown = (e) => {   // arrow keys, Home and End move between tabs (the tabs are one stop in the Tab order)
    const i = tabs.indexOf(k), j = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i + tabs.length - 1) % tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
    if (j < 0) return; e.preventDefault(); setTab(tabs[j]); $('#tab-' + tabs[j]).focus(); }; });
  // the keyboard help, the same on every page, at the foot of the Explore pane
  const ex = $('#pane-explore');
  if (ex) {
    const d = document.createElement('details'); d.className = 'sec'; d.id = 'sec-keys';
    d.innerHTML = '<summary>Keyboard</summary><div class="secBody"><ul class="plain"><li><b>Tab</b> to the model, then the <b>arrow keys</b> turn it, <b>+</b> and <b>−</b> zoom, <b>0</b> fits it to the screen.</li><li>Elsewhere, <b>←</b> and <b>→</b> step through the tour.</li><li><b>Esc</b> closes this panel.</li></ul></div>';
    ex.insertBefore(d, ex.querySelector(':scope > .foot'));
  }
  const spin = $('#spin'); if (spin) spin.onclick = () => V.setSpin(!V.controls.autoRotate);
  document.querySelectorAll('select.spinDir').forEach((el) => { el.value = V.spinDir(); el.onchange = () => { V.setSpinDir(el.value); if (!V.controls.autoRotate) V.setSpin(true); }; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').classList.contains('off') && !(e.target.closest && e.target.closest('input,select,textarea'))) setSheet(false, { focus: true }); });
  const tour = $('#tour'); if (tour) new ResizeObserver(invalidate).observe(tour);
  return { setSheet, setTab };
}

// ---------- loader ----------
export function loaded(flag) { const b = $('#loadBar i'); if (b) b.style.width = '100%'; setTimeout(() => { const l = $('#loader'); if (l) l.classList.add('done'); }, 150); if (flag) window[flag] = true; }
