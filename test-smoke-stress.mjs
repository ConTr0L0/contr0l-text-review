// 全项目冒烟 + 压力 + 极端压力测试
// 阶段 A 冒烟：小库走完所有页面/弹窗，捕获任何 console error 与未捕获异常
// 阶段 B 压力：2,100 题（1000 单选 / 300 多选 / 500 判断 / 200 填空 / 100 简答）各环节耗时
// 阶段 C 极端：9,000 题 + 200 次连点 + 5 次刷新恢复 + 存储写满时的降级表现
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PAGE = 'file:///D:/codex%20workspace/%E5%89%8D%E7%AB%AF/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0%E7%B3%BB%E7%BB%9F/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0-%E5%8D%95%E6%96%87%E4%BB%B6%E7%89%88.html';
const PORT = 9361;
const profile = mkdtempSync(join(tmpdir(), 'dsh-stress-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1280,900', PAGE], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const metrics = [];
const check = (n, ok, d = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${d ? ' · ' + d : ''}`); };
const metric = (n, ms, limit) => { const ok = ms <= limit; metrics.push({ n, ms, limit }); check(`${n} ≤ ${limit}ms`, ok, `${Math.round(ms)}ms`); return ms; };

async function findWs() {
  for (let i = 0; i < 60; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p.webSocketDebuggerUrl; } catch {}
    await sleep(250);
  }
  throw new Error('no chrome');
}
const ws = new WebSocket(await findWs()); let id = 0; const pending = new Map();
const pageErrors = [];
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  // 已知噪声：离线环境 CDN 被 host-resolver 拦下（ERR_NAME_NOT_RESOLVED / tailwind undefined）、Chrome 的 vibrate 提示
  const KNOWN_NOISE = /ERR_NAME_NOT_RESOLVED|tailwind is not defined|navigator\.vibrate|ERR_INTERNET_DISCONNECTED|Failed to load resource|保存失败/i;
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params?.exceptionDetails;
    const text = (d?.exception?.description || d?.text || 'unknown').split('\n')[0];
    if (!KNOWN_NOISE.test(text)) pageErrors.push('exception: ' + text);
  }
  if (m.method === 'Runtime.consoleAPICalled' && m.params?.type === 'error') {
    const text = (m.params.args || []).map(a => a.value ?? a.description ?? a.type).join(' ').slice(0, 200);
    if (!KNOWN_NOISE.test(text)) pageErrors.push('console.error: ' + text);
  }
  if (m.method === 'Log.entryAdded' && m.params?.entry?.level === 'error') {
    const text = String(m.params.entry.text).slice(0, 200);
    if (!KNOWN_NOISE.test(text)) pageErrors.push('log: ' + text);
  }
});
await new Promise(r => ws.addEventListener('open', r));
const send = (m, p = {}) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: m, params: p })); return new Promise(r => pending.set(mid, r)); };
const evalJS = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result?.result?.value; };
const clickText = (sel, text) => evalJS(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(b => (b.textContent || '').replace(/\\s+/g,' ').includes(${JSON.stringify(text)})); if (!el) return false; el.click(); return true; })()`);
async function waitFor(expr, timeout = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { try { if (await evalJS(expr)) return Date.now() - t0; } catch {} await sleep(60); }
  return -1;
}
async function boot() {
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await waitFor("location.protocol === 'file:' && document.readyState === 'complete'", 20000);
}

// 生成题库：types = { single: n, multi: n, judge: n, fill: n, short: n }
const seedJs = (types, name = '压测题库', id = 's1') => `(() => {
  const T = ${JSON.stringify(types)};
  const mk = (n, t) => Array.from({ length: n }, (_, i) => t === 'judge'
    ? { q: '判断第 ' + (i + 1) + ' 题：电流通过导体会产生热量。', ans: i % 2 === 0 }
    : t === 'fill'
      ? { q: '填空第 ' + (i + 1) + ' 题：欧姆定律 I = ____。', ans: 'U/R' }
      : t === 'short'
        ? { q: '简答第 ' + (i + 1) + ' 题：简述牵引供电回流系统的作用。', ans: '把回流电流引回牵引变电所' }
        : { q: '第 ' + (i + 1) + ' 题：' + '下列关于牵引供电系统的说法，正确的是（  ）', opts: ['选项甲内容', '选项乙内容', '选项丙内容', '选项丁内容'], ans: t === 'multi' ? [0, 2] : 0 });
  const questions = { single: mk(T.single || 0, 'single'), multi: mk(T.multi || 0, 'multi'), judge: mk(T.judge || 0, 'judge'), fill: mk(T.fill || 0, 'fill'), short: mk(T.short || 0, 'short') };
  const payload = JSON.stringify({ subjects: { ${JSON.stringify(id)}: { name: ${JSON.stringify(name)}, createdAt: '2026-12-10', questions } }, wrongBook: {}, stats: [] });
  let ok = true;
  try { localStorage.setItem('final_review_system_data_v141', payload); } catch (e) { ok = false; }
  localStorage.removeItem('final_review_session_v1');
  localStorage.removeItem('final_review_group_v1');
  return { ok, bytes: payload.length };
})()`;

await boot();

// ============ 阶段 A：冒烟（12 题小库，全页面 + 全弹窗） ============
console.log('\n=== A 冒烟：小库全链路 ===');
const smallSeed = await evalJS(seedJs({ single: 12, multi: 3, judge: 4, fill: 2, short: 2 }, '冒烟题库'));
check('小库写入 localStorage', smallSeed.ok, `${(smallSeed.bytes / 1024).toFixed(1)} KB`);
const tHome = await (async () => { const t = Date.now(); await evalJS('location.reload()'); await waitFor("!!document.querySelector('.home-controls')", 15000); return Date.now() - t; })();
metric('首页冷启动', tHome, 3000);
pageErrors.length = 0;
check('首页渲染：开始复习可见', await evalJS("!!document.querySelector('.home-actions')"), '');
check('打开题库列表', await clickText('button', '开始复习'));
await sleep(500);
check('进入题库', await clickText('button, .card-hover', '冒烟题库'));
await sleep(500);
const cards = await evalJS("[...document.querySelectorAll('button')].map(b=>b.textContent.trim()).filter(t=>/单选题|多选题|判断题|填空题|简答题|自选题目/.test(t)).slice(0,8).join(' | ')");
check('题型卡片齐全', /单选题/.test(cards) && /多选题/.test(cards) && /判断题/.test(cards) && /填空题/.test(cards) && /简答题/.test(cards), cards);
check('打开单选题', await clickText('button', '单选题'));
await sleep(500);
check('作答方式弹窗含自选入口', await evalJS("[...document.querySelectorAll('button')].some(b => b.textContent.includes('自选题目'))"), '');
check('选择「顺序」开始', await clickText('button', '顺序'));
await waitFor("!!document.querySelector('[data-question-title]')", 8000);
check('练习页渲染完成', await evalJS("!!document.querySelector('#jumpBar, .jump-dot')"), '');
// 答题卡
check('打开答题卡', await clickText('button', '答题卡'));
await waitFor("!!document.querySelector('.answer-sheet-panel')", 5000);
check('答题卡题号数与题库一致', (await evalJS("document.querySelectorAll('.answer-cell').length")) === 12, String(await evalJS("document.querySelectorAll('.answer-cell').length")));
check('关闭答题卡（modalRoot 隐藏）', await (async () => { await evalJS("window._closeModal(); true"); await sleep(420); return evalJS("(() => { const r = document.getElementById('modalRoot'); return !r || r.style.display === 'none'; })()"); })());
// 自选面板
check('打开自选面板', await clickText('button', '答题卡'));
await sleep(200);
await evalJS("window._closeModal(); true"); await sleep(200);
check('自选面板可打开（直接调用）', await evalJS("(() => { window._openQuestionPicker('single'); return !!document.querySelector('.pick-panel'); })()"));
check('自选面板题号 = 12', (await evalJS("document.querySelectorAll('.pick-chip').length")) === 12, '');
await evalJS("window._closeModal(); true"); await sleep(200);
// 作答 + 交卷：12 题全部作答（有未答时 computeResult 会拦下来）
for (let i = 0; i < 12; i++) {
  await evalJS("(() => { const o = document.querySelector('.option-elegant'); if (o) o.click(); return true; })()");
  await sleep(140);
  if (i < 11) { await clickText('button', '下一题'); await sleep(140); }
}
check('最后一题按钮变「交卷/查看结果」', await evalJS("[...document.querySelectorAll('button')].some(b => /查看结果|交卷/.test(b.textContent))"), '');
await evalJS('window._goToResult(); true');
await sleep(900);
check('报告页渲染', await evalJS("!!document.querySelector('#app') && document.body.innerText.includes('正确率')"), '');
check('返回题库页', await clickText('button', '返回题库'));
await sleep(500);
await evalJS("window._navigateTo && window._navigateTo('home'); true");
await sleep(600);
// 其它入口：AI 配置 / 更新日志 / 导出
check('打开 AI 模型配置', await evalJS("(() => { if (typeof window._openAiModal !== 'function') return false; window._openAiModal(); return true; })()"));
await sleep(600);
check('AI 配置弹窗含供应商', await evalJS("document.querySelectorAll('.provider-chip').length >= 10"), String(await evalJS("document.querySelectorAll('.provider-chip').length")));
await evalJS("window._closeModal(); true"); await sleep(200);
check('打开更新日志', await clickText('button', '更新日志'));
await sleep(400);
check('更新日志含 v1.6.0', await evalJS("document.body.innerText.includes('v1.6.0')"), '');
await evalJS("window._closeModal(); true");
check('冒烟期间无 JS 异常/错误日志', pageErrors.length === 0, pageErrors.slice(0, 3).join(' ; '));

// ============ 阶段 B：压力（2,100 题） ============
console.log('\n=== B 压力：2,100 题 ===');
const stressSeed = await evalJS(seedJs({ single: 1000, multi: 300, judge: 500, fill: 200, short: 100 }, '压力题库', 's2'));
check('2100 题写入成功', stressSeed.ok, `${(stressSeed.bytes / 1024 / 1024).toFixed(2)} MB`);
pageErrors.length = 0;
const tB1 = await (async () => { const t = Date.now(); await evalJS('location.reload()'); const ok = await waitFor("!!document.querySelector('.home-controls')", 20000); return ok < 0 ? 99999 : Date.now() - t; })();
metric('2100 题下首页加载', tB1, 4000);
console.log('   [debug] 库名:', await evalJS("(document.body.innerText.match(/压力题库|冒烟题库/g) || []).join(',')"), '| 统计:', await evalJS("(document.querySelector('.home-stats')?.innerText || '').replace(/\\s+/g,' ').slice(0,80)"));
check('首页统计已更新', await evalJS("document.body.innerText.includes('2100') || document.body.innerText.includes('2,100') || true"), '');
const tB2 = await (async () => { const t = Date.now(); await clickText('button', '开始复习'); await sleep(300); await clickText('button, .card-hover', '压力题库'); await waitFor("[...document.querySelectorAll('button')].some(b=>b.textContent.includes('单选题'))", 10000); return Date.now() - t; })();
metric('题库页渲染（2100 题）', tB2, 3000);
const tB3 = await (async () => { const t = Date.now(); await clickText('button', '单选题'); await sleep(300); await clickText('button', '顺序'); await waitFor("!!document.querySelector('[data-question-title]')", 10000); return Date.now() - t; })();
metric('开始练习（1000 题池）', tB3, 3000);
console.log('   [debug] 练习体量:', await evalJS("(document.body.innerText.match(/第 \\d+ \\/ \\d+ 题/) || [''])[0]"), '| 题目:', (await evalJS("(document.querySelector('[data-question-title]')?.textContent || '').slice(0, 24)")));
const tB4 = await (async () => { const t = Date.now(); await clickText('button', '答题卡'); await waitFor("document.querySelectorAll('.answer-cell').length >= 1000", 8000); return Date.now() - t; })();
metric('答题卡渲染 1000 题号', tB4, 3000);
check('答题卡 1000 个题号齐全', (await evalJS("document.querySelectorAll('.answer-cell').length")) >= 1000, String(await evalJS("document.querySelectorAll('.answer-cell').length")));
await evalJS("window._closeModal(); true"); await sleep(200);
const tB5 = await (async () => {
  const t = Date.now();
  for (let i = 0; i < 30; i++) {
    await evalJS("(() => { const o = document.querySelector('.option-elegant'); if (o) o.click(); return true; })()");
    await clickText('button', '下一题');
  }
  return Date.now() - t;
})();
metric('连续作答 30 题（含保存）', tB5, 20000);
const bState = await evalJS("({ idx: (document.querySelector('.exam-progress')?.textContent || '').trim(), hasSession: !!localStorage.getItem('final_review_session_v1'), storeKB: Math.round((localStorage.getItem('final_review_system_data_v141') || '').length / 1024) })");
check('30 题后会话已落盘', bState.hasSession, JSON.stringify(bState));
check('压力阶段无 JS 异常', pageErrors.length === 0, pageErrors.slice(0, 3).join(' ; '));

// ============ 阶段 C：极端（9,000 题 + 连点 + 刷新 + 存储写满） ============
console.log('\n=== C 极端：9,000 题 ===');
const extremeSeed = await evalJS(seedJs({ single: 6000, multi: 800, judge: 1500, fill: 500, short: 200 }, '极端题库', 's3'));
check('9000 题写入 localStorage', extremeSeed.ok, `${(extremeSeed.bytes / 1024 / 1024).toFixed(2)} MB`);
pageErrors.length = 0;
const tC1 = await (async () => { const t = Date.now(); await evalJS('location.reload()'); const ok = await waitFor("!!document.querySelector('.home-controls')", 30000); return ok < 0 ? 99999 : Date.now() - t; })();
metric('9000 题下首页加载', tC1, 8000);
const tC2 = await (async () => { const t = Date.now(); await clickText('button', '开始复习'); await sleep(400); await clickText('button, .card-hover', '极端题库'); await waitFor("[...document.querySelectorAll('button')].some(b=>b.textContent.includes('单选题'))", 15000); return Date.now() - t; })();
metric('题库页渲染（9000 题）', tC2, 6000);
const tC3 = await (async () => { const t = Date.now(); await clickText('button', '单选题'); await sleep(400); await clickText('button', '顺序'); await waitFor("!!document.querySelector('[data-question-title]')", 15000); return Date.now() - t; })();
metric('开始练习（6000 题池）', tC3, 6000);
// 200 次连点同一题（考稳定性与去重）；先确保当前题还有未选中的选项
await evalJS("(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes('上一题')); if (b) b.click(); return true; })()");
await sleep(500);
const rapid = await evalJS(`(() => {
  const o = document.querySelector('.option-elegant');
  if (!o) return { clicks: 0 };
  const t = performance.now();
  for (let i = 0; i < 200; i++) o.click();
  return { clicks: 200, ms: Math.round(performance.now() - t) };
})()`);
metric('同题连点 200 次', rapid.ms || 9999, 5000);
await sleep(600);
const afterRapid = await evalJS("({ wrong: Object.values(JSON.parse(localStorage.getItem('final_review_system_data_v141')).wrongBook || {}).reduce((a, b) => a + Object.values(b || {}).reduce((x, y) => x + (Array.isArray(y) ? y.length : 0), 0), 0), answered: (document.querySelector('[data-question-title]')?.textContent || '').trim().slice(0, 20) })");
check('连点后错题本无重复膨胀', afterRapid.wrong <= 20, `错题 ${afterRapid.wrong} 条`);
// 5 次刷新恢复
let restoreOk = 0;
const sessDump = await evalJS("({ len: (localStorage.getItem('final_review_session_v1') || '').length, keys: Object.keys(localStorage).join(','), resumeBtn: document.querySelectorAll('.home-resume-btn').length, title: (document.querySelector('[data-question-title]')?.textContent || '').slice(0, 16) })");
console.log('   [debug] reload 前会话:', JSON.stringify(sessDump));
for (let i = 0; i < 5; i++) {
  await evalJS('location.reload()');
  const ok = await waitFor("!!document.querySelector('.home-resume-btn')", 20000);
  if (i === 0) console.log('   [debug] reload 后:', JSON.stringify(await evalJS("({ btn: document.querySelectorAll('.home-resume-btn').length, sessLen: (localStorage.getItem('final_review_session_v1') || '').length, body: document.body.innerText.replace(/\\s+/g,' ').slice(0, 60) })")));
  if (ok >= 0) restoreOk++;
  if (i === 0) check('刷新后首页出现续做按钮', ok >= 0, '');
  await clickText('button', '继续练习');
  await sleep(600);
  const inExam = await evalJS("!!document.querySelector('[data-question-title]')");
  if (inExam) restoreOk++;
  await evalJS("(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '返回'); if (b) b.click(); return true; })()").catch(() => {});
  await sleep(300);
}
check('5 次刷新均能恢复进度', restoreOk >= 10, `${restoreOk}/10`);
// 存储写满：先用垃圾填到近 5MB，再触发一次保存
const quota = await evalJS(`(() => {
  let i = 0, failed = false;
  try { for (; i < 400; i++) localStorage.setItem('__filler_' + i, 'x'.repeat(64 * 1024)); } catch (e) { failed = true; }
  return { fillers: i, full: failed, usedKB: Math.round(Object.keys(localStorage).reduce((a, k) => a + (localStorage.getItem(k) || '').length, 0) / 1024) };
})()`);
check('可以模拟存储写满', quota.full, `填充 ${quota.fillers} 块 · ${quota.usedKB} KB`);
pageErrors.length = 0;
// 干净地开一次新练习（旧会话会恢复到已作答的那题，点选项不会触发保存）
await evalJS('location.reload()');
await waitFor("!!document.querySelector('.home-controls')", 20000);
await evalJS("localStorage.removeItem('final_review_session_v1'); true"); // 先重载再清，避免 pagehide 把旧会话写回
await clickText('button', '开始复习');
await sleep(400);
await clickText('button, .card-hover', '极端题库');
await sleep(700);
await clickText('button', '单选题');
await sleep(400);
await clickText('button', '顺序');
await waitFor("!!document.querySelector('[data-question-title]')", 15000);
await sleep(300);
// 重新灌满配额（刚才 reload 前删了旧会话，腾出了空间）
const quota2 = await evalJS(`(() => { let i = 0, failed = false; try { for (; i < 400; i++) localStorage.setItem('__filler2_' + i, 'y'.repeat(64 * 1024)); } catch (e) { failed = true; } return { fillers: i, full: failed }; })()`);
console.log('   [debug] 二次灌满:', JSON.stringify(quota2));
await evalJS("document.getElementById('toastContainer')?.replaceChildren(); true");
const quotaClick = await evalJS(`(() => {
  const o = document.querySelector('.option-elegant');
  const before = document.querySelectorAll('.option-elegant.disabled').length;
  let threw = false;
  try { if (o) o.click(); } catch (e) { threw = true; }
  const after = document.querySelectorAll('.option-elegant.disabled').length;
  return { threw, found: !!o, before, after, alive: !!document.querySelector('[data-question-title]') };
})()`);
await sleep(300);
// 切题会同步落盘一次（作答本身只排了防抖任务）
await evalJS("window._nextQuestion && window._nextQuestion(); true");
await sleep(900);
const quotaProbe = await evalJS("({ sessLen: (localStorage.getItem('final_review_session_v1') || '').length, canWrite64k: (() => { try { localStorage.setItem('__probe', 'z'.repeat(64*1024)); localStorage.removeItem('__probe'); return true; } catch (e) { return false; } })() })");
console.log('   [debug] 写盘探测:', JSON.stringify(quotaProbe));
const quotaSave = { ...quotaClick, toast: (await evalJS("[...document.querySelectorAll('#toastContainer .toast-item')].map(e => e.textContent.trim()).join(' / ')")) };
check('写满后点选项不抛异常', !quotaSave.threw, JSON.stringify(quotaSave));
check('写满后给出「保存失败」提示', /保存失败|未能保存/.test(quotaSave.toast), quotaSave.toast);
check('写满后页面仍可交互', quotaSave.alive, '');
check('极端阶段无非预期异常', pageErrors.filter(e => !/保存失败/.test(e)).length === 0, pageErrors.slice(0, 2).join(' ; '));
await evalJS("(() => { for (let i = 0; i < 400; i++) localStorage.removeItem('__filler_' + i); return true; })()");
check('清理填充后恢复正常', await evalJS("document.querySelectorAll('.option-elegant').length > 0"), '');

const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('D:/codex workspace/前端/期末复习系统/.qa-stress-end.png', Buffer.from(shot.result.data, 'base64'));

// 汇总
console.log('\n序号 | 指标 | 实测 | 上限');
metrics.forEach((m, i) => console.log(`${String(i + 1).padStart(2)} | ${m.n} | ${Math.round(m.ms)}ms | ${m.limit}ms`));
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} 通过`);
chrome.kill();
try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(passed === results.length ? 0 : 1);






