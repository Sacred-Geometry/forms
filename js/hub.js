// hub.js · the Forms hub: one card per live page and the sister sites, from data/pages.json
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
try {
  const r = await fetch('data/pages.json?v=2');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const D = await r.json();
  document.getElementById('pages').innerHTML = D.pages.filter((p) => p.status === 'live').map((p) =>
    '<a class="card" href="' + esc(p.path) + '"><img src="' + esc(p.card) + '" width="800" height="600" alt="" loading="lazy"><div><h2>' + esc(p.title) + '</h2><p>' + esc(p.summary) + '</p></div></a>').join('');
  document.getElementById('sisters').innerHTML = D.sisters.map((s) => '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a></li>').join('');
} catch (e) {
  document.getElementById('pages').innerHTML = '<a class="card" href="platonic-solids/"><div><h2>Platonic Solids, nested by the golden ratio</h2><p>The list of pages could not be loaded; this one is live.</p></div></a>';
}
