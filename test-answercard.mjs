// 答题卡 + 断点续做 端到端自测（headless Chrome + CDP，无第三方依赖）
// 用法：node test-answercard.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PAGE = 'file:///D:/codex%20workspace/%E5%89%8D%E7%AB%AF/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0%E7%B3%BB%E7%BB%9F/%E6%9C%9F%E6%9C%AB%E5%A4%8D%E4%B9%A0-%E5%8D%95%E6%96%87%E4%BB%B6%E7%89%88.html';
const PORT = 9333;
const profile = mkdtempSync(join(tmpdir(), 'dsh-qa-'));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--allow-file-access-from-files', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=430,900', PAGE,
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`); };

async function wsUrl() {
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(250);
  }
  throw new Error('无法连接 headless Chrome');
}

function connect(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  });
  const ready = new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
  const send = async (method, params = {}) => {
    await ready;
    const mid = ++id;
    ws.send(JSON.stringify({ id: mid, method, params }));
    return new Promise(res => pending.set(mid, res));
  };
  return { ws, ready, send };
}

const { send } = connect(await wsUrl());
await sleep(600);

async function evalJS(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error('JS 异常：' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
  return r.result?.result?.value;
}
async function waitFor(expression, label, timeout = 6000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await evalJS(expression)) return true; } catch {}
    await sleep(120);
  }
  throw new Error('等待超时：' + label);
}

const QUESTIONS = ['1+1=?', '2+3=?', '3+3=?', '4+4=?', '5+5=?'];
const makeQ = i => ({ q: QUESTIONS[i], opts: ['1', '2', '3', String(2 * (i + 1))], ans: i === 0 ? 1 : 3, _type: 'single' });

const seed = `
(() => {
  const qs = ${JSON.stringify(QUESTIONS.map((_, i) => makeQ(i)))};
  const data = { subjects: { t1: { name: '答题卡自测题库', createdAt: '2026-12-10', questions: {
    single: ${JSON.stringify(QUESTIONS.map((_, i) => ({ q: QUESTIONS[i], opts: ['1', '2', '3', String(2 * (i + 1))], ans: i === 0 ? 1 : 3 })))},
    multi: [{ q: '以下哪些是偶数？', opts: ['1','2','3','4'], ans: [1,3] }],
    judge: [{ q: '地球是圆的', ans: true }],
    fill: [{ q: '中国的首都是（ ）', ans: '北京' }],
    short: [{ q: '简述牛顿第一定律', a: '惯性定律' }]
  } } }, wrongBook: {}, stats: [] };
  localStorage.setItem('final_review_system_data_v141', JSON.stringify(data));
  const session = { v: 1, savedAt: Date.now(), subjectId: 't1', category: 'single', mode: 'order', startMode: 'order',
    lastAnswerMode: 'order', questions: qs, originalOrder: qs, index: 2,
    answeredSet: { 'exam-0': 'correct', 'exam-1': 'wrong' },
    userAnswers: { 'exam-0': 1, 'exam-1': 0 }, examStartTime: Date.now() - 60000 };
  localStorage.setItem('final_review_session_v1', JSON.stringify(session));
  return true;
})()`;

await send('Page.enable');
await evalJS(seed);
await evalJS('location.reload()');
await sleep(1200);
await waitFor("document.readyState === 'complete' && !!document.querySelector('.home-resume-btn')", '首页出现「继续练习」按钮');

// 1. 首页续做入口
const resumeLabel = await evalJS("document.querySelector('.home-resume-btn')?.textContent.replace(/\\s+/g,' ').trim()");
check('首页显示继续练习入口', /继续练习/.test(resumeLabel || '') && /2\/5/.test(resumeLabel || ''), resumeLabel);

// 2. 点进练习，检查恢复到第 3 题、统计已是 1 对 1 错
await evalJS("document.querySelector('.home-resume-btn').click()");
await waitFor("!!document.getElementById('answerCardBtn')", '进入练习页');
const examState = await evalJS(`(() => ({
  indicator: (document.getElementById('qIndicator')?.textContent || '').trim(),
  answered: (document.getElementById('answeredCount')?.textContent || '').trim(),
  correct: (document.getElementById('correctCount')?.textContent || '').trim(),
  wrong: (document.getElementById('wrongCount')?.textContent || '').trim(),
  title: (document.querySelector('#questionInner [data-question-title]')?.textContent || '').trim()
}))()`);
check('恢复到上次停下的题号', examState.indicator.includes('第 3 / 5 题'), examState.indicator);
check('已答对/错状态随会话恢复', examState.answered === '2/5' && examState.correct === '1' && examState.wrong === '1', JSON.stringify(examState));

// 3. 打开答题卡：按题型分组、状态色、当前题高亮
await evalJS("document.getElementById('answerCardBtn').click()");
await waitFor("!!document.querySelector('.answer-sheet-panel')", '答题卡弹窗');
const sheet = await evalJS(`(() => {
  const cells = [...document.querySelectorAll('.answer-cell')];
  return {
    total: cells.length,
    nums: cells.map(c => c.textContent.trim()).join(','),
    correct: document.querySelectorAll('.answer-cell.is-correct').length,
    wrong: document.querySelectorAll('.answer-cell.is-wrong').length,
    current: document.querySelectorAll('.answer-cell.is-current').length,
    groups: [...document.querySelectorAll('.answer-sheet-group-title')].map(t => t.textContent.replace(/\\s+/g,' ').trim()),
    summary: (document.querySelector('.answer-sheet-summary')?.textContent || '').replace(/\\s+/g,' ').trim(),
    actions: [...document.querySelectorAll('.answer-sheet-action')].map(b => b.textContent.trim()),
  };
})()`);
check('答题卡渲染 5 个题号', sheet.total === 5 && sheet.nums === '1,2,3,4,5', sheet.nums);
check('答对/答错/当前题状态正确', sheet.correct === 1 && sheet.wrong === 1 && sheet.current === 1, JSON.stringify(sheet));
check('按题型分组显示', sheet.groups.length === 1 && /单选题/.test(sheet.groups[0]), sheet.groups.join(' | '));
check('两个操作按钮 + 统计摘要', sheet.actions.length === 2 && /清空本次记录/.test(sheet.actions[0]) && /查看练习成绩/.test(sheet.actions[1]) && /2\/5/.test(sheet.summary), JSON.stringify(sheet.actions) + ' / ' + sheet.summary);

// 4. 点题号跳题
await evalJS("document.querySelectorAll('.answer-cell')[4].click()");
await sleep(250);
const afterJump = await evalJS("(document.getElementById('qIndicator')?.textContent || '').trim()");
check('点题号跳到第 5 题', afterJump.includes('第 5 / 5 题'), afterJump);

// 5. 作答一题 → 会话进度落盘（防抖 320ms）
await evalJS("document.querySelectorAll('#questionInner button')[0]?.click()");
await sleep(700);
const savedProgress = await evalJS("JSON.parse(localStorage.getItem('final_review_session_v1') || 'null')?.answeredSet");
check('作答后自动保存进度', savedProgress && Object.keys(savedProgress).length === 3 && savedProgress['exam-4'] !== undefined, JSON.stringify(savedProgress));

// 6. 清空本次记录
await evalJS("window.confirm = () => true; document.getElementById('answerCardBtn').click()");
await waitFor("!!document.querySelector('.answer-sheet-panel')", '再次打开答题卡');
await evalJS("document.querySelectorAll('.answer-sheet-action')[0].click()");
await sleep(400);
const cleared = await evalJS(`(() => ({
  answered: (document.getElementById('answeredCount')?.textContent || '').trim(),
  session: localStorage.getItem('final_review_session_v1'),
  modal: document.getElementById('modalRoot')?.style.display,
}))()`);
const clearedSession = cleared.session ? JSON.parse(cleared.session) : null;
check('清空后题号回到未作答', cleared.answered === '0/5' && cleared.modal === 'none', JSON.stringify(cleared.answered) + ' modal=' + cleared.modal);
check('清空后会话同步为 0 进度', clearedSession && Object.keys(clearedSession.answeredSet || {}).length === 0, JSON.stringify(clearedSession?.answeredSet));

// 7. 全新开始（forceNew）不被旧会话劫持：回首页再点开始复习
await evalJS("window._navigateTo('home')");
await waitFor("!!document.querySelector('.home-resume-btn'), true", '回首页');
const homeAfterClear = await evalJS("(() => { const b = document.querySelector('.home-resume-btn'); return b ? b.textContent.replace(/\\s+/g,' ').trim() : 'none'; })()");
check('0 进度不再显示继续练习', homeAfterClear === 'none', homeAfterClear);

// 8. 刷新页面后仍能续做（真实退出场景）
await evalJS(seed);
await evalJS('location.reload()');
await sleep(1200);
await waitFor("!!document.querySelector('.home-resume-btn')", '刷新后仍显示继续练习');
const labelAfterReload = await evalJS("document.querySelector('.home-resume-btn').textContent.replace(/\\s+/g,' ').trim()");
check('刷新（模拟退出）后进度仍在', /2\/5/.test(labelAfterReload), labelAfterReload);

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} 通过`);
chrome.kill();
try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(failed.length ? 1 : 0);

