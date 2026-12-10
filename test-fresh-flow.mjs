// 真实点击链路自测：首页开始复习 → 选题库 → 选作答方式 → 练习页；验证会话已落盘
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PAGE = 'file:///D:/codex%20workspace/%E5%89%8D%E7%AB%AF/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0%E7%B3%BB%E7%BB%9F/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0-%E5%8D%95%E6%96%87%E4%BB%B6%E7%89%88.html';
const PORT = 9336;
const profile = mkdtempSync(join(tmpdir(), 'dsh-qa4-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--allow-file-access-from-files', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=1280,900', PAGE], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (n, ok, d = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${d ? ' · ' + d : ''}`); };
async function wsUrl() { for (let i = 0; i < 40; i++) { try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p.webSocketDebuggerUrl; } catch {} await sleep(250); } throw new Error('no chrome'); }
const ws = new WebSocket(await wsUrl()); let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
await new Promise(r => ws.addEventListener('open', r));
const send = (m, p = {}) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: m, params: p })); return new Promise(r => pending.set(mid, r)); };
const evalJS = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result?.result?.value; };
const clickText = (sel, text) => evalJS(`(() => {
  const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(b => (b.textContent || '').replace(/\\s+/g,' ').includes(${JSON.stringify(text)}));
  if (!el) return false; el.click(); return true;
})()`);

const seed = `localStorage.setItem('final_review_system_data_v141', JSON.stringify({ subjects: { t3: { name: '点击链路题库', createdAt: '2026-12-10', questions: {
  single: [
    { q: '单选一：1+1=?', opts: ['1','2','3'], ans: 1 },
    { q: '单选二：2+2=?', opts: ['3','4','5'], ans: 1 },
    { q: '单选三：3+3=?', opts: ['5','6','7'], ans: 1 }
  ], multi: [], judge: [], fill: [], short: [] } } }, wrongBook: {}, stats: [] }));
localStorage.removeItem('final_review_session_v1'); true`;

await send('Page.enable');
for (let i = 0; i < 40; i++) {
  const ok = await evalJS("location.protocol === 'file:' && document.readyState === 'complete'").catch(() => false);
  if (ok) break;
  await sleep(250);
}
await evalJS(seed);
await evalJS('location.reload()');
await sleep(1200);
check('无残留会话时首页不显示续做', (await evalJS("!document.querySelector('.home-resume-btn')")) === true);

check('点击「开始复习」', await clickText('button', '开始复习'));
await sleep(500);
const pickerBtns = await evalJS("[...document.querySelectorAll('button')].map(b => (b.textContent||'').replace(/\\s+/g,' ').trim()).slice(0, 12)");
check('进入题库选择页', await evalJS("!!document.querySelector('.subject-picker-intro, .card-hover')"), pickerBtns.slice(0, 6).join(' | '));

check('选择题库', await clickText('button, .card-hover', '点击链路题库'));
await sleep(500);
const inSubject = await evalJS("(document.querySelector('h2')?.textContent || '').trim()");
check('进入题库页', /点击链路题库/.test(inSubject), inSubject);

check('点击「单选题」卡片', await clickText('button', '单选题'));
await sleep(500);
check('选择「顺序」作答', await clickText('button', '顺序'));
await sleep(700);
const exam = await evalJS(`(() => ({
  card: !!document.getElementById('answerCardBtn'),
  indicator: (document.getElementById('qIndicator')?.textContent || '').trim(),
  session: (() => { try { const s = JSON.parse(localStorage.getItem('final_review_session_v1') || 'null'); return s ? s.category + '/' + s.questions.length + '/idx' + s.index : null; } catch { return 'bad'; } })(),
}))()`);
check('进入练习页且有答题卡入口', exam.card && /第 1 \/ 3 题/.test(exam.indicator), exam.indicator);
check('新练习已写入会话', exam.session === 'single/3/idx0', String(exam.session));

// 答题卡在桌面端也能正常打开（面板居中）
await evalJS("document.getElementById('answerCardBtn').click()");
await sleep(700);
const desktopPanel = await evalJS(`(() => { const p = document.querySelector('.answer-sheet-panel'); if (!p) return null; const r = p.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), viewport: innerHeight }; })()`);
check('桌面端答题卡尺寸正常', !!desktopPanel && desktopPanel.w <= 560 && desktopPanel.top > 0 && desktopPanel.top + desktopPanel.h <= desktopPanel.viewport + 1, JSON.stringify(desktopPanel));

console.log(`\n${results.filter(Boolean).length}/${results.length} 通过`);
chrome.kill();
try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(results.every(Boolean) ? 0 : 1);

