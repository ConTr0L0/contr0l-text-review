// 移动端适配检查：多宽度下顶栏/答题卡/题号格是否溢出、点击区是否够大
// 用法：node test-mobile.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FILE = 'D:/codex workspace/前端/期末复习系统/期末复习-单文件版.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const data = JSON.stringify({
  subjects: { b: { name: '高等数学（上）期末冲刺复习题库-第二版', createdAt: '2026-12-10',
    questions: { single: Array.from({ length: 9 }, (_, i) => ({ q: 'Q' + (i + 1), opts: ['a', 'b'], ans: 0 })), multi: [], judge: [], fill: [], short: [] } } },
  wrongBook: {}, stats: [],
});
const SESSION_QS = Array.from({ length: 9 }, (_, i) => ({ q: 'Q' + (i + 1), opts: ['a', 'b'], ans: 0, _type: 'single' }));
const session = JSON.stringify({
  v: 1, savedAt: Date.now(), subjectId: 'b', category: 'single', mode: 'order', startMode: 'order',
  lastAnswerMode: 'order',
  questions: SESSION_QS,
  originalOrder: SESSION_QS,
  index: 1, answeredSet: { 'exam-0': 'correct' }, userAnswers: { 'exam-0': 0 }, examStartTime: Date.now(),
});

const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`); };

async function prepare(width, height, label) {
  const port = 9380 + Math.floor(Math.random() * 200);
  const profile = mkdtempSync(join(tmpdir(), 'dsh-mob-'));
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--hide-scrollbars',
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${width},${height}`, pathToFileURL(FILE).href], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 60 && !wsUrl; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const t = l.find((x) => x.type === 'page'); if (t) wsUrl = t.webSocketDebuggerUrl; } catch {}
    if (!wsUrl) await sleep(200);
  }
  const ws = new WebSocket(wsUrl); let id = 0; const pending = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  await new Promise((r) => ws.addEventListener('open', r));
  const send = (m, pr = {}) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: m, params: pr })); return new Promise((r) => pending.set(mid, r)); };
  const evalJS = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) return 'THROW:' + (r.result.exceptionDetails.exception?.description || '').split('\n')[0];
    return r.result?.result?.value;
  };
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
  for (let i = 0; i < 40; i++) { if (await evalJS("document.readyState === 'complete' && !!document.getElementById('app')")) break; await sleep(200); }
  await evalJS(`localStorage.setItem('final_review_system_data_v141', ${JSON.stringify(data)}); localStorage.setItem('final_review_session_v1', ${JSON.stringify(session)}); true`);
  await evalJS('location.reload()');
  await sleep(1500);
  for (const y of [0, 120, 0]) { await evalJS(`window.scrollTo(0, ${y}); window.dispatchEvent(new Event('scroll')); true`); await sleep(200); }
  return { width, height, label, send, evalJS, close: () => { chrome.kill(); try { rmSync(profile, { recursive: true, force: true }); } catch {} } };
}

const widths = [[320, 640], [360, 740], [375, 667], [390, 844], [414, 896], [430, 932]];

for (const [w, h] of widths) {
  const run = await prepare(w, h, `${w}x${h}`);
  const home = await run.evalJS(`(() => {
    const de = document.documentElement;
    const btn = document.querySelector('.home-resume-btn');
    const b = btn && btn.getBoundingClientRect();
    const ctl = document.querySelector('.home-controls');
    const icons = [...document.querySelectorAll('.home-controls > .btn-icon')];
    return {
      pageOverflow: de.scrollWidth - de.clientWidth,
      btnRight: b ? Math.round(b.right) : -1,
      btnLeft: b ? Math.round(b.left) : -1,
      btnH: b ? Math.round(b.height) : -1,
      ctlH: ctl ? Math.round(ctl.getBoundingClientRect().height) : -1,
      iconWraps: icons.length > 1 ? Math.abs(Math.round(icons[0].getBoundingClientRect().top - icons[1].getBoundingClientRect().top)) > 4 : false,
      nameTruncated: (() => { const n = document.querySelector('.home-resume-subject-name'); return n ? n.scrollWidth > n.clientWidth + 1 : null; })(),
      fontPx: parseFloat(getComputedStyle(document.body).fontSize),
    };
  })()`);
  check(`${run.label} 首页无横向溢出`, home.pageOverflow <= 0, `scrollWidth-clientWidth=${home.pageOverflow}`);
  check(`${run.label} 续做按钮在视口内`, home.btnLeft >= 0 && home.btnRight <= w, `L=${home.btnLeft} R=${home.btnRight} vw=${w}`);
  check(`${run.label} 续做按钮触控高度 ≥ 36`, home.btnH >= 36, `h=${home.btnH}px`);
  check(`${run.label} 两个图标不换行`, home.iconWraps === false, `ctlH=${home.ctlH}px`);
  run.close();
}

