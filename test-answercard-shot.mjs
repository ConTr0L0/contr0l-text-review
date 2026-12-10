// 仅截图：等动画结束后抓答题卡与首页续做入口
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PAGE = 'file:///D:/codex%20workspace/%E5%89%8D%E7%AB%AF/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0%E7%B3%BB%E7%BB%9F/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0-%E5%8D%95%E6%96%87%E4%BB%B6%E7%89%88.html';
const PORT = 9335;
const profile = mkdtempSync(join(tmpdir(), 'dsh-qa3-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--allow-file-access-from-files', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=430,900', PAGE], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function wsUrl() { for (let i = 0; i < 40; i++) { try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p.webSocketDebuggerUrl; } catch {} await sleep(250); } throw new Error('no chrome'); }
const ws = new WebSocket(await wsUrl()); let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
await new Promise(r => ws.addEventListener('open', r));
const send = (m, p = {}) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: m, params: p })); return new Promise(r => pending.set(mid, r)); };
const evalJS = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.text); return r.result?.result?.value; };

const q = (type, i) => type === 'single' ? { q: `单选第${i}题`, opts: ['A选项', 'B选项', 'C选项'], ans: 0, _type: 'single' }
  : type === 'multi' ? { q: `多选第${i}题`, opts: ['A选项', 'B选项', 'C选项', 'D选项'], ans: [0, 2], _type: 'multi' }
  : type === 'judge' ? { q: `判断第${i}题`, ans: true, _type: 'judge' }
  : type === 'fill' ? { q: `填空第${i}题（ ）`, ans: '答案', _type: 'fill' }
  : { q: `简答第${i}题`, a: '参考答案', _type: 'short' };
const build = (t, n) => Array.from({ length: n }, (_, i) => q(t, i + 1));
const pool = [...build('single', 4), ...build('multi', 2), ...build('judge', 3), ...build('fill', 2), ...build('short', 1)];
const seed = `(() => {
  localStorage.setItem('final_review_system_data_v141', JSON.stringify({ subjects: { t2: { name: '综合自测题库', createdAt: '2026-12-10', questions: {
    single: ${JSON.stringify(build('single', 4))}, multi: ${JSON.stringify(build('multi', 2))}, judge: ${JSON.stringify(build('judge', 3))},
    fill: ${JSON.stringify(build('fill', 2))}, short: ${JSON.stringify(build('short', 1))} } } }, wrongBook: {}, stats: [] }));
  localStorage.setItem('final_review_session_v1', JSON.stringify({ v: 1, savedAt: Date.now(), subjectId: 't2', category: 'comprehensive',
    mode: 'order', startMode: 'order', lastAnswerMode: 'order', questions: ${JSON.stringify(pool)}, originalOrder: ${JSON.stringify(pool)},
    index: 7, answeredSet: {'exam-0':'correct','exam-1':'wrong','exam-4':'correct','exam-6':'pending'}, userAnswers: {}, examStartTime: Date.now() - 120000 }));
  return true;
})()`;
await send('Page.enable');
await evalJS(seed);
await evalJS('location.reload()');
await sleep(1500);
const shotHome = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-home.png', Buffer.from(shotHome.result.data, 'base64'));
await evalJS("document.querySelector('.home-resume-btn').click()");
await sleep(700);
await evalJS("document.getElementById('answerCardBtn').click()");
await sleep(1000);
const shotSheet = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-answercard.png', Buffer.from(shotSheet.result.data, 'base64'));
const op = await evalJS("getComputedStyle(document.querySelector('.answer-sheet-panel')).opacity + '|' + getComputedStyle(document.querySelector('.answer-sheet-panel')).transform");
console.log('panel opacity|transform:', op);
chrome.kill();
try { rmSync(profile, { recursive: true, force: true }); } catch {}

