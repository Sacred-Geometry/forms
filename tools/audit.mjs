// Outside audit call (NVIDIA or OpenRouter), streamed, with a hard time limit.
// Usage: node tools/audit.mjs <nvidia|openrouter> <model> <file>... [--max=1500] [--limit=120] [--out=file]
// The proxy adds the key; send public content only. Small prompt, non-reasoning model: see AGENTS.md, Outside audits.
import fs from 'node:fs';
const [host, model, ...rest] = process.argv.slice(2);
const files = rest.filter(a => !a.startsWith('--'));
const opt = k => (rest.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1];
const max = +(opt('max') || 1500), limit = +(opt('limit') || 120) * 1000, out = opt('out');
const url = host === 'nvidia' ? 'https://integrate.api.nvidia.com/v1/chat/completions'
  : 'https://openrouter.ai/api/v1/chat/completions';
const body = files.map(f => `### ${f}\n${fs.readFileSync(f, 'utf8')}`).join('\n\n');
const ask = 'You are auditing a public math page about the Platonic solids. Below are its exact claims. ' +
  'List only claims that look wrong, with the claim, why, and the correct value. If you verified one, do not list it. Be brief.\n\n';
const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), limit);
const t0 = Date.now(); let text = '', reasoning = '';
try {
  const r = await fetch(url, { method: 'POST', signal: ctl.signal,
    headers: { 'content-type': 'application/json', authorization: 'Bearer nvapi-dummy' },
    body: JSON.stringify({ model, stream: true, max_tokens: max, temperature: 0.2,
      messages: [{ role: 'user', content: ask + body }] }) });
  if (!r.ok) { console.log(`HTTP ${r.status}`, (await r.text()).slice(0, 300)); process.exit(1); }
  const dec = new TextDecoder(); let buf = '';
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    let i; while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith('data:') || line.includes('[DONE]')) continue;
      try { const d = JSON.parse(line.slice(5)).choices?.[0]?.delta || {};
        text += d.content || ''; reasoning += d.reasoning_content || d.reasoning || ''; } catch {}
    }
  }
} catch (e) { console.log('ERROR', e.name, 'after', ((Date.now() - t0) / 1000).toFixed(0), 's; got', text.length, 'chars,', reasoning.length, 'reasoning'); }
clearTimeout(timer);
console.log(`${model}: ${((Date.now() - t0) / 1000).toFixed(0)} s, ${text.length} chars (+${reasoning.length} reasoning)`);
if (out) fs.writeFileSync(out, text || reasoning);
console.log(text || '(no answer text)');