// 页面级横扫：320/375 下各页都不能横向溢出
for (const [w, h] of [[320, 640], [375, 667]]) {
  const run = await prepare(w, h, `${w}x${h} 分页`);
  const pages = [
    ['首页', "window._navigateTo && window._navigateTo('home'); true"],
    ['上传题库', "window._navigateTo && window._navigateTo('upload'); true"],
    ['选择题库', "window._navigateTo && window._navigateTo('subjects'); true"],
  ];
  for (const [name, nav] of pages) {
    await run.evalJS(nav);
    await sleep(600);
    const m = await run.evalJS(`(() => { const d = document.documentElement; return { overflow: d.scrollWidth - d.clientWidth, h: d.scrollHeight }; })()`);
    check(`${run.label} ${name}无横向溢出`, m.overflow <= 0, `overflow=${m.overflow}`);
  }
  run.close();
}

// 横屏（844x390）：顶栏与答题卡仍可用
{
  const run = await prepare(844, 390, '844x390 横屏');
  const home = await run.evalJS(`(() => { const d = document.documentElement; const b = document.querySelector('.home-resume-btn'); const r = b && b.getBoundingClientRect(); return { overflow: d.scrollWidth - d.clientWidth, btnR: r ? Math.round(r.right) : -1 }; })()`);
  check('844x390 横屏首页无横向溢出', home.overflow <= 0, `overflow=${home.overflow}`);
  check('844x390 横屏续做按钮未越界', home.btnR > 0 && home.btnR <= 844, `R=${home.btnR}`);
  await run.evalJS("document.querySelector('.home-resume-btn')?.click(); true");
  await sleep(1100);
  await run.evalJS("[...document.querySelectorAll('button')].find(b => /答题卡/.test(b.textContent))?.click(); true");
  await sleep(700);
  const sheet = await run.evalJS(`(() => {
    const p = document.querySelector('.answer-sheet-panel');
    if (!p) return null;
    const r = p.getBoundingClientRect();
    const sc = p.querySelector('.answer-sheet-scroll');
    return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height),
      scrollable: sc ? sc.scrollHeight > sc.clientHeight : false,
      chips: p.querySelectorAll('.answer-cell').length };
  })()`);
  check('844x390 横屏答题卡面板在视口内', !!sheet && sheet.t >= 0 && sheet.b <= 390, JSON.stringify(sheet));
  check('844x390 横屏题号仍可见', !!sheet && sheet.chips >= 9, `chips=${sheet?.chips}`);
  const shot = await run.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-mobile-landscape.png', Buffer.from(shot.result.data, 'base64'));
  run.close();
}

