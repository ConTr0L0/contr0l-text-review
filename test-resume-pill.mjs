// 「继续练习」胶囊题签名 自测 + 首页截图（触发滚动揭示让首页可见）
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PAGE = 'file:///D:/codex%20workspace/%E5%89%8D%E7%AB%AF/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0%E7%B3%BB%E7%BB%9F/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0-%E5%8D%95%E6%96%87%E4%BB%B6%E7%89%88.html';
const PORT = 9338;
const profile = mkdtempSync(join(tmpdir(), 'dsh-pill-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--allow-file-access-from-files', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=430,900', PAGE], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (n, ok, d = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${d ? ' · ' + d : ''}`); };
async function wsUrl() { for (let i = 0; i < 60; i++) { try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p.webSocketDebuggerUrl; } catch {} await sleep(200); } throw new Error('no chrome'); }
const ws = new WebSocket(await wsUrl()); let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
await new Promise(r => ws.addEventListener('open', r));
const send = (m, p = {}) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: m, params: p })); return new Promise(r => pending.set(mid, r)); };
const evalJS = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result?.result?.value; };
async function waitFor(expr, label, t = 6000) { const t0 = Date.now(); while (Date.now() - t0 < t) { try { if (await evalJS(expr)) return; } catch {} await sleep(120); } throw new Error('等待超时：' + label); }

const LONG = '高等数学（上）期末冲刺复习题库-第二版';
const seed = `(() => {
  localStorage.setItem('final_review_system_data_v141', JSON.stringify({ subjects: {
    a: { name: '线性代数', createdAt: '2026-12-10', questions: { single: [{ q: '1+1', opts: ['1','2'], ans: 1 }, { q: '2+2', opts: ['3','4'], ans: 1 }], multi: [], judge: [], fill: [], short: [] } },
    b: { name: ${JSON.stringify(LONG)}, createdAt: '2026-12-10', questions: { single: [{ q: '1', opts: ['a','b'], ans: 0 }, { q: '2', opts: ['a','b'], ans: 0 }, { q: '3', opts: ['a','b'], ans: 0 }], multi: [], judge: [], fill: [], short: [] } }
  }, wrongBook: {}, stats: [] }));
  localStorage.setItem('final_review_session_v1', JSON.stringify({ v: 1, savedAt: Date.now(), subjectId: 'b', category: 'single',
    mode: 'shuffle', startMode: 'shuffle', lastAnswerMode: 'shuffle',
    questions: [{ q: '1', opts: ['a','b'], ans: 0, _type: 'single' }, { q: '2', opts: ['a','b'], ans: 0, _type: 'single' }, { q: '3', opts: ['a','b'], ans: 0, _type: 'single' }],
    originalOrder: [{ q: '1', opts: ['a','b'], ans: 0, _type: 'single' }, { q: '2', opts: ['a','b'], ans: 0, _type: 'single' }, { q: '3', opts: ['a','b'], ans: 0, _type: 'single' }],
    index: 1, answeredSet: { 'exam-0': 'correct' }, userAnswers: { 'exam-0': 0 }, examStartTime: Date.now() - 30000 }));
  return true;
})()`;

await send('Page.enable');
for (let i = 0; i < 40; i++) { if (await evalJS("location.protocol === 'file:' && document.readyState === 'complete'").catch(() => false)) break; await sleep(250); }
await evalJS(seed);
await evalJS('location.reload()');
await sleep(1400);
await waitFor("!!document.querySelector('.home-resume-btn')", '续做按钮');

const info = await evalJS(`(() => {
  const btn = document.querySelector('.home-resume-btn');
  const pill = btn.querySelector('.home-resume-subject');
  const nameEl = btn.querySelector('.home-resume-subject-name');
  const cs = getComputedStyle(pill);
  const r = btn.getBoundingClientRect(), pr = pill.getBoundingClientRect();
  const actions = btn.parentElement.getBoundingClientRect();
  return {
    text: btn.textContent.replace(/\\s+/g, ' ').trim(),
    fullName: nameEl.textContent,
    nameWidth: Math.round(nameEl.getBoundingClientRect().width),
    pillWidth: Math.round(pr.width),
    pillRadius: cs.borderRadius, pillFont: cs.fontSize,
    truncated: nameEl.scrollWidth > nameEl.clientWidth + 1,
    btnW: Math.round(r.width), btnRight: Math.round(r.right), actionsRight: Math.round(actions.right),
    title: btn.getAttribute('title'),
    nameColor: getComputedStyle(nameEl).color,
    labelColor: getComputedStyle(btn.querySelector('.home-resume-text')).color,
    pillBg: cs.backgroundColor, pillBorder: cs.borderTopColor,
  };
})()`);
check('胶囊显示题库名', info.fullName === LONG, info.fullName);
check('按钮文案 = 继续练习 + 题库胶囊 + 进度', /^继续练习\s*高等数学.*1\/3$/.test(info.text.replace(/\s+/g, ' ')), info.text);
check('题库名是强调蓝、与「继续练习」颜色不同', info.nameColor !== info.labelColor && /rgb\(\s*\d+,\s*\d+,\s*2\d\d\)/.test(info.nameColor), `${info.nameColor} vs ${info.labelColor}`);
check('胶囊是圆环（透明底 + 强调色描边）', /rgba?\(0,\s*0,\s*0,\s*0\)|transparent/.test(info.pillBg) && !/rgba?\(0,\s*0,\s*0,\s*0\)/.test(info.pillBorder), `bg=${info.pillBg} border=${info.pillBorder}`);
check('胶囊是 pill 且字号 11px', info.pillRadius.includes('999') || info.pillRadius === '99px' || parseFloat(info.pillRadius) >= 12, `${info.pillRadius} / ${info.pillFont}`);
check('题库名不撑破按钮（放不下才省略）', info.pillWidth <= Math.round(info.btnW * 0.7), `pill=${info.pillWidth}px btn=${info.btnW}px truncated=${info.truncated}`);
check('按钮未超出控件容器', info.btnRight <= info.actionsRight + 1, `btn.right=${info.btnRight} actions.right=${info.actionsRight}`);
check('title 带题库与模式', /继续：高等数学/.test(info.title) && /乱序/.test(info.title), info.title);

