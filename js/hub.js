// hub.js · the Forms hub: one card per live page and the sister sites, from data/pages.json
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
try {
  const r = await fetch('data/pages.json?v=4');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const D = await r.json();
  document.getElementById('pages').innerHTML = D.pages.filter((p) => p.status === 'live').map((p) =>
    '<a class="card" href="' + esc(p.path) + '"><img src="' + esc(p.card) + '" width="800" height="600" alt="" loading="lazy"><div><h2>' + esc(p.title) + '</h2><p>' + esc(p.summary) + '</p></div></a>').join('');
  document.getElementById('sisters').innerHTML = D.sisters.map((s) => '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a></li>').join('');
} catch (e) {
  // the list could not be loaded: show the cards written in the page for no-JavaScript readers, and the series' home in place of the sister list
  const n = document.querySelector('#pages noscript'); if (n) document.getElementById('pages').innerHTML = n.textContent;
  document.getElementById('sisters').innerHTML = '<li><a href="https://sacred-geometry.github.io/golden-section/" target="_blank" rel="noopener">Golden Section</a></li>';
}