console.log(`\n${results.filter(Boolean).length}/${results.length} 通过`);
for (const [w, h] of [[375, 667], [320, 568]]) {
  const run = await prepare(w, h, `${w}x${h} 练习页`);
  await run.evalJS("document.querySelector('.home-resume-btn')?.click(); true");
  await sleep(1200);
  const prac = await run.evalJS(`(() => {
    const de = document.documentElement;
    const tb = document.querySelector('.practice-toolbar, .practice-topbar, .session-bar');
    const sheetBtn = [...document.querySelectorAll('button')].find(b => /答题卡/.test(b.textContent));
    const sb = sheetBtn && sheetBtn.getBoundingClientRect();
    const nav = [...document.querySelectorAll('button')].find(b => /上一题|下一题/.test(b.textContent));
    const nb = nav && nav.getBoundingClientRect();
    return { pageOverflow: de.scrollWidth - de.clientWidth, hasToolbar: !!tb,
      sheetRight: sb ? Math.round(sb.right) : -1, sheetH: sb ? Math.round(sb.height) : -1,
      navH: nb ? Math.round(nb.height) : -1, sheetText: sheetBtn ? sheetBtn.textContent.trim().slice(0, 12) : '' };
  })()`);
  check(`${run.label} 练习页无横向溢出`, prac.pageOverflow <= 0, `overflow=${prac.pageOverflow}`);
  check(`${run.label} 答题卡按钮可见且在视口内`, prac.sheetRight > 0 && prac.sheetRight <= w, `R=${prac.sheetRight} h=${prac.sheetH}`);
  check(`${run.label} 答题卡按钮触控高度 ≥ 32`, prac.sheetH >= 32, `${prac.sheetH}px`);
  check(`${run.label} 上一题/下一题触控高度 ≥ 36`, prac.navH === -1 || prac.navH >= 36, `${prac.navH}px`);

  const pracShot = await run.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`D:/codex workspace/前端/期末复习系统/.qa-mobile-practice-${w}.png`, Buffer.from(pracShot.result.data, 'base64'));
  // 打开答题卡
  await run.evalJS("[...document.querySelectorAll('button')].find(b => /答题卡/.test(b.textContent))?.click(); true");
  await sleep(700);
  const sheet = await run.evalJS(`(() => {
    const p = document.querySelector('.answer-sheet-panel');
    if (!p) return null;
    const r = p.getBoundingClientRect();
    const chips = [...p.querySelectorAll('.answer-cell')];
    const sizes = chips.map(c => Math.round(c.getBoundingClientRect().width));
    const groups = [...p.querySelectorAll('.answer-sheet-group')].map(g => g.getBoundingClientRect().width);
    return { panel: { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) },
      chipMin: sizes.length ? Math.min(...sizes) : -1, chipMax: sizes.length ? Math.max(...sizes) : -1,
      cols: Math.max(...[...p.querySelectorAll('.answer-sheet-group')].map(g => new Set([...g.querySelectorAll('.answer-cell')].map(c => Math.round(c.getBoundingClientRect().left))).size)),
      groupsOverflow: groups.some(x => x > p.clientWidth + 1),
      scrolls: p.scrollHeight > p.clientHeight };
  })()`);
  check(`${run.label} 答题卡面板在视口内`, !!sheet && sheet.panel.l >= 0 && sheet.panel.r <= w && sheet.panel.t >= 0 && sheet.panel.b <= h, JSON.stringify(sheet?.panel));
  check(`${run.label} 题号触控 ≥ 40`, !!sheet && sheet.chipMin >= 40, `min=${sheet?.chipMin} max=${sheet?.chipMax}`);
  check(`${run.label} 题号每行 ≥ 4 个`, !!sheet && sheet.cols >= 4, `cols=${sheet?.cols}`);
  check(`${run.label} 分组不横向溢出`, !!sheet && sheet.groupsOverflow === false, String(sheet?.groupsOverflow));

  const geo = await run.evalJS(`(() => {
    const p = document.querySelector('.answer-sheet-panel');
    const g = document.querySelector('.answer-sheet-group');
    const gr = document.querySelector('.answer-sheet-grid');
    const f = (x) => (x ? Math.round(x.getBoundingClientRect().width) : -1);
    return { panel: f(p), body: f(p.querySelector('.answer-sheet-body')), scroll: f(p.querySelector('.answer-sheet-scroll')),
      group: f(g), grid: f(gr), tpl: gr ? getComputedStyle(gr).gridTemplateColumns : '' };
  })()`);
  console.log('  geo:', JSON.stringify(geo));
  const shot = await run.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`D:/codex workspace/前端/期末复习系统/.qa-mobile-sheet-${w}.png`, Buffer.from(shot.result.data, 'base64'));
  run.close();
}

console.log(`\n${results.filter(Boolean).length}/${results.length} 通过`);
process.exit(results.every(Boolean) ? 0 : 1);



