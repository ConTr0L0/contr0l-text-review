import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 9521;
const profile = mkdtempSync(join(tmpdir(), 'dsh-proto-'));
const FILE = 'D:/codex workspace/前端/期末复习系统/期末复习-单文件版.html';
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars',
  '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=1280,1000', pathToFileURL(FILE).href,
], { stdio: 'ignore' });

let wsUrl = null;
for (let i = 0; i < 80 && !wsUrl; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = list.find((t) => t.type === 'page');
    if (page) wsUrl = page.webSocketDebuggerUrl;
  } catch {}
  if (!wsUrl) await sleep(200);
}
const ws = new WebSocket(wsUrl);
let id = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
await new Promise((r) => ws.addEventListener('open', r));
const send = (method, params = {}) => {
  const mid = ++id;
  ws.send(JSON.stringify({ id: mid, method, params }));
  return new Promise((r) => pending.set(mid, r));
};
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) return { __error: r.result.exceptionDetails.text, detail: r.result.exceptionDetails.exception?.description };
  return r.result?.result?.value;
};
await send('Runtime.enable');
await sleep(1500);

const results = [];
const check = (name, ok, info = '') => {
  results.push(Boolean(ok));
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' · ' + info : ''}`);
};

// 1) 四种新协议/供应商标识都存在且可组装请求
const cases = await ev(`(() => {
  const B = window.__aiDebug.buildAiRequest;
  const mk = (providerId, extra) => Object.assign({ providerId, baseUrl: '', apiKey: 'sk-test', model: 'm', proxyUrl: '' }, extra || {});
  const anth = B('题干', mk('anthropic', { baseUrl: 'https://api.anthropic.com/v1' }), true);
  const gem = B('题干', mk('gemini', { baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai' }), true);
  const mm = B('题干', mk('minimax', { baseUrl: 'https://api.minimaxi.com/v1' }), false);
  const mimo = B('题干', mk('mimo', { baseUrl: 'https://api.xiaomimimo.com/v1' }), true);
  const proxied = B('题干', mk('anthropic', { baseUrl: 'https://api.anthropic.com/v1', proxyUrl: 'https://proxy.example.com/claude' }), true);
  const openaiLike = B('题干', mk('deepseek', { baseUrl: 'https://api.deepseek.com/chat/completions' }), true);
  const anthBody = JSON.parse(anth.body);
  const gemBody = JSON.parse(gem.body);
  return {
    anth: { protocol: anth.protocol, endpoint: anth.endpoint, headers: anth.headers, body: anthBody },
    gem: { endpoint: gem.endpoint, headers: gem.headers, body: gemBody },
    mm: { endpoint: mm.endpoint, stream: JSON.parse(mm.body).stream },
    mimo: { endpoint: mimo.endpoint },
    proxied: { endpoint: proxied.endpoint, headers: proxied.headers },
    openaiLike: { endpoint: openaiLike.endpoint },
  };
})()`);
if (cases.__error) { console.log('EVAL ERROR', cases.detail); }

check('Claude 端点 = {base}/messages', String(cases.anth.endpoint).endsWith('/v1/messages'), cases.anth.endpoint);
check('Claude 用 x-api-key 且不带 Bearer', cases.anth.headers['x-api-key'] === 'sk-test' && !cases.anth.headers['Authorization'], JSON.stringify(cases.anth.headers));
check('Claude 带 anthropic-version + 浏览器直连头', cases.anth.headers['anthropic-version'] === '2023-06-01' && cases.anth.headers['anthropic-dangerous-direct-browser-access'] === 'true');
check('Claude body：system 独立字段 + user content 数组', typeof cases.anth.body.system === 'string' && cases.anth.body.messages.length === 1 && cases.anth.body.messages[0].role === 'user' && Array.isArray(cases.anth.body.messages[0].content) && cases.anth.body.messages[0].content[0].type === 'text', JSON.stringify(cases.anth.body).slice(0, 160));
check('Claude 走代理时不带 dangerous 头', !cases.proxied.headers['anthropic-dangerous-direct-browser-access'], JSON.stringify(cases.proxied.headers));
check('Gemini 端点 = .../openai/chat/completions', cases.gem.endpoint === 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', cases.gem.endpoint);
check('Gemini 用 Bearer + messages 数组', cases.gem.headers['Authorization'] === 'Bearer sk-test' && Array.isArray(cases.gem.body.messages) && cases.gem.body.messages[0].role === 'system');
check('MiniMax 端点/非流式标记', cases.mm.endpoint === 'https://api.minimaxi.com/v1/chat/completions' && cases.mm.stream === false, cases.mm.endpoint);
check('MiMo 端点 = .../v1/chat/completions', cases.mimo.endpoint === 'https://api.xiaomimimo.com/v1/chat/completions', cases.mimo.endpoint);
check('已带 /chat/completions 的地址不重复拼接', cases.openaiLike.endpoint === 'https://api.deepseek.com/chat/completions', cases.openaiLike.endpoint);

// 2) Anthropic 流式解析（stub fetch）
const parse = await ev(`(async () => {
  const sse = [
    'event: message_start',
    'data: {"type":"message_start","message":{"id":"m1"}}',
    '',
    'event: content_block_delta',
    'data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"{\\\\"single\\\\":"}}',
    '',
    'event: content_block_delta',
    'data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"[]}"}}',
    '',
    'event: message_stop',
    'data: {"type":"message_stop"}',
    '',
  ].join('\\n');
  let captured = null;
  const orig = window.fetch;
  window.fetch = async (url, init) => {
    captured = { url, headers: init.headers, body: JSON.parse(init.body) };
    return new Response(sse, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };
  try {
    const out = await window.__aiDebug.callProviderOnce('1. 下列哪项正确 A.甲 B.乙', {
      providerId: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', apiKey: 'sk-test', model: 'claude-sonnet-4-5', proxyUrl: '', maxTokens: 1000,
    });
    return { out, captured };
  } catch (e) { return { error: String(e && e.message || e) }; } finally { window.fetch = orig; }
})()`);
if (parse.__error) console.log('EVAL ERROR', parse.detail);
check('Claude 流式解析拼出完整文本', parse.out?.content === '{"single":[]}', JSON.stringify(parse.out));
check('Claude 请求确实打到 /messages 且带 stream:true', String(parse.captured?.url || '').endsWith('/v1/messages') && parse.captured?.body?.stream === true, String(parse.captured?.url));

// 3) 界面：15 个供应商 + 每个都有 svg 图标 + 地址标签随协议切换
await ev('window._openAiModal(); true');
await sleep(700);
const ui = await ev(`(() => {
  const chips = [...document.querySelectorAll('.provider-chip')];
  return {
    count: chips.length,
    names: chips.map(c => c.textContent.trim()),
    withSvg: chips.filter(c => c.querySelector('svg')).length,
    label: ([...document.querySelectorAll('.field-label')].find(e => e.textContent.includes('API 地址')) || {}).textContent || '',
  };
})()`);
check('供应商数量 = 15', ui.count === 15, String(ui.count));
check('全部供应商都有矢量图标', ui.withSvg === ui.count, `${ui.withSvg}/${ui.count}`);
check('新增四家出现在列表里', ['Google Gemini', 'Anthropic Claude', 'MiniMax', '小米 MiMo'].every((n) => ui.names.some((x) => x.includes(n))), ui.names.join(' / '));

const labelSwitch = await ev(`(() => {
  const pick = (id) => { window._pickProvider(id); const el = [...document.querySelectorAll('.field-label')].find(e => e.textContent.includes('API 地址')); return el ? el.textContent : ''; };
  const anth = pick('anthropic');
  const gem = pick('gemini');
  return { anth, gem };
})()`);
check('选 Claude 时地址标签改成 Claude 协议', /Claude 协议/.test(labelSwitch.anth), labelSwitch.anth);
check('选 Gemini 时地址标签回到 OpenAI 兼容', /OpenAI 兼容/.test(labelSwitch.gem), labelSwitch.gem);

const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-ai-providers.png', Buffer.from(shot.result.data, 'base64'));

console.log(`\n${results.filter(Boolean).length}/${results.length} 通过`);
chrome.kill();
try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(results.every(Boolean) ? 0 : 1);