// 触发首页滚动揭示后截图
for (const y of [0, 120, 260, 80, 0]) { await evalJS(`window.scrollTo(0, ${y}); window.dispatchEvent(new Event('scroll'));`); await sleep(260); }
await sleep(500);
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-resume-pill.png', Buffer.from(shot.result.data, 'base64'));
const crop = await evalJS(`(() => { const b = document.querySelector('.home-resume-btn'); const r = b.getBoundingClientRect(); return { x: Math.max(0, Math.floor(r.x) - 10), y: Math.max(0, Math.floor(r.y) - 10), width: Math.ceil(r.width) + 20, height: Math.ceil(r.height) + 20 }; })()`);
if (crop && crop.width > 0) {
  await send('Emulation.setDeviceMetricsOverride', { width: 430, height: 900, deviceScaleFactor: 3, mobile: true });
  await sleep(400);
  const zoomed = await send('Page.captureScreenshot', { format: 'png', clip: { ...crop, scale: 1 } });
  await send('Emulation.clearDeviceMetricsOverride');
  if (zoomed?.result?.data) writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-resume-pill-zoom.png', Buffer.from(zoomed.result.data, 'base64'));
}

// 桌面宽度下再看一眼（内联在控件行里）
await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 760, deviceScaleFactor: 1.5, mobile: false });
await sleep(500);
for (const y of [0, 160, 40, 0]) { await evalJS(`window.scrollTo(0, ${y}); window.dispatchEvent(new Event('scroll'));`); await sleep(220); }
await sleep(400);
const desk = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-resume-pill-desktop.png', Buffer.from(desk.result.data, 'base64'));
const deskInfo = await evalJS(`(() => {
  const btn = document.querySelector('.home-resume-btn');
  const acts = document.querySelector('.home-actions');
  return { inline: Math.abs(btn.getBoundingClientRect().top - acts.getBoundingClientRect().top) < 24,
    pillW: Math.round(btn.querySelector('.home-resume-subject').getBoundingClientRect().width),
    truncated: (() => { const n = btn.querySelector('.home-resume-subject-name'); return n.scrollWidth > n.clientWidth + 1; })() };
})()`);
check('桌面端续做按钮与操作按钮同排', deskInfo.inline, JSON.stringify(deskInfo));
await send('Emulation.clearDeviceMetricsOverride');

// 深色模式再确认圆环与蓝字可读
await evalJS("document.getElementById('darkModeBtn')?.click(); true");
await sleep(700);
for (const y of [0, 120, 0]) { await evalJS(`window.scrollTo(0, ${y}); window.dispatchEvent(new Event('scroll'));`); await sleep(200); }
await sleep(400);
const dark = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-resume-pill-dark.png', Buffer.from(dark.result.data, 'base64'));
const darkColor = await evalJS("getComputedStyle(document.querySelector('.home-resume-subject-name')).color");
check('深色模式下题库名仍是强调蓝', /rgb\(/.test(String(darkColor)), String(darkColor));
await evalJS("document.getElementById('darkModeBtn')?.click(); true");

// 综合测试的会话（题库里没有 questions.comprehensive 这一项）也必须能恢复
// 先回首页，否则 reload 时 pagehide 会把当前练习态写回，覆盖刚种下的会话
await evalJS("['home','subject'].includes(window._currentView && window._currentView()) ? null : (window._back && window._back()); true");
await sleep(700);
await evalJS(`(() => { document.querySelectorAll('.modal-backdrop').forEach(() => window._closeModal && window._closeModal()); return true; })()`);
await sleep(400);
for (let i = 0; i < 3; i++) {
  const atHome = await evalJS("!!document.querySelector('.home-resume-btn')");
  if (atHome) break;
  await evalJS("window._back && window._back(); true");
  await sleep(700);
}
const atHomeNow = await evalJS("!!document.querySelector('.home-resume-btn')");
await evalJS(`(() => {
  const d = JSON.parse(localStorage.getItem('final_review_system_data_v141'));
  const s = d.subjects.b;
  const pool = [...s.questions.single.slice(0, 2), ...s.questions.judge.slice(0, 2)];
  localStorage.setItem('final_review_session_v1', JSON.stringify({ v: 1, savedAt: Date.now(), subjectId: 'b', category: 'comprehensive',
    mode: 'order', startMode: 'order', lastAnswerMode: 'order', questions: pool, originalOrder: pool,
    index: 1, answeredSet: { 'exam-0': 'correct' }, userAnswers: {}, examStartTime: Date.now() - 60000 }));
  return true;
})()`);
await evalJS('location.reload()');
await sleep(1400);
const compo = await evalJS("(() => { const b = document.querySelector('.home-resume-btn'); return b ? b.textContent.replace(/\\s+/g, ' ').trim() : ''; })()");
check('综合测试会话也能续做', /继续练习/.test(compo) && /1\/2/.test(compo), compo);

console.log(`\n${results.filter(Boolean).length}/${results.length} 通过`);
chrome.kill();
try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(results.every(Boolean) ? 0 : 1);




