// Outside audit call (NVIDIA or OpenRouter), streamed, with a hard time limit.
// Usage: node tools/audit.mjs <nvidia|openrouter> <model> <file>... [--max=1500] [--limit=120] [--out=file] [--think=off] [--topic="a public math page about the torus"]
// The proxy adds the key; send public content only. Small prompt, non-reasoning model: see AGENTS.md, Outside audits.
// Why it once got 401 (I7): Node's fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY=1, so the call
// went out direct, without the key the proxy adds. The script now sets it and starts itself again.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
if (!process.env.NODE_USE_ENV_PROXY && (process.env.HTTPS_PROXY || process.env.https_proxy)) {
  const r = spawnSync(process.execPath, ['--no-warnings', ...process.argv.slice(1)],
    { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  process.exit(r.status ?? 1);
}
const [host, model, ...rest] = process.argv.slice(2);
const files = rest.filter(a => !a.startsWith('--'));
const opt = k => (rest.find(a => a.startsWith('--' + k + '=')) || '').split('=').slice(1).join('=');
const max = +(opt('max') || 1500), limit = +(opt('limit') || 120) * 1000, out = opt('out');
const url = host === 'nvidia' ? 'https://integrate.api.nvidia.com/v1/chat/completions'
  : 'https://openrouter.ai/api/v1/chat/completions';
// --think=off: ask a reasoning model to answer without its reasoning pass (it can spend the whole --max on reasoning and give no verdict)
const noThink = opt('think') === 'off';
const body = files.map(f => `### ${f}\n${fs.readFileSync(f, 'utf8')}`).join('\n\n');
const topic = opt('topic') || 'a public math page about the Platonic solids';
const ask = `You are auditing ${topic}. Below are its exact claims. ` +
  'List only claims that look wrong, with the claim, why, and the correct value. If you verified one, do not list it. Be brief.\n\n';
const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), limit);
const t0 = Date.now(); let text = '', reasoning = '';
try {
  const r = await fetch(url, { method: 'POST', signal: ctl.signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model, stream: true, max_tokens: max, temperature: 0.2,
      ...(noThink ? (host === 'nvidia' ? { chat_template_kwargs: { enable_thinking: false } } : { reasoning: { enabled: false } }) : {}),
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
