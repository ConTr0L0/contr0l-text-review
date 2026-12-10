// 首页控件行换行对比：旧版（无胶囊）vs 新版（带题库胶囊）
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const TARGETS = [
  ['旧版（答题卡前备份）', 'D:/codex workspace/前端/期末复习系统/历史备份/期末复习-单文件版.bak-答题卡前.html'],
  ['新版（带题库胶囊）', 'D:/codex workspace/前端/期末复习系统/期末复习-单文件版.html'],
];
const WIDTHS = [390, 430, 768];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const session = JSON.stringify({ v: 1, savedAt: Date.now(), subjectId: 'b', category: 'single', mode: 'shuffle', startMode: 'shuffle',
  lastAnswerMode: 'shuffle', questions: [{ q: '1', opts: ['a', 'b'], ans: 0, _type: 'single' }, { q: '2', opts: ['a', 'b'], ans: 0, _type: 'single' }, { q: '3', opts: ['a', 'b'], ans: 0, _type: 'single' }],
  originalOrder: [{ q: '1', opts: ['a', 'b'], ans: 0, _type: 'single' }, { q: '2', opts: ['a', 'b'], ans: 0, _type: 'single' }, { q: '3', opts: ['a', 'b'], ans: 0, _type: 'single' }],
  index: 1, answeredSet: { 'exam-0': 'correct' }, userAnswers: { 'exam-0': 0 }, examStartTime: Date.now() });
const data = JSON.stringify({ subjects: { b: { name: '高等数学（上）期末冲刺复习题库', createdAt: '2026-12-10',
  questions: { single: [{ q: '1', opts: ['a', 'b'], ans: 0 }], multi: [], judge: [], fill: [], short: [] } } }, wrongBook: {}, stats: [] });

let port = 9340;
for (const [label, file] of TARGETS) {
  for (const width of WIDTHS) {
    const p = port++;
    const profile = mkdtempSync(join(tmpdir(), 'dsh-cmp-'));
    const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
      '--no-first-run', '--no-default-browser-check', '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--hide-scrollbars',
      `--remote-debugging-port=${p}`, `--user-data-dir=${profile}`, `--window-size=${width},900`, pathToFileURL(file).href], { stdio: 'ignore' });
    let wsUrl = null;
    for (let i = 0; i < 60 && !wsUrl; i++) {
      try { const l = await (await fetch(`http://127.0.0.1:${p}/json/list`)).json(); const t = l.find(x => x.type === 'page'); if (t) wsUrl = t.webSocketDebuggerUrl; } catch {}
      if (!wsUrl) await sleep(200);
    }
    const ws = new WebSocket(wsUrl); let id = 0; const pending = new Map();
    ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
    await new Promise(r => ws.addEventListener('open', r));
    const send = (m, pr = {}) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: m, params: pr })); return new Promise(r => pending.set(mid, r)); };
    const evalJS = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value; };
    await send('Page.enable');
    for (let i = 0; i < 40; i++) { if (await evalJS("location.protocol === 'file:' && document.readyState === 'complete'").catch(() => false)) break; await sleep(200); }
    await evalJS(`localStorage.setItem('final_review_system_data_v141', ${JSON.stringify(data)}); localStorage.setItem('final_review_session_v1', ${JSON.stringify(session)}); true`);
    await evalJS('location.reload()');
    await sleep(1500);
    const m = await evalJS(`(() => {
      const row = document.querySelector('.home-actions');
      const icons = document.querySelector('.home-controls');
      const btns = [...document.querySelectorAll('.home-actions button')];
      const r = row.getBoundingClientRect();
      const names = [...document.querySelectorAll('.home-actions button, .home-controls > .btn-icon')];
      return {
        rowHeight: Math.round(r.height),
        rows: new Set(names.map(b => Math.round(b.getBoundingClientRect().top / 24))).size,
        tops: names.map(b => (b.textContent || b.getAttribute('aria-label') || '~').replace(/\\s+/g, ' ').trim().slice(0, 8) + '@' + Math.round(b.getBoundingClientRect().top)),
        controlsHeight: Math.round(icons.getBoundingClientRect().height),
        overflow: Math.round(r.right) > Math.round(icons.getBoundingClientRect().right) + 1,
      };
    })()`);
    console.log(`${label} @${width}px → 行数=${m.rows} 控件高=${m.controlsHeight}px ${m.overflow ? '溢出!' : 'ok'} | ${m.tops.join(' , ')}`);
    chrome.kill();
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}



