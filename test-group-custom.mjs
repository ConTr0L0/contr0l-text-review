// 分组顺下去 + 自选题目：真实点击链路自测
// 1) 选 5 题顺序练习 → 做完弹出「这一组做完了」
// 2) 下一组 → 接着第 6–10 题；重做这一组 → 仍是第 6–10 题
// 3) 游标落盘：重新进入同分类 5 题，从第 6 题开始（不是又回到第 1 题）
// 4) 自选题目：勾 3 题只练这 3 题，做完弹「自选题目做完了」
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PAGE = 'file:///D:/codex%20workspace/%E5%89%8D%E7%AB%AF/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0%E7%B3%BB%E7%BB%9F/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0-%E5%8D%95%E6%96%87%E4%BB%B6%E7%89%88.html';
const PORT = 9351;
const profile = mkdtempSync(join(tmpdir(), 'dsh-group-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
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
const qNow = () => evalJS("(document.querySelector('[data-question-title]')?.textContent || '').trim()");

const seed = `(() => {
  const single = Array.from({ length: 12 }, (_, i) => ({ q: 'Q' + (i + 1) + ' 题：' + (i + 1) + '+1=?', opts: ['正确项', '干扰一', '干扰二'], ans: 0 }));
  localStorage.setItem('final_review_system_data_v141', JSON.stringify({ subjects: { g1: { name: '分组测试库', createdAt: '2026-12-10', questions: { single, multi: [], judge: [], fill: [], short: [] } } }, wrongBook: {}, stats: [] }));
  localStorage.removeItem('final_review_session_v1');
  localStorage.removeItem('final_review_group_v1');
  return true;
})()`;

await send('Page.enable');
for (let i = 0; i < 40; i++) {
  const ok = await evalJS("location.protocol === 'file:' && document.readyState === 'complete'").catch(() => false);
  if (ok) break;
  await sleep(250);
}
await evalJS(seed);
await evalJS('location.reload()');
await sleep(1300);

// 进入题库 → 单选题 → 5 题 → 顺序
async function openSingle(limitText = '5 题') {
  check('点击「开始复习」', await clickText('button', '开始复习'));
  await sleep(450);
  check('选择题库', await clickText('button, .card-hover', '分组测试库'));
  await sleep(500);
  check('点击「单选题」卡片', await clickText('button', '单选题'));
  await sleep(450);
  if (limitText) { check(`选择题量「${limitText}」`, await clickText('button', limitText)); await sleep(200); }
}

async function answerAll(n) {
  for (let i = 0; i < n; i++) {
    await evalJS("document.querySelector('.option-elegant')?.click(); true");
    await sleep(150);
    if (i < n - 1) { await evalJS("document.getElementById('nextBtn')?.click(); true"); await sleep(180); }
  }
  await sleep(200);
}

const indicator = () => evalJS("(document.getElementById('qIndicator')?.textContent || '').trim()");

await openSingle('5 题');
check('选择「顺序」作答', await clickText('button', '顺序'));
await sleep(800);
check('首组从第 1 题开始', /第 1 \/ 5 题/.test(await indicator()), await indicator());
check('首组题目是 Q1', /^Q1/.test(await qNow()), await qNow());

await answerAll(5);
check('全部答完后出现「查看结果」', await evalJS("(() => { const b = document.getElementById('resultBtn'); return !!b && b.style.display !== 'none'; })()"));
await evalJS("window._goToResult(); true");
await sleep(900);

const modal1 = await evalJS("(document.querySelector('.modal-panel')?.textContent || '').replace(/\\s+/g,' ').trim()");
check('交卷后弹出「这一组做完了」', /这一组做完了/.test(modal1), modal1.slice(0, 60));
check('弹窗给出「下一组」与「重做这一组」', /下一组/.test(modal1) && /重做这一组/.test(modal1), modal1.slice(0, 90));
const shot1 = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-group-done.png', Buffer.from(shot1.result.data, 'base64'));

// 关掉追问弹窗后，报告页仍保留「本组」条，从那里也能进下一组
await evalJS("window._closeModal(); true");
await sleep(400);
const barText = await evalJS("(document.querySelector('.group-bar')?.textContent || '').replace(/\\s+/g,' ').trim()");
check('报告页保留「本组」条', /第 1–5 题/.test(barText) && /下一组/.test(barText), barText);
const shot1b = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-result-group.png', Buffer.from(shot1b.result.data, 'base64'));

// 下一组
await clickText('button', '下一组');
await sleep(900);
check('下一组从第 6 题开始', /第 1 \/ 5 题/.test(await indicator()) && /^Q6/.test(await qNow()), await indicator() + ' | ' + (await qNow()));
const cursor1 = await evalJS("(() => { try { const m = JSON.parse(localStorage.getItem('final_review_group_v1') || '{}'); return (m.g1 && m.g1.single); } catch { return null; } })()");
check('游标已推进到第 6 题（index 5）', cursor1 === 5, String(cursor1));

await answerAll(5);
await evalJS("window._goToResult(); true");
await sleep(800);
await clickText('button', '重做这一组');
await sleep(900);
check('重做这一组仍是第 6–10 题', /^Q6/.test(await qNow()) && /第 1 \/ 5 题/.test(await indicator()), (await qNow()) + ' | ' + (await indicator()));

// 游标持久化：刷新后重新进入同分类 5 题，应从第 6 题开始
await evalJS("localStorage.removeItem('final_review_session_v1'); location.reload(); true");
await sleep(1400);
await openSingle('5 题');
await clickText('button', '顺序');
await sleep(800);
check('再次进入从游标处继续（Q6 而不是 Q1）', /^Q6/.test(await qNow()), await qNow());

// 自选题目：先回题库页
await evalJS("window._back(); true");
await sleep(700);
await clickText('button', '单选题');
await sleep(450);
check('打开「自选题目」', await clickText('button', '自选题目'));
await sleep(600);
const pickInfo = await evalJS(`(() => ({
  rows: document.querySelectorAll('.pick-chip').length,
  count: (document.getElementById('pickCount')?.textContent || '').trim(),
  btn: (document.getElementById('pickStart')?.textContent || '').trim(),
}))()`);
check('自选列表列出全部 12 题', pickInfo.rows === 12, JSON.stringify(pickInfo));
check('未勾选时按钮提示先勾选', /请先勾选/.test(pickInfo.btn), pickInfo.btn);
const shot2 = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-pick-panel.png', Buffer.from(shot2.result.data, 'base64'));

for (const i of [2, 5, 9]) { await evalJS(`(() => { const c = document.querySelector('.pick-chip[data-i="${i}"]'); c.click(); return true; })()`); await sleep(120); }
const pickAfter = await evalJS(`(() => ({ count: (document.getElementById('pickCount')?.textContent || '').trim(), btn: (document.getElementById('pickStart')?.textContent || '').trim() }))()`);
check('勾选 3 题后计数与按钮同步', pickAfter.count === '3' && /3 题/.test(pickAfter.btn), JSON.stringify(pickAfter));
const shotSel = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-pick-selected.png', Buffer.from(shotSel.result.data, 'base64'));

await evalJS("document.getElementById('pickStart').click(); true");
await sleep(900);
check('自选练习只有 3 题', /第 1 \/ 3 题/.test(await indicator()), await indicator());
check('自选练习首题是勾选的 Q3', /^Q3/.test(await qNow()), await qNow());
const customSeq = [];
for (let i = 0; i < 3; i++) {
  customSeq.push((await qNow()).split(' ')[0]);
  await evalJS("document.querySelector('.option-elegant')?.click(); true");
  await sleep(160);
  if (i < 2) { await evalJS("document.getElementById('nextBtn')?.click(); true"); await sleep(190); }
}
check('自选题序列 = 勾选的 Q3,Q6,Q10', customSeq.join(',') === 'Q3,Q6,Q10', customSeq.join(','));
await sleep(200);
await evalJS("window._goToResult(); true");
await sleep(900);
const modal2 = await evalJS("(document.querySelector('.modal-panel')?.textContent || '').replace(/\\s+/g,' ').trim()");
check('自选练习交卷后弹「自选题目做完了」', /自选题目做完了/.test(modal2), modal2.slice(0, 60));

// 移动端：自选面板要能在 375×667 里放下并滚动
await evalJS("window._closeModal(); window._back(); true");
await sleep(700);
await clickText('button', '单选题');
await sleep(450);
await clickText('button', '自选题目');
await sleep(600);
await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 2, mobile: true });
await sleep(600);
const mobilePick = await evalJS(`(() => {
  const p = document.querySelector('.pick-panel'); if (!p) return null;
  const r = p.getBoundingClientRect();
  const list = document.querySelector('.pick-list');
  const foot = document.querySelector('.pick-foot');
  const fr = foot ? foot.getBoundingClientRect() : null;
  return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom),
    vw: innerWidth, vh: innerHeight, rows: document.querySelectorAll('.pick-chip').length,
    listScrollable: !!list && list.scrollHeight > list.clientHeight,
    perRow: (() => { const chips = [...document.querySelectorAll(".pick-grid .pick-chip")]; if (!chips.length) return 0; const top0 = Math.round(chips[0].getBoundingClientRect().top); return chips.filter(c => Math.round(c.getBoundingClientRect().top) === top0).length; })(),
    footVisible: !!fr && fr.bottom <= innerHeight + 1 && fr.top >= 0 };
})()`);
check('375×667 自选面板未越界且底部按钮可见', !!mobilePick && mobilePick.bottom <= mobilePick.vh + 1 && mobilePick.footVisible, JSON.stringify(mobilePick));
check('375×667 题号单行 ≥5 个（网格够密，不会翻很久）', !!mobilePick && mobilePick.perRow >= 5, String(mobilePick && mobilePick.perRow));
const shot3 = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-pick-mobile.png', Buffer.from(shot3.result.data, 'base64'));
await send('Emulation.clearDeviceMetricsOverride');

console.log(`\n${results.filter(Boolean).length}/${results.length} 通过`);
chrome.kill();
try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(results.every(Boolean) ? 0 : 1);




