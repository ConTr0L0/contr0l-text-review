// 答题卡视觉/分组自测：混合题型会话 → 截图 + 「查看练习成绩」未做完拦截
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PAGE = 'file:///D:/codex%20workspace/%E5%89%8D%E7%AB%AF/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0%E7%B3%BB%E7%BB%9F/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0-%E5%8D%95%E6%96%87%E4%BB%B6%E7%89%88.html';
const PORT = 9334;
const profile = mkdtempSync(join(tmpdir(), 'dsh-qa2-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--allow-file-access-from-files', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=430,900', PAGE], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (n, ok, d = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${d ? ' · ' + d : ''}`); };

async function wsUrl() {
  for (let i = 0; i < 40; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p.webSocketDebuggerUrl; } catch {}
    await sleep(250);
  }
  throw new Error('chrome not reachable');
}
const ws = new WebSocket(await wsUrl());
let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
await new Promise(r => ws.addEventListener('open', r));
const send = (method, params = {}) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method, params })); return new Promise(r => pending.set(mid, r)); };
async function evalJS(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
  return r.result?.result?.value;
}
async function waitFor(expr, label, t = 6000) { const t0 = Date.now(); while (Date.now() - t0 < t) { try { if (await evalJS(expr)) return; } catch {} await sleep(120); } throw new Error('等待超时：' + label); }

const q = (type, i) => type === 'single' ? { q: `单选第${i}题`, opts: ['A选项', 'B选项', 'C选项'], ans: 0, _type: 'single' }
  : type === 'multi' ? { q: `多选第${i}题`, opts: ['A选项', 'B选项', 'C选项', 'D选项'], ans: [0, 2], _type: 'multi' }
  : type === 'judge' ? { q: `判断第${i}题`, ans: true, _type: 'judge' }
  : type === 'fill' ? { q: `填空第${i}题（ ）`, ans: '答案', _type: 'fill' }
  : { q: `简答第${i}题`, a: '参考答案', _type: 'short' };

const build = (type, count) => Array.from({ length: count }, (_, i) => q(type, i + 1));
const pool = [...build('single', 4), ...build('multi', 2), ...build('judge', 3), ...build('fill', 2), ...build('short', 1)];
const answered = { 'exam-0': 'correct', 'exam-1': 'wrong', 'exam-4': 'correct', 'exam-6': 'pending' };
const seed = `(() => {
  localStorage.setItem('final_review_system_data_v141', JSON.stringify({ subjects: { t2: { name: '综合自测题库', createdAt: '2026-12-10', questions: {
    single: ${JSON.stringify(build('single', 4))}, multi: ${JSON.stringify(build('multi', 2))}, judge: ${JSON.stringify(build('judge', 3))},
    fill: ${JSON.stringify(build('fill', 2))}, short: ${JSON.stringify(build('short', 1))} } } }, wrongBook: {}, stats: [] }));
  localStorage.setItem('final_review_session_v1', JSON.stringify({ v: 1, savedAt: Date.now(), subjectId: 't2', category: 'comprehensive',
    mode: 'order', startMode: 'order', lastAnswerMode: 'order', questions: ${JSON.stringify(pool)}, originalOrder: ${JSON.stringify(pool)},
    index: 7, answeredSet: ${JSON.stringify(answered)}, userAnswers: {}, examStartTime: Date.now() - 120000 }));
  return true;
})()`;

await send('Page.enable');
await evalJS(seed);
await evalJS('location.reload()');
await sleep(1200);
await waitFor("!!document.querySelector('.home-resume-btn')", '续做入口');
await evalJS("document.querySelector('.home-resume-btn').click()");
await waitFor("!!document.getElementById('answerCardBtn')", '练习页');
await evalJS("window.confirm = () => true; document.getElementById('answerCardBtn').click()");
await waitFor("!!document.querySelector('.answer-sheet-panel')", '答题卡');

const groups = await evalJS(`[...document.querySelectorAll('.answer-sheet-group-title')].map(t => t.textContent.replace(/\\s+/g,' ').trim())`);
check('按题型分组且顺序稳定', groups.length === 5 && /单选题/.test(groups[0]) && /简答题/.test(groups[4]), groups.join(' | '));
const counts = await evalJS(`(() => ({
  cells: document.querySelectorAll('.answer-cell').length,
  correct: document.querySelectorAll('.answer-cell.is-correct').length,
  wrong: document.querySelectorAll('.answer-cell.is-wrong').length,
  pending: document.querySelectorAll('.answer-cell.is-pending').length,
  summary: (document.querySelector('.answer-sheet-summary')?.textContent || '').replace(/\\s+/g,' ').trim(),
}))()`);
check('12 个题号 + 三态统计', counts.cells === 12 && counts.correct === 2 && counts.wrong === 1 && counts.pending === 1 && /4\/12/.test(counts.summary), JSON.stringify(counts));

const shot1 = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-answercard.png', Buffer.from(shot1.result.data, 'base64'));

// 未做完点「查看练习成绩」：应留在答题卡并提示
await evalJS("document.querySelectorAll('.answer-sheet-action')[1].click()");
await sleep(300);
const gated = await evalJS(`(() => ({ open: !!document.querySelector('.answer-sheet-panel'),
  toast: (document.querySelector('#toastContainer')?.textContent || '').replace(/\\s+/g,' ').trim() }))()`);
check('未做完时交卷被拦截', gated.open && /题未作答/.test(gated.toast), gated.toast);

// 首页续做按钮视觉截图
const shot2 = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-sheet2.png', Buffer.from(shot2.result.data, 'base64'));
await evalJS("window._closeModal(); window._navigateTo('home')");
await sleep(500);
const shot3 = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-home.png', Buffer.from(shot3.result.data, 'base64'));

console.log(`\n${results.filter(Boolean).length}/${results.length} 通过`);
chrome.kill();
try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(results.every(Boolean) ? 0 : 1);

