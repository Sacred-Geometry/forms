// color-picker.js · the shared color picker of the Sacred Geometry pages, ported from the Yin Yang Generator (.color-in swatch + .hex field).
// A swatch that opens the browser's own color picker, beside a box for a hex value. It knows nothing of the page: use it wherever a color is a choice.
//   const p = colorField({ label: 'Icosahedron color', value: '#2f78c4', onInput: (hex) => …live…, onCommit: (hex) => …save… });
//   row.append(p.el);  p.set('#ffffff');  p.get();
// onInput runs while the color is being dragged, onCommit once it is settled. Rules: .cpick, .color-in, .hex in css/viewer3d.css.
// The labyrinth pages carry the same colorField() and normHex() inside their index.html; keep the three in step.
export function normHex(v) {   // '#abc', 'abc', 'AABBCC' → '#aabbcc'; anything else → null
  let h = String(v ?? '').trim(); if (h[0] !== '#') h = '#' + h;
  if (/^#[0-9a-f]{3}$/i.test(h)) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
  return /^#[0-9a-f]{6}$/i.test(h) ? h.toLowerCase() : null;
}
export function colorField({ label, value, onInput, onCommit }) {
  const el = document.createElement('span'); el.className = 'cpick';
  el.innerHTML = '<span class="color-in"><input type="color"></span><input class="hex" type="text" maxlength="7" spellcheck="false" autocomplete="off">';
  const ci = el.querySelector('input[type=color]'), hx = el.querySelector('.hex');
  ci.setAttribute('aria-label', label); ci.title = label; hx.setAttribute('aria-label', label + ', hex value');
  let cur = normHex(value) || '#888888';
  const set = (v) => { cur = normHex(v) || cur; ci.value = cur; ci.parentElement.style.setProperty('--c', cur); hx.value = cur.toUpperCase(); };
  set(cur);
  ci.addEventListener('input', () => { set(ci.value); if (onInput) onInput(cur); });
  ci.addEventListener('change', () => { set(ci.value); if (onCommit) onCommit(cur); });
  hx.addEventListener('change', () => { const v = normHex(hx.value), was = cur; set(v || was); if (!v || v === was) return; if (onInput) onInput(cur); if (onCommit) onCommit(cur); });
  return { el, set, get: () => cur };
}
