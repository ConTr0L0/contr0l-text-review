    (() => {
      const APP_VERSION = '1.3.5';
      const STORAGE_KEY = 'final_review_system_data_v141';
      const SESSION_KEY = 'final_review_session_v1';
      // 顺序分组练习的游标：记住每个题库每类「下一组从第几题开始」
      const GROUP_KEY = 'final_review_group_v1';
      const DARK_KEY = 'final_review_dark_mode';
      const MOTION_KEY = 'final_review_motion';
      const API_KEY_STORAGE = 'deepseek_api_key';
      const AI_CONFIG_KEY = 'final_review_ai_config_v3';
      const TUTORIAL_URL = 'https://www.bilibili.com/video/BV1FvE86iEQU/?spm_id_from=333.337.search-card.all.click&amp;vd_source=d59558cf86748b6c5849116bccffb75';
      const LIBRARIES = {
        mammoth: { global:'mammoth', src:'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js' },
        xlsx: { global:'XLSX', src:'https://cdn.sheetjs.com/xlsx-0.20.0/package/dist/xlsx.full.min.js' },
        pdf: { global:'pdfjsLib', src:'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js' },
        tesseract: { global:'Tesseract', src:'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js' },
      };
      const libraryLoads = {};
      let recognitionController = null;
      let recognitionWorker = null;
      const TYPE_NAMES = { single:'单选题', multi:'多选题', judge:'判断题', fill:'填空题', short:'简答题', comprehensive:'综合测试', wrong:'错题复习' };

      // 常见 OpenAI 兼容供应商预设（品牌色与 Logo 均采用官方图形；模型列表为建议值，可用「获取模型」拉取实时列表）
      const PROVIDER_PRESETS = [
        { id:'deepseek', name:'DeepSeek', baseUrl:'https://api.deepseek.com', models:['deepseek-chat','deepseek-reasoner'], displayName:'DeepSeek', color:'#4D6BFE', registerUrl:'https://platform.deepseek.com' },
        { id:'dashscope', name:'阿里云百炼 · 通义', baseUrl:'https://dashscope.aliyuncs.com/compatible-mode/v1', models:['qwen-plus','qwen-max','qwen-turbo'], displayName:'通义千问', color:'#6336E7', registerUrl:'https://bailian.console.aliyun.com' },
        { id:'zhipu', name:'智谱AI · GLM', baseUrl:'https://open.bigmodel.cn/api/paas/v4', models:['glm-4-flash','glm-4-plus','glm-4-air'], displayName:'智谱GLM', color:'#504AF4', registerUrl:'https://open.bigmodel.cn' },
        { id:'moonshot', name:'月之暗面 · Kimi', baseUrl:'https://api.moonshot.cn/v1', models:['kimi-k2-0905-preview','moonshot-v1-8k','moonshot-v1-32k'], displayName:'Kimi', color:'#1783FF', registerUrl:'https://platform.moonshot.cn' },
        { id:'doubao', name:'字节跳动 · 豆包', baseUrl:'https://ark.cn-beijing.volces.com/api/v3', models:['doubao-seed-1-6-250615','doubao-1-5-pro-32k-250115','doubao-lite-4k-240515'], displayName:'豆包', color:'#1E37FC', registerUrl:'https://console.volcengine.com/ark' },
        { id:'tencent', name:'腾讯混元', baseUrl:'https://api.hunyuan.cloud.tencent.com/v1', models:['hunyuan-turbos-latest','hunyuan-lite-latest'], displayName:'腾讯混元', color:'#0055E9', registerUrl:'https://console.cloud.tencent.com/hunyuan' },
        { id:'siliconflow', name:'硅基流动', baseUrl:'https://api.siliconflow.cn/v1', models:['deepseek-ai/DeepSeek-V3','deepseek-ai/DeepSeek-R1','Qwen/Qwen3-32B'], displayName:'SiliconFlow', color:'#6E29F6', registerUrl:'https://cloud.siliconflow.cn' },
        { id:'baidu', name:'百度千帆 · 文心', baseUrl:'https://qianfan.baidubce.com/v2', models:['ernie-4.0-8k','ernie-3.5-8k'], displayName:'文心一言', color:'#2932E1', registerUrl:'https://console.bce.baidu.com/qianfan/overview' },
        { id:'openai', name:'OpenAI', baseUrl:'https://api.openai.com/v1', models:['gpt-4o','gpt-4o-mini'], displayName:'GPT', color:'#10A37F', registerUrl:'https://platform.openai.com' },
        { id:'gemini', name:'Google Gemini', baseUrl:'https://generativelanguage.googleapis.com/v1beta/openai', models:['gemini-2.5-flash','gemini-2.5-pro','gemini-2.0-flash'], displayName:'Gemini', color:'#4285F4', registerUrl:'https://aistudio.google.com/apikey' },
        { id:'anthropic', name:'Anthropic Claude', baseUrl:'https://api.anthropic.com/v1', models:['claude-sonnet-4-5','claude-haiku-4-5','claude-opus-4-1'], displayName:'Claude', color:'#D97757', registerUrl:'https://console.anthropic.com', protocol:'anthropic' },
        { id:'minimax', name:'MiniMax', baseUrl:'https://api.minimaxi.com/v1', models:['MiniMax-M2','abab6.5s-chat'], displayName:'MiniMax', color:'#FF5A36', registerUrl:'https://platform.minimaxi.com' },
        { id:'mimo', name:'小米 MiMo', baseUrl:'https://api.xiaomimimo.com/v1', models:['mimo-v2.6-flash','mimo-v2.6-pro','mimo-v2.5'], displayName:'MiMo', color:'#FF6900', registerUrl:'https://mimo.mi.com' },
        { id:'openrouter', name:'OpenRouter', baseUrl:'https://openrouter.ai/api/v1', models:['openai/gpt-4o','anthropic/claude-sonnet-4','google/gemini-2.5-flash'], displayName:'OpenRouter', color:'#8359E3', registerUrl:'https://openrouter.ai' },
        { id:'custom', name:'自定义供应商', baseUrl:'', models:[], displayName:'', color:'#86868B', registerUrl:'' },
      ];

      const CHANGELOG = [
        { date:'2026.12.14', version:'v1.3.5', content:'练习与界面细节优化：顺序练习可按需选择起始范围，题号栏显示更居中，移动端结果页布局更整齐；其他细节优化。' },
        { date:'2026.12.10', version:'v1.3.4', content:'练习页新增「答题卡」：按题型分组的题号总览，答对绿、答错红、待自评橙、当前题描边，点题号直接跳题，可一键清空本次记录或交卷看成绩；新增断点续做，进度自动存本地，首页「继续练习」与题库页「继续上次练习」都能接着做，交卷或清空即清除；顺序模式选 5/10/20 题改为按题库分组顺下去，做完一组追问「下一组 / 重做这一组」，并新增「自选题目」自己勾题练习（搜索、全选、清空）；AI 供应商扩到 15 家，新增 Anthropic Claude 协议与 Gemini、MiniMax、小米 MiMo，图标统一为官方矢量；移动端 320–430px 全宽度、横屏与底部安全区适配，断网时启用内置兜底样式；数据可靠性加固：陈旧会话不再误恢复，存储写满时明确提示。' },
        { date:'2026.12.01', version:'v1.3.3', content:'识题与题库管理全面整理：文档与 PDF 的文本层按坐标重建，自动修复排版换行、选项粘连与页码干扰，末尾参考答案自动回填题目；练习覆盖单选、多选、判断、填空、简答与综合题，含错题重练、综合测试与正确率统计；题库支持重命名、同名合并去重、待补答案筛选与就地补改答案；练习与综合测试可选本次题量；识别支持多家 AI 供应商与自定义兼容地址，并有本地规则识别兜底；界面提供深色模式、三档动效与移动端安全区适配。' },
        { date:'2026.09.23', version:'v1.3.2', content:'首页首屏重构：新增长程莫比乌斯环带 3D 滚动揭示，联动旋转、放大、蓝色转白、白块扩展与灰化；标题保留单一可见展示，副标题更新为“Simply Lovely”；柔化首页控件反馈，并调整题库与学习轨迹区域位置。' },
        { date:'2026.09.18', version:'v1.3.1', content:'移动端专项适配：补齐刘海屏/底部 Home 条安全区（viewport-fit=cover + safe-area-inset），底部题号提示不再被遮挡；练习页顶栏窄屏改为横向滑动不再换行、跳题条独占一行且圆点加大到 32px；触屏去掉双击缩放与点击延迟，键盘快捷键提示仅在非触屏显示，输入框字号提到 16px（iOS 聚焦不再自动放大页面）；长公式/长单词自动换行不再撑破卡片；窄屏关闭大面积固定背景、粘顶栏玻璃模糊降档、切题位移幅度减半，滚动与切题更跟手。' },
        { date:'2026.09.12', version:'v1.3', content:'视觉与动效全面升级：建立完整设计令牌与三层玻璃表面系统；深色模式改为圆形揭示转场；页面转场只作用于内容区并带前进/后退方向感；新增三档动效开关（完整/精简/关闭）与系统减弱动效适配；练习页新增切题方向动画、滑动模式指示器、可横向滚动的跳题条与键盘跳题；结果页改为弹性计数、发光圆环与中心爆发粒子；更新日志移出首页；修复：动效关闭后按钮失去按压反馈、弹窗未做焦点陷阱、返回上一层丢失滚动位置。' },
        { date:'2026.08.23', version:'v1.2.2.2', content:'（热更）该应用正式上线！' },
        { date:'2026.08.23', version:'v1.2.2.1', content:'供应商品牌 Logo 全部更新为官方图形；弹窗新增关闭动画；新增正确率趋势统计（首页展示练习次数、平均正确率、最佳成绩）；主页「开始复习」「去综合测试」新增题库选择；看题模式新增题目目录跳转；更新日志措辞修订。' },
        { date:'2026.08.22', version:'v1.2.2', content:'移动端上传修复：手机浏览器点击即可唤起文件选择器；供应商启用品牌 Logo；新增错题本：答错自动收录、随时复习、答对自动移出、支持一键清空；新增字节跳动·豆包供应商；动画系统兼容 Edge/Windows 并新增动效开关；更新新手接入教程链接。' },
        { date:'2026.08.22', version:'v1.2.1', content:'删除错误数据（历史题库与旧日志清理，全新数据起点）。新增综合测试：全题型混合乱序作答；练习新增顺序/乱序/看题三种作答模式；AI模型配置改为轻量弹窗，支持一键获取供应商当前可用模型与实时思考过程展示；新增API注册入口与新手接入教学跳转；动画系统全面重做；新增作答报告与错题重练；修复页面动画仅首次生效问题。' },
        { date:'2026.08.21', version:'v1.2.0', content:'移除写死代理与模型：改为多供应商自选（DeepSeek/通义/智谱/Kimi/混元/SiliconFlow/千帆/OpenAI等）+ 自定义OpenAI兼容供应商；AI与本地识别全面增强（单选多选区分、填空答案剔除、结果校验与分段识别）；新增JSON备份/导入与题目去重；修复答题统计与上传状态问题。' },
        { date:'2026.07.28', version:'v1.1.5', content:'深度融合专属题型判断提示词，极大提升单选/多选/填空等题型区分准确率；AI思考过程实时透明显示，不再枯燥等待；合并历史日志。' },
        { date:'2026.07.28', version:'v1.1.4', content:'大幅优化AI题型识别准确率：加入强制思考链与详细分类规则，同时将AI思考过程透明显示；修复识别成功后误弹红色警告；模型切换为deepseek-v4-pro；解决CORS问题并改用本地代理；增加JSON容错与自动修正。' },
        { date:'2026.07.27', version:'v1.1.3', content:'优化文件识别机制，修复多选题及部分题型识别错误；新增上传题目详细预览与手动编辑功能；新增题库题目浏览与搜索功能；上传界面添温馨提示' },
        { date:'2026.07.20', version:'v1.1.2', content:'修复深浅色模式切换无反应问题；增强拖拽文件上传稳定性；保留全部历史更新日志' },
        { date:'2026.07.10', version:'v1.1.1', content:'优化文件上传题目识别，修复多选题识别错误；新增纯文本粘贴上传入口；修复填空题答案剔除问题；移除错题集功能；更新UI图标；新增深色浅色模式' },
        { date:'2026.07.03', version:'v1.1.0', content:'重做了网站的动画系统与贴图系统，使网站焕然一新！' },
        { date:'2026.06.20', version:'v1.0.2', content:'对网站做出了设备兼容优化，兼容Windows、macOS、安卓、iOS、鸿蒙等系统' },
        { date:'2026.06.13', version:'v1.0.1', content:'新增动画系统与错题记录系统；修复已知问题，提升稳定性' },
        { date:'2026.06.11', version:'v1.0.0', content:'期末复习系统出世，专门为期末复习打造的系统' },
      ];

      let appState = {
        currentView: 'home', currentSubjectId: null, currentCategory: 'single',
        currentIndex: 0, currentMode: 'order', currentQuestions: [], _originalOrder: [],
        userAnswers: {}, answeredSet: {}, multiTempSelections: [],
        subjects: {}, wrongBook: {}, stats: [], darkMode: false, motion: true,
        examStartTime: null, lastResult: null,
        _sessionStartMode: 'order', _lastAnswerMode: 'order', _group: null, _custom: null,
        motionLevel: 'full', navStack: ['home'], scrollMemo: {}, _navDirection: 'forward', _suppressStack: false, _suppressViewTransition: false,
        _subjectPickerAction: 'open', _subjectPickerIndex: 0, _homeSubjectIndex: 0,
        apiKey: localStorage.getItem(API_KEY_STORAGE) || '',
        aiConfig: null,
      };

      // ================= 基础工具 =================
      function escapeHtml(str) {
        return String(str ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[ch]);
      }
      function shuffleArr(a) {
        const arr = a.slice();
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
      }
      function fmtTime(s) {
        s = Math.max(1, Math.round(Number(s) || 0));
        const m = Math.floor(s / 60), ss = s % 60;
        return m ? m + '分' + ss + '秒' : ss + '秒';
      }
      function ensureLibrary(name) {
        const lib = LIBRARIES[name];
        if (!lib) return Promise.reject(new Error('未知组件：' + name));
        if (window[lib.global]) return Promise.resolve(window[lib.global]);
        if (libraryLoads[name]) return libraryLoads[name];
        libraryLoads[name] = new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = lib.src;
          script.async = true;
          script.onload = () => window[lib.global] ? resolve(window[lib.global]) : reject(new Error(name + ' 组件加载失败'));
          script.onerror = () => reject(new Error(name + ' 组件加载失败，请检查网络'));
          document.head.appendChild(script);
        }).catch(error => { delete libraryLoads[name]; throw error; });
        return libraryLoads[name];
      }
      async function fetchWithTimeout(url, options = {}, timeoutMs = 90000, consume = response => response) {
        const controller = new AbortController();
        const upstream = options.signal;
        const cancel = () => controller.abort();
        if (upstream?.aborted) cancel();
        else upstream?.addEventListener('abort', cancel, { once: true });
        const timer = setTimeout(cancel, timeoutMs);
        try {
          const response = await fetch(url, Object.assign({}, options, { signal: controller.signal }));
          return await consume(response);
        } catch (error) {
          if (upstream?.aborted) throw new Error('识别已取消');
          if (controller.signal.aborted || error?.name === 'AbortError') throw new Error('请求超时，请稍后重试');
          throw error;
        } finally {
          clearTimeout(timer);
          upstream?.removeEventListener('abort', cancel);
        }
      }
      function throwIfRecognitionCancelled() {
        if (recognitionController?.signal.aborted) throw new Error('识别已取消');
      }
      function createSubjectId() {
        return 'sub_' + (globalThis.crypto?.randomUUID?.() || Date.now() + '_' + Math.random().toString(36).slice(2));
      }
      function isSafeSubjectId(id) {
        const value = String(id || '');
        return /^[A-Za-z0-9_-]{1,100}$/.test(value) && !['__proto__','prototype','constructor'].includes(value);
      }
      function sanitizeSubject(raw) {
        if (!raw || typeof raw !== 'object') return null;
        const name = String(raw.name || '').trim().slice(0, 200) || '未命名题库';
        const createdAt = String(raw.createdAt || '').trim().slice(0, 40);
        return { name, createdAt, questions: normalizeParsedQuestions(raw.questions || {}) };
      }
      function sanitizeStats(raw, idMap = {}) {
        if (!Array.isArray(raw)) return [];
        return raw.filter(x => x && typeof x === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || '')) && Number.isFinite(Number(x.acc)))
          .slice(-200).map(x => ({
            t: Number.isFinite(Number(x.t)) ? Number(x.t) : 0,
            date: String(x.date), acc: Math.max(0, Math.min(100, Number(x.acc))),
            total: Math.max(0, Number(x.total) || 0), correct: Math.max(0, Number(x.correct) || 0),
            wrong: Math.max(0, Number(x.wrong) || 0),
            subjectId: idMap[x.subjectId] || (isSafeSubjectId(x.subjectId) ? x.subjectId : ''),
            subjectName: String(x.subjectName || '').slice(0, 200),
            category: TYPE_NAMES[x.category] ? x.category : 'single',
          }));
      }
      function showToast(msg, type = 'info') {
        const container = document.getElementById('toastContainer');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = 'toast-item';
        const color = type === 'error' ? 'var(--red)' : type === 'success' ? 'var(--green)' : 'var(--accent)';
        toast.style.setProperty('--tcolor', color);
        if (type === 'error') toast.setAttribute('role', 'alert');
        toast.textContent = msg;
        container.appendChild(toast);
        setTimeout(() => {
          toast.classList.add('out');
          setTimeout(() => toast.remove(), 300);
        }, 2600);
      }

      // 极简线性图标
      function iconSvg(name, size = 18) {
        const p = {
          arrowRight: '<path d="M4 12h15M13 6l6 6-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
          shuffle: '<path d="M18 4l3 3-3 3M21 7H8a5 5 0 0 0-5 5M6 20l-3-3 3-3M3 17h13a5 5 0 0 0 5-5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
          eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" stroke="currentColor" stroke-width="1.7" fill="none"/><circle cx="12" cy="12" r="2.8" stroke="currentColor" stroke-width="1.7" fill="none"/>',
          eyeOff: '<path d="M3 3l18 18M10.6 10.6a3 3 0 0 0 4.3 4.2M9.9 5.3A10.4 10.4 0 0 1 12 5.5c6.5 0 10 6.5 10 6.5a17.5 17.5 0 0 1-3 3.7M6.6 6.6A16.6 16.6 0 0 0 2 12s3.5 6.5 10 6.5c1.2 0 2.3-.2 3.3-.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
          target: '<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="12" cy="12" r="4.5" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
          bookmark: '<path d="M6 3.5h12V21l-6-4.2L6 21V3.5z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="none"/>',
          upload: '<path d="M12 15V4M7 9l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
          book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21V5.5zM4 18.5A2.5 2.5 0 0 1 6.5 16H20" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
          moon: '<path d="M20 14.2A8.2 8.2 0 1 1 9.8 4a6.7 6.7 0 0 0 10.2 10.2z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="none"/>',
          sun: '<circle cx="12" cy="12" r="4.2" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M12 2.6v2.3M12 19.1v2.3M2.6 12h2.3M19.1 12h2.3M5.1 5.1l1.6 1.6M17.3 17.3l1.6 1.6M18.9 5.1l-1.6 1.6M6.7 17.3l-1.6 1.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
          motion: '<path d="M3.5 12h3l2.5-7 4 14 2.5-7h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
          refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4.5h-4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
          doc: '<path d="M6 2.5h7l5 5V21H6V2.5zM13 2.5V8h5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
          check: '<path d="M4.5 12.5l5 5 10-10" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
        };
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${p[name] || ''}</svg>`;
      }

      // ================= 供应商品牌 Logo（官方图形路径） =================
      function providerLogoHtml(p, size = 18) {
        const s = size;
        const svgOpen = (extra) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" aria-hidden="true"${extra || ''}>`;
        switch (p.id) {
          case 'deepseek': // 官方鲸鱼
            return svgOpen() + `<path fill="#4D6BFE" fill-rule="evenodd" d="M23.748 4.482c-.254-.124-.364.113-.512.234-.051.039-.094.09-.137.136-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.156-.708-.311-.955-.65-.172-.241-.219-.51-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.093.172.187.129.323-.082.28-.18.552-.266.833-.055.179-.137.217-.329.14a5.526 5.526 0 01-1.736-1.18c-.857-.828-1.631-1.742-2.597-2.458a11.365 11.365 0 00-.689-.471c-.985-.957.13-1.743.388-1.836.27-.098.093-.432-.779-.428-.872.004-1.67.295-2.687.684a3.055 3.055 0 01-.465.137 9.597 9.597 0 00-2.883-.102c-1.885.21-3.39 1.102-4.497 2.623C.082 8.606-.231 10.684.152 12.85c.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.133-.284 4.994-1.86.47.234.962.327 1.78.397.63.059 1.236-.03 1.705-.128.735-.156.684-.837.419-.961-2.155-1.004-1.682-.595-2.113-.926 1.096-1.296 2.746-2.642 3.392-7.003.05-.347.007-.565 0-.845-.004-.17.035-.237.23-.256a4.173 4.173 0 001.545-.475c1.396-.763 1.96-2.015 2.093-3.517.02-.23-.004-.467-.247-.588zM11.581 18c-2.089-1.642-3.102-2.183-3.52-2.16-.392.024-.321.471-.235.763.09.288.207.486.371.739.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.167-1.361-.802-2.5-1.86-3.301-3.307-.774-1.393-1.224-2.887-1.298-4.482-.02-.386.093-.522.477-.592a4.696 4.696 0 011.529-.039c2.132.312 3.946 1.265 5.468 2.774.868.86 1.525 1.887 2.202 2.891.72 1.066 1.494 2.082 2.48 2.914.348.292.625.514.891.677-.802.09-2.14.11-3.054-.614zm1-6.44a.306.306 0 01.415-.287.302.302 0 01.2.288.306.306 0 01-.31.307.303.303 0 01-.304-.308zm3.11 1.596c-.2.081-.399.151-.59.16a1.245 1.245 0 01-.798-.254c-.274-.23-.47-.358-.552-.758a1.73 1.73 0 01.016-.588c.07-.327-.008-.537-.239-.727-.187-.156-.426-.199-.688-.199a.559.559 0 01-.254-.078c-.11-.054-.2-.19-.114-.358.028-.054.16-.186.192-.21.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.391.451.462.576.685.914.176.265.336.537.445.848.067.195-.019.354-.25.452z"/></svg>`;
          case 'doubao': // 字节跳动官方标记
            return svgOpen() + `<path fill="#1E37FC" fill-rule="evenodd" d="M19.8772 1.4685L24 2.5326v18.9426l-4.1228 1.0563V1.4685zm-13.3481 9.428l4.115 1.0641v8.9786l-4.115 1.0642v-11.107zM0 2.572l4.115 1.0642v16.7354L0 21.428V2.572zm17.4553 5.6205v11.107l-4.1228-1.0642V9.2568l4.1228-1.0642z"/></svg>`;
          case 'baidu': // 百度官方熊掌标记
            return svgOpen() + `<path fill="#2932E1" fill-rule="evenodd" d="M9.154 0C7.71 0 6.54 1.658 6.54 3.707c0 2.051 1.171 3.71 2.615 3.71 1.446 0 2.614-1.659 2.614-3.71C11.768 1.658 10.6 0 9.154 0zm7.025.594C14.86.58 13.347 2.589 13.2 3.927c-.187 1.745.25 3.487 2.179 3.735 1.933.25 3.175-1.806 3.422-3.364.252-1.555-.995-3.364-2.362-3.674a1.218 1.218 0 0 0-.261-.03zM3.582 5.535a2.811 2.811 0 0 0-.156.008c-2.118.19-2.428 3.24-2.428 3.24-.287 1.41.686 4.425 3.297 3.864 2.617-.561 2.262-3.68 2.183-4.362-.125-1.018-1.292-2.773-2.896-2.75zm16.534 1.753c-2.308 0-2.617 2.119-2.617 3.616 0 1.43.121 3.425 2.988 3.362 2.867-.063 2.553-3.238 2.553-3.988 0-.745-.62-2.99-2.924-2.99zm-8.264 2.478c-1.424.014-2.708.925-3.323 1.947-1.118 1.868-2.863 3.05-3.112 3.363-.25.309-3.61 2.116-2.864 5.42.746 3.301 3.365 3.237 3.365 3.237s1.93.19 4.171-.31c2.24-.495 4.17.123 4.17.123s5.233 1.748 6.665-1.616c1.43-3.364-.808-5.109-.808-5.109s-2.99-2.306-4.736-4.798c-1.072-1.665-2.348-2.268-3.528-2.257zm-2.234 3.84l1.542.024v8.197H7.758c-1.47-.291-2.055-1.292-2.13-1.462-.072-.173-.488-.976-.268-2.343.635-2.049 2.447-2.196 2.447-2.196h1.81zm3.964 2.39v3.881c.096.413.612.488.612.488h1.614v-4.343h1.689v5.782h-3.915c-1.517-.39-1.59-1.465-1.59-1.465v-4.317zm-5.458 1.147c-.66.197-.978.708-1.05.928-.076.22-.247.78-.1 1.269.294 1.095 1.248 1.144 1.248 1.144h1.37v-3.34z"/></svg>`;
          case 'openai':
            return svgOpen() + `<path fill="#10A37F" fill-rule="evenodd" d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0.7427 7.0966 5.98 5.98 0 0 0.511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"/></svg>`;
          case 'openrouter':
            return svgOpen() + `<path fill="#8359E3" fill-rule="evenodd" d="M16.778 1.844v1.919q-.569-.026-1.138-.032-.708-.008-1.415.037c-1.93.126-4.023.728-6.149 2.237-2.911 2.066-2.731 1.95-4.14 2.75-.396.223-1.342.574-2.185.798-.841.225-1.753.333-1.751.333v4.229s.768.108 1.61.333c.842.224 1.789.575 2.185.799 1.41.798 1.228.683 4.14 2.75 2.126 1.509 4.22 2.11 6.148 2.236.88.058 1.716.041 2.555.005v1.918l7.222-4.168-7.222-4.17v2.176c-.86.038-1.611.065-2.278.021-1.364-.09-2.417-.357-3.979-1.465-2.244-1.593-2.866-2.027-3.68-2.508.889-.518 1.449-.906 3.822-2.59 1.56-1.109 2.614-1.377 3.978-1.466.667-.044 1.418-.017 2.278.02v2.176L24 6.014Z"/></svg>`;
          case 'dashscope': // 通义千问 · Qwen 官方标记
            return svgOpen() + `<path fill="#615CED" fill-rule="evenodd" d="M23.919 14.545 20.817 9.17l1.47-2.544a.56.56 0 0 0 0-.566l-1.633-2.83a.57.57 0 0 0-.49-.283h-6.207L12.487.402a.57.57 0 0 0-.49-.284H8.732a.56.56 0 0 0-.49.284L5.139 5.775h-2.94a.56.56 0 0 0-.49.284L.077 8.887a.56.56 0 0 0 0 .567L3.18 14.83l-1.47 2.545a.56.56 0 0 0 0 .566l1.634 2.83a.57.57 0 0 0 .49.283h6.205l1.47 2.545a.57.57 0 0 0 .49.284h3.266a.57.57 0 0 0 .49-.284l3.104-5.375h2.94a.57.57 0 0 0 .49-.283l1.634-2.828a.55.55 0 0 0-.004-.568M8.733.686l1.634 2.828-1.634 2.828H21.8L20.164 9.17H7.425L5.63 6.06Zm1.306 19.801-6.205-.002 1.634-2.83h3.265L2.201 6.344h3.267q3.182 5.517 6.367 11.032zm10.124-5.66L18.53 12l-6.532 11.315-1.634-2.83c2.129-3.673 4.25-7.351 6.373-11.028h3.592l3.102 5.374z"/></svg>`;
          case 'zhipu': // 智谱 GLM：官方图形未提供矢量，用品牌字母徽标
            return svgOpen() + `<rect x="0.6" y="0.6" width="22.8" height="22.8" rx="6.6" fill="#504AF4" fill-opacity="0.16"/><text x="12" y="15.7" text-anchor="middle" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="8.6" font-weight="800" letter-spacing="0.1" fill="#504AF4">GLM</text></svg>`;
          case 'moonshot': // 月之暗面 Kimi 官方标记
            return svgOpen() + `<path fill="#1783FF" fill-rule="evenodd" d="M21.765.351C22.998.351 24 1.353 24 2.586S22.998 4.82 21.765 4.82h-1.974c-.15 0-.26-.12-.26-.26V2.586A2.237 2.237 0 0 1 21.765.35M9.41 13.388l8.447-8.377c.16-.16.07-.471-.14-.471h-4.55s-.1.02-.14.06l-9.099 9.029c-.14.14-.35.02-.35-.21V4.81c0-.15-.1-.27-.221-.27H.22c-.12 0-.22.12-.22.27v18.57c0 .15.1.27.22.27h3.137c.12 0 .22-.12.22-.27v-3.79c0-.08.03-.16.08-.21l2.826-2.796c.07-.07.16-.08.241-.03l7.546 5.551a8.9 8.9 0 0 0 4.018 1.493c.12.01.23-.11.23-.27V19.76c0-.14-.08-.25-.19-.26a5.8 5.8 0 0 1-2.355-.942l-6.533-4.73c-.14-.09-.15-.32-.03-.441"/></svg>`;
          case 'tencent': // 腾讯混元官方标记
            return svgOpen() + `<path fill="#0055E9" fill-rule="evenodd" d="M12 0a1 1 0 0 1 0 24 1 1 0 0 1 0-24m1.65 1.12c.533.097 1.023.233 1.41.404 6.086 2.686 7.398 9.217 1.603 14.341a3.782 3.782 0 0 1-6.126-1.75 3.66 3.66 0 0 1-.095-1.622c-1.934.6-3.295 2.305-3.524 4.45-.204 1.912.324 4.044 2.056 5.634A11 11 0 1 0 13.65 1.12M2.748 6.21A11 11 0 0 0 8.9 22.55c-5.377-4.022-6.06-8.4-2.43-13.87a2.234 2.234 0 1 0-3.722-2.47m10.157-5.172c4.408 1.33 3.61 5.41 2.447 6.924-.86 1.117-2.922 1.46-3.708 2.238a4.18 4.18 0 0 0-1.212 2.292A5.3 5.3 0 0 1 12 12.258a5.672 5.672 0 0 0 1.404-11.169 11 11 0 0 0-.5-.052"/></svg>`;
          case 'siliconflow': // 硅基流动：官方图形未提供矢量，用品牌字母徽标
            return svgOpen() + `<rect x="0.6" y="0.6" width="22.8" height="22.8" rx="6.6" fill="#6E29F6" fill-opacity="0.16"/><text x="12" y="16.2" text-anchor="middle" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="9.8" font-weight="800" letter-spacing="0.2" fill="#6E29F6">SF</text></svg>`;
          case 'gemini': // Google Gemini 官方星芒
            return svgOpen() + `<path fill="#4285F4" fill-rule="evenodd" d="M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81"/></svg>`;
          case 'anthropic': // Anthropic Claude 官方标记
            return svgOpen() + `<path fill="#D97757" fill-rule="evenodd" d="M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z"/></svg>`;
          case 'minimax': // MiniMax 官方标记
            return svgOpen() + `<path fill="#FF5A36" fill-rule="evenodd" d="M11.43 3.92a.86.86 0 1 0-1.718 0v14.236a1.999 1.999 0 0 1-3.997 0V9.022a.86.86 0 1 0-1.718 0v3.87a1.999 1.999 0 0 1-3.997 0V11.49a.57.57 0 0 1 1.139 0v1.404a.86.86 0 0 0 1.719 0V9.022a1.999 1.999 0 0 1 3.997 0v9.134a.86.86 0 0 0 1.719 0V3.92a1.998 1.998 0 1 1 3.996 0v11.788a.57.57 0 1 1-1.139 0zm10.572 3.105a2 2 0 0 0-1.999 1.997v7.63a.86.86 0 0 1-1.718 0V3.923a1.999 1.999 0 0 0-3.997 0v16.16a.86.86 0 0 1-1.719 0V18.08a.57.57 0 1 0-1.138 0v2a1.998 1.998 0 0 0 3.996 0V3.92a.86.86 0 0 1 1.719 0v12.73a1.999 1.999 0 0 0 3.996 0V9.023a.86.86 0 1 1 1.72 0v6.686a.57.57 0 0 0 1.138 0V9.022a2 2 0 0 0-1.998-1.997"/></svg>`;
          case 'mimo': // 小米 MiMo 官方标记
            return svgOpen() + `<path fill="#FF6900" fill-rule="evenodd" d="M12 0C8.016 0 4.756.255 2.493 2.516.23 4.776 0 8.033 0 12.012c0 3.98.23 7.235 2.494 9.497C4.757 23.77 8.017 24 12 24c3.983 0 7.243-.23 9.506-2.491C23.77 19.247 24 15.99 24 12.012c0-3.984-.233-7.243-2.502-9.504C19.234.252 15.978 0 12 0zM4.906 7.405h5.624c1.47 0 3.007.068 3.764.827.746.746.827 2.233.83 3.676v4.54a.15.15 0 0 1-.152.147h-1.947a.15.15 0 0 1-.152-.148V11.83c-.002-.806-.048-1.634-.464-2.051-.358-.36-1.026-.441-1.72-.458H7.158a.15.15 0 0 0-.151.147v6.98a.15.15 0 0 1-.152.148H4.906a.15.15 0 0 1-.15-.148V7.554a.15.15 0 0 1 .15-.149zm12.131 0h1.949a.15.15 0 0 1 .15.15v8.892a.15.15 0 0 1-.15.148h-1.949a.15.15 0 0 1-.151-.148V7.554a.15.15 0 0 1 .151-.149zM8.92 10.948h2.046c.083 0 .15.066.15.147v5.352a.15.15 0 0 1-.15.148H8.92a.15.15 0 0 1-.152-.148v-5.352a.15.15 0 0 1 .152-.147Z"/></svg>`;
          default: // 自定义
            return svgOpen() + `<circle cx="12" cy="12" r="8.6" stroke="#86868B" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="#86868B"/></svg>`;
        }
      }
      function providerOf(cfg) {
        return PROVIDER_PRESETS.find(x => x.id === cfg.providerId) || PROVIDER_PRESETS[0];
      }

      // ================= 存储 =================
      function loadData() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const data = JSON.parse(raw);
            const cleanSubjects = Object.create(null), cleanWrongBook = Object.create(null), idMap = Object.create(null);
            for (const [oldId, rawSubject] of Object.entries(data.subjects || {})) {
              const sub = sanitizeSubject(rawSubject);
              if (!sub) continue;
              let id = isSafeSubjectId(oldId) && !cleanSubjects[oldId] ? oldId : createSubjectId();
              while (cleanSubjects[id]) id = createSubjectId();
              cleanSubjects[id] = sub;
              idMap[oldId] = id;
            }
            for (const [oldId, rawQuestions] of Object.entries(data.wrongBook || {})) {
              const id = idMap[oldId];
              if (id && rawQuestions && typeof rawQuestions === 'object') cleanWrongBook[id] = normalizeParsedQuestions(rawQuestions);
            }
            appState.subjects = cleanSubjects;
            appState.wrongBook = cleanWrongBook;
            appState.stats = sanitizeStats(data.stats, idMap);
          }
        } catch (e) { appState.subjects = {}; appState.wrongBook = {}; appState.stats = []; }
      }
      function saveData(data = appState) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ subjects: data.subjects, wrongBook: data.wrongBook, stats: data.stats }));
          return true;
        } catch (e) {
          console.error('保存失败:', e);
          showToast('保存失败：浏览器存储空间可能已满，请先导出备份','error');
          return false;
        }
      }

      // ================= 练习会话持久化（中途退出保留进度） =================
      // 只保存「正在作答」的那一次练习：题池、当前题号、作答结果与草稿；交卷后清除。
      let sessionSaveTimer = null;
      const SESSION_MODE_NAMES = { order:'顺序', shuffle:'乱序', view:'看题' };

      function sessionSnapshot() {
        if (!appState.currentQuestions.length) return null;
        return {
          v: 1,
          savedAt: Date.now(),
          subjectId: appState.currentSubjectId,
          category: appState.currentCategory,
          mode: appState.currentMode || 'order',
          startMode: appState._sessionStartMode || appState.currentMode || 'order',
          lastAnswerMode: appState._lastAnswerMode || 'order',
          questions: appState.currentQuestions,
          originalOrder: appState._originalOrder || appState.currentQuestions,
          index: appState.currentIndex,
          answeredSet: appState.answeredSet,
          userAnswers: appState.userAnswers,
          examStartTime: appState.examStartTime || Date.now(),
          group: appState._group || null,
          custom: appState._custom || null,
        };
      }

      function writeSessionNow() {
        if (sessionSaveTimer) { clearTimeout(sessionSaveTimer); sessionSaveTimer = null; }
        if (appState.currentView !== 'exam') return;
        const payload = sessionSnapshot();
        if (!payload) return;
        // 已全部答完（准备出报告）：不再保留会话，避免回看旧题时又冒出一条"未完成"
        const vals = Object.values(appState.answeredSet);
        if (vals.length === appState.currentQuestions.length && vals.every(v => v === 'correct' || v === 'wrong')) {
          try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
          return;
        }
        try {
          localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
          writeSessionNow.warnedAt = 0; // 写成功了就复位，下次再写满还会提醒
        } catch (e) {
          // 配额不足：静默降级，但必须让用户知道这次进度没保住（30 秒最多提示一次，避免刷屏）
          const now = Date.now();
          if (!writeSessionNow.warnedAt || now - writeSessionNow.warnedAt > 30000) {
            writeSessionNow.warnedAt = now;
            showToast('进度未能保存：浏览器存储空间不足，请先导出备份或清理旧题库', 'error');
          }
        }
      }

      function scheduleSessionSave(delay = 320) {
        if (sessionSaveTimer) return;
        sessionSaveTimer = setTimeout(() => { sessionSaveTimer = null; writeSessionNow(); }, delay);
      }

      function clearStoredSession() {
        if (sessionSaveTimer) { clearTimeout(sessionSaveTimer); sessionSaveTimer = null; }
        try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
      }

      // ================= 顺序分组：游标 + 环形取样 =================
      // 选「5 题 / 10 题」时按题库顺序一路顺下去：本组做完提示「下一组 / 重做本组」，
      // 下一组从游标处继续，走完整库再回环，不会每次都抽到同一批题。
      function readGroupMap() {
        try { const m = JSON.parse(localStorage.getItem(GROUP_KEY) || '{}'); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; }
      }
      function readGroupStart(subId, cat) {
        const m = readGroupMap();
        const v = m[subId] ? m[subId][cat] : 0;
        return Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0;
      }
      function writeGroupStart(subId, cat, start) {
        const m = readGroupMap();
        if (!m[subId]) m[subId] = {};
        m[subId][cat] = Math.max(0, Math.floor(Number(start) || 0));
        try { localStorage.setItem(GROUP_KEY, JSON.stringify(m)); } catch (e) {}
      }
      // 从头 start 开始取 size 题，不够就绕回开头
      function circularSlice(items, start, size) {
        const n = items.length;
        if (!n) return [];
        const s = ((Math.floor(Number(start) || 0) % n) + n) % n;
        const k = Math.min(Math.max(1, Math.floor(size)), n);
        const out = items.slice(s, s + k);
        if (s + k > n) out.push(...items.slice(0, s + k - n));
        return out;
      }
      // 按所选题量分块时，下一组回到下一块的起点（最后一块之后绕回第 1 题）
      function nextGroupStart(start, step, total) {
        if (!total || !step) return 0;
        if (start % step === 0) return ((Math.floor(start / step) + 1) % Math.ceil(total / step)) * step;
        return (start + step) % total;
      }

      // 读取并校验未完成会话；题库被删除、结构不合法时返回 null
      function readStoredSession() {
        try {
          const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
          if (!saved || saved.v !== 1) return null;
          if (!saved.subjectId || !appState.subjects[saved.subjectId]) return null;
          if (!Array.isArray(saved.questions) || !saved.questions.length) return null;
          // 题库被导入/覆盖/重建过（同 id 但题已不是那批）时，旧会话作废，避免用别人的题占位恢复
          const categoryKey = saved.category || 'single';
          const catQuestions = appState.subjects[saved.subjectId]?.questions || {};
          // 综合测试没有 questions.comprehensive，题池要由各题型拼出来
          const pool = categoryKey === 'comprehensive'
            ? Object.values(catQuestions).flat().filter(Boolean)
            : (catQuestions[categoryKey] || []);
          if (!pool.length) return null;
          const headKey = (q) => `${(q && q.q) ? String(q.q) : ''}|${Array.isArray(q && q.opts) ? q.opts.length : 0}`;
          const head = saved.questions[0];
          if (head && head.q && !pool.some((p) => headKey(p) === headKey(head))) return null;
          const total = saved.questions.length;
          const answeredSet = saved.answeredSet && typeof saved.answeredSet === 'object' ? saved.answeredSet : {};
          const userAnswers = saved.userAnswers && typeof saved.userAnswers === 'object' ? saved.userAnswers : {};
          const values = Object.values(answeredSet);
          // 已全部答完的会话不算"未完成"
          if (values.length === total && values.every(v => v === 'correct' || v === 'wrong')) return null;
          return {
            subjectId: saved.subjectId,
            category: saved.category || 'single',
            mode: saved.mode === 'shuffle' || saved.mode === 'view' ? saved.mode : 'order',
            startMode: saved.startMode || 'order',
            lastAnswerMode: saved.lastAnswerMode || 'order',
            questions: saved.questions,
            originalOrder: Array.isArray(saved.originalOrder) && saved.originalOrder.length ? saved.originalOrder : saved.questions,
            index: Math.max(0, Math.min(total - 1, Number(saved.index) || 0)),
            answeredSet,
            userAnswers,
            examStartTime: Number(saved.examStartTime) || Date.now(),
            group: saved.group && typeof saved.group === 'object' ? saved.group : null,
            custom: saved.custom && typeof saved.custom === 'object' ? saved.custom : null,
            savedAt: Number(saved.savedAt) || 0,
            total,
            progress: values.length,
            correct: values.filter(v => v === 'correct').length,
            wrong: values.filter(v => v === 'wrong').length,
            pending: values.filter(v => v === 'pending').length,
          };
        } catch (e) { return null; }
      }

      function resumeStoredSession(saved) {
        appState.currentSubjectId = saved.subjectId;
        appState.currentCategory = saved.category;
        appState.currentMode = saved.mode;
        appState._sessionStartMode = saved.startMode;
        appState._lastAnswerMode = saved.lastAnswerMode;
        appState.currentQuestions = saved.questions;
        appState._originalOrder = saved.originalOrder;
        appState.currentIndex = saved.index;
        appState.answeredSet = saved.answeredSet;
        appState.userAnswers = saved.userAnswers;
        appState.multiTempSelections = [];
        appState.examStartTime = saved.examStartTime;
        appState._group = saved.group || null;
        appState._custom = saved.custom || null;
        appState.lastResult = null;
      }

      function toggleDarkMode() {
        const next = !appState.darkMode;
        const apply = () => {
          appState.darkMode = next;
          document.body.classList.toggle('dark', next);
          localStorage.setItem(DARK_KEY, String(next));
          const darkBtn = document.getElementById('darkModeBtn');
          if (darkBtn) {
            darkBtn.innerHTML = iconSvg(next ? 'sun' : 'moon', 16);
            darkBtn.setAttribute('aria-label', next ? '切换到浅色模式' : '切换到深色模式');
          }
        };
        // 从按钮位置扩散的圆形揭示（Apple 手感）；不支持或不需动效时直接切换
        if (appState.motionLevel === 'off' || typeof document.startViewTransition !== 'function') { apply(); return; }
        const btn = document.getElementById('darkModeBtn');
        const r = btn ? btn.getBoundingClientRect() : { left: innerWidth - 48, top: 40, width: 0, height: 0 };
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const radius = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
        const t = document.startViewTransition(apply);
        t.ready.then(() => {
          document.documentElement.animate(
            { clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${radius}px at ${cx}px ${cy}px)`] },
            { duration: 520, easing: 'cubic-bezier(.32,.72,0,1)', pseudoElement: '::view-transition-new(root)' }
          );
          document.documentElement.animate(
            { opacity: [1, 1] },
            { duration: 520, pseudoElement: '::view-transition-old(root)' }
          );
        }).catch(() => {});
      }

      function defaultAiConfig() {
        const p = PROVIDER_PRESETS[0];
        const savedKey = localStorage.getItem(API_KEY_STORAGE) || '';
        return {
          providerId: p.id, name: p.name, baseUrl: p.baseUrl, model: p.models[0],
          displayName: p.displayName, apiKey: savedKey, proxyUrl: '', rememberKey: Boolean(savedKey),
        };
      }
      function loadAiConfig() {
        try {
          const saved = JSON.parse(localStorage.getItem(AI_CONFIG_KEY) || 'null');
          if (saved && saved.baseUrl && saved.model) {
            saved.apiKey = saved.apiKey || localStorage.getItem(API_KEY_STORAGE) || '';
            saved.proxyUrl = saved.proxyUrl || '';
            saved.rememberKey = saved.rememberKey !== false && Boolean(saved.apiKey);
            return saved;
          }
        } catch (e) {}
        return defaultAiConfig();
      }
      function saveAiConfigToStorage(cfg) {
        try {
          const stored = Object.assign({}, cfg);
          if (!cfg.rememberKey) delete stored.apiKey;
          localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(stored));
          if (cfg.rememberKey) localStorage.setItem(API_KEY_STORAGE, cfg.apiKey || '');
          else localStorage.removeItem(API_KEY_STORAGE);
          return true;
        } catch (e) {
          showToast('AI 配置保存失败，请检查浏览器存储权限','error');
          return false;
        }
      }

      // ================= 错题本 =================
      function totalWrongCount(subjectId) {
        const wb = appState.wrongBook && appState.wrongBook[subjectId];
        if (!wb) return 0;
        return ['single','multi','judge','fill','short'].reduce((s,t) => s + ((wb[t] || []).length), 0);
      }
      function addWrongToBook(subjectId, type, q) {
        const clean = Object.assign({}, q);
        delete clean._type;
        appState.wrongBook = appState.wrongBook || {};
        appState.wrongBook[subjectId] = appState.wrongBook[subjectId] || {};
        const list = appState.wrongBook[subjectId][type] || (appState.wrongBook[subjectId][type] = []);
        const key = String(clean.q || '').trim();
        const i = list.findIndex(x => String(x.q || '').trim() === key);
        if (i >= 0) list[i] = clean; else list.push(clean);
        saveData();
      }
      function removeWrongFromBook(subjectId, type, q) {
        const list = appState.wrongBook && appState.wrongBook[subjectId] && appState.wrongBook[subjectId][type];
        if (!list) return;
        const key = String(q && q.q || '').trim();
        const i = list.findIndex(x => String(x.q || '').trim() === key);
        if (i >= 0) { list.splice(i, 1); saveData(); }
      }
      function afterGrade(key, ok) {
        const idx = parseInt(String(key).replace('exam-', ''), 10);
        const q = appState.currentQuestions[idx];
        if (!q || !q._type) return;
        if (ok) removeWrongFromBook(appState.currentSubjectId, q._type, q);
        else addWrongToBook(appState.currentSubjectId, q._type, q);
      }

      // ================= 弹窗系统（焦点陷阱 + 关闭后焦点归还 + 关闭动画） =================
      let modalCloseTimer = null;
      let modalLastFocus = null;
      const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
      function clearModalRoot() {
        const root = document.getElementById('modalRoot');
        const app = document.getElementById('app');
        root.innerHTML = '';
        root.style.display = 'none';
        if (app) { app.inert = false; app.removeAttribute('aria-hidden'); }
        document.body.style.overflow = '';
        if (modalLastFocus && typeof modalLastFocus.focus === 'function') {
          try { modalLastFocus.focus({ preventScroll: true }); } catch (e) {}
        }
        modalLastFocus = null;
      }
      function trapModalFocus(e) {
        if (e.key !== 'Tab') return;
        const root = document.getElementById('modalRoot');
        const items = Array.from(root.querySelectorAll(FOCUSABLE)).filter(el => el.offsetParent !== null);
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      function openModal(innerHtml, panelClass = '') {
        // 只取消未完成的关闭定时器，不做 clearModalRoot()：
        // 随即要整体覆写 root.innerHTML，多跑一次清空只会白做焦点归还。
        // 关键在于定时器必须在覆写之前被取消，否则它会在新弹窗打开后把内容清掉。
        if (modalCloseTimer) { clearTimeout(modalCloseTimer); modalCloseTimer = null; }
        modalLastFocus = document.activeElement;
        const root = document.getElementById('modalRoot');
        root.innerHTML = `<div class="modal-backdrop" id="modalBackdrop"><div class="modal-panel ${panelClass}" role="dialog" aria-modal="true" aria-label="对话框">${innerHtml}</div></div>`;
        root.style.display = 'block';
        // 弹窗打开时清掉屏幕上残留的 toast，避免它压在答题卡标题上（toast 层级 9999）
        const toastHost = document.getElementById('toastContainer');
        if (toastHost) toastHost.replaceChildren();
        const app = document.getElementById('app');
        if (app) { app.inert = true; app.setAttribute('aria-hidden', 'true'); }
        document.body.style.overflow = 'hidden';
        root.querySelector('#modalBackdrop').addEventListener('click', e => {
          if (e.target.id === 'modalBackdrop') closeModal();
        });
        root.addEventListener('keydown', trapModalFocus);
        // 焦点移入弹窗：优先第一个输入框，否则面板自身
        requestAnimationFrame(() => {
          const target = root.querySelector('input:not([type="hidden"]), textarea') || root.querySelector(FOCUSABLE) || root.querySelector('.modal-panel');
          if (target) { if (!target.hasAttribute('tabindex') && target.classList.contains('modal-panel')) target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
        });
      }
      function closeModal() {
        const root = document.getElementById('modalRoot');
        if (!root || root.style.display === 'none') return;
        if (modalCloseTimer) { clearTimeout(modalCloseTimer); modalCloseTimer = null; }
        root.removeEventListener('keydown', trapModalFocus);
        if (appState.motionLevel === 'off') { clearModalRoot(); return; }
        const backdrop = root.querySelector('.modal-backdrop');
        const panel = root.querySelector('.modal-panel');
        if (backdrop) backdrop.style.animation = 'backdropOut var(--dur-1) var(--ease-soft) both';
        if (panel) panel.style.animation = 'modalOut var(--dur-2) var(--ease-out) both';
        modalCloseTimer = setTimeout(() => { modalCloseTimer = null; clearModalRoot(); }, 200);
      }

      // ================= 视图系统（每次导航重新生成 DOM，动画必然重放） =================
      // ================= 滚动记忆 =================
      function viewKey() {
        if (appState.currentView === 'exam') {
          return ['exam', appState.currentSubjectId, appState.currentCategory, appState.currentMode].join(':');
        }
        if (appState.currentView === 'home') return 'home';
        return [appState.currentView, appState.currentSubjectId || ''].join(':');
      }
      function rememberScroll() {
        appState.scrollMemo[viewKey()] = window.scrollY || 0;
      }
      function restoreScroll(key) {
        const y = appState.scrollMemo[key];
        // 用两参数形式，瞬时定位；不加全局 scroll-behavior:smooth，否则会与 offsetWidth 强制重排打架
        if (typeof y === 'number' && y > 0) window.scrollTo(0, y);
        else window.scrollTo(0, 0);
      }
      function navigateTo(view, opts = {}) {
        const prev = appState.currentView;
        rememberScroll();
        const push = (v) => { if (appState.navStack[appState.navStack.length - 1] !== v) appState.navStack.push(v); };
        if (prev === 'upload' && view !== 'upload') window._cancelRecognition?.(true);
        const noStack = appState._suppressStack;
        appState._suppressStack = false;
        appState._navDirection = opts.back ? 'back' : 'forward';
        appState._suppressViewTransition = Boolean(opts.skipViewTransition || prev === 'subject-picker' || view === 'subject-picker');
        appState.currentView = view;
        if (!opts.replace && !noStack && !opts.back) push(view);
        renderView();
      }
      function goBack() {
        // 已在栈底就不再弹：否则连按返回会把 navStack 弹空，之后每次 _back() 都变成无效操作
        if (appState.navStack.length <= 1) return;
        rememberScroll();
        appState.navStack.pop();
        if (appState.currentView === 'result' && appState.navStack[appState.navStack.length - 1] === 'exam') appState.navStack.pop();
        const target = appState.navStack[appState.navStack.length - 1] || 'home';
        appState._suppressStack = true;
        appState._navDirection = 'back';
        navigateTo(target, { back: true, replace: true });
      }
      window._back = goBack;

      function renderView() {
        const app = document.getElementById('app');
        const html = renderCurrentView();
        const key = viewKey();
        const suppressTransition = appState._suppressViewTransition;
        appState._suppressViewTransition = false;
        const swapContent = (h) => {
          app.innerHTML = h;
          bindEvents();
          if (appState.currentView === 'home') { animateHomeMetrics(); bindHomeScrollReveal(); }
          if (appState.currentView === 'exam') updateExamUI();
          if (appState.currentView === 'browse') window._filterBrowse?.();
          if (appState.currentView === 'result') animateResult();
          restoreScroll(key);
        };
        const dir = appState._navDirection || 'forward';
        // 只切 .vt-back：:root 默认 --vt-in: vtIn，.vt-back 覆盖为 vtInLeft
        document.documentElement.classList.toggle('vt-back', dir === 'back');
        const canVT = !suppressTransition && typeof document.startViewTransition === 'function' && appState.motionLevel !== 'off';
        if (canVT) {
          try { document.startViewTransition(() => swapContent(html)); return; } catch (e) {}
        }
        swapContent(html);
      }

      function renderCurrentView() {
        switch (appState.currentView) {
          case 'home': return renderHomePage();
          case 'subject-picker': return renderSubjectPickerPage();
          case 'subject': return renderSubjectPage();
          case 'exam': return renderExamPage();
          case 'upload': return renderUploadPage();
          case 'log': return renderLogPage();
          case 'browse': return renderBrowsePage();
          case 'changelog': return renderChangelogPage();
          case 'result': return renderResultPage();
          default: return renderHomePage();
        }
      }

      // ================= 正确率趋势卡片 =================
      function renderStatsCard() {
        const stats = (appState.stats || []).slice(-14);
        const total = (appState.stats || []).length;
        if (!stats.length) {
          return `<div class="card-elegant home-progress-card p-4 rise-item" style="animation-delay:80ms">
            <h2 class="font-semibold mb-1">正确率趋势</h2>
            <p class="text-xs text-secondary py-4 text-center">完成一次练习后，这里会生成正确率趋势图</p>
          </div>`;
        }
        const W = 320, H = 108, P = 10;
        const lineY = H - P - 8;
        const pts = stats.map((s, i) => ({
          x: stats.length === 1 ? W / 2 : P + (i * (W - P * 2)) / (stats.length - 1),
          y: lineY - (Math.max(0, Math.min(100, s.acc)) / 100) * (H - P * 2 - 16),
          s, i,
        }));
        const poly = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
        const areaPath = pts.length > 1 ? `M${pts[0].x},${H - P} L${pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L')} L${pts[pts.length-1].x},${H - P} Z` : '';
        const avg = Math.round(stats.reduce((s2, x) => s2 + x.acc, 0) / stats.length);
        const best = Math.max(...stats.map(s => s.acc));
        const dotColor = acc => acc >= 80 ? '#174bdc' : acc >= 60 ? '#4b86ff' : '#a8c4ff';
        const grid = [25, 50, 75].map(g => {
          const y = lineY - (g / 100) * (H - P * 2 - 16);
          return `<line x1="${P}" y1="${y.toFixed(1)}" x2="${W - P}" y2="${y.toFixed(1)}" stroke="var(--border-light)" stroke-width="1" stroke-dasharray="3 4"/>`;
        }).join('');
        const dots = pts.map(p => `<circle class="home-trend-dot" style="animation-delay:${260 + p.i * 42}ms" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" fill="${dotColor(p.s.acc)}"><title>${escapeHtml(p.s.date)} · ${p.s.acc}%（${escapeHtml(p.s.subjectName || '')}）</title></circle>`).join('');
        return `
        <div class="card-elegant home-progress-card p-4 rise-item" style="animation-delay:80ms">
          <div class="flex justify-between items-center mb-2">
            <h2 class="font-semibold">正确率趋势</h2>
            <span class="text-xs text-secondary">最近 ${stats.length} 次练习</span>
          </div>
          <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="最近 ${stats.length} 次练习的正确率趋势，平均 ${avg}%，最佳 ${best}%" style="width:100%;height:auto" preserveAspectRatio="none">
            ${grid}
            ${pts.length > 1 ? `<polyline class="home-trend-line" pathLength="100" points="${poly}" fill="none" stroke="var(--home-line)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
            ${pts.length > 1 ? `<path class="home-trend-area" d="${areaPath}" fill="rgba(36,93,255,.12)"/>` : ''}
            ${dots}
          </svg>
          <div class="flex justify-between mt-1" style="font-size:10px;color:var(--text-secondary)">
            <span>${escapeHtml(pts[0].s.date)}</span><span>${escapeHtml(pts[pts.length-1].s.date)}</span>
          </div>
          <div class="grid grid-cols-3 gap-2 mt-3">
            <div class="stat-tile"><div class="stat-value">${total}</div><div class="stat-label">练习次数</div></div>
            <div class="stat-tile"><div class="stat-value" style="color:var(--accent)">${avg}%</div><div class="stat-label">平均正确率</div></div>
            <div class="stat-tile"><div class="stat-value" style="color:var(--green-text)">${best}%</div><div class="stat-label">最佳成绩</div></div>
          </div>
        </div>`;
      }

      // ================= 首页 =================
      function subjectCardOffset(index, activeIndex, total, direction = 1) {
        let offset = (index - activeIndex + total) % total;
        if (offset > total / 2 || (total % 2 === 0 && offset === total / 2 && direction > 0)) offset -= total;
        return offset;
      }
      function renderSubjectCards(ids, activeIndex, action) {
        return ids.map((id, index) => {
          const sub = appState.subjects[id], q = sub.questions || {};
          const qCount = ['single','multi','judge','fill','short'].reduce((sum, type) => sum + (q[type]?.length || 0), 0);
          const wrong = totalWrongCount(id);
          const offset = subjectCardOffset(index, activeIndex, ids.length);
          const cta = action === 'comp' ? '进入综合测试' : action === 'home' ? '打开题库' : '开始复习';
          const active = index === activeIndex;
          return `<button type="button" class="subject-picker-card" data-picker-index="${index}" data-offset="${offset}" aria-current="${active}" ${active ? '' : 'aria-hidden="true" tabindex="-1"'}>
            <span class="subject-picker-card-top"><span class="subject-picker-card-number">SUBJECT ${String(index + 1).padStart(2,'0')}</span><span>${String(index + 1).padStart(2,'0')} / ${String(ids.length).padStart(2,'0')}</span></span>
            <span class="subject-picker-card-body"><span class="subject-picker-card-title">${escapeHtml(sub.name)}</span><span class="subject-picker-card-info">${qCount} 道题${wrong ? ` · ${wrong} 道错题` : ''}</span></span>
            <span class="subject-picker-card-bottom"><span>${escapeHtml(sub.createdAt || '题库')}</span><span class="subject-picker-cta">${cta} ${iconSvg('arrowRight',16)}</span></span>
          </button>`;
        }).join('');
      }
      function renderHomePage() {
        const ids = Object.keys(appState.subjects);
        const homeIndex = ids.length ? Math.max(0, Math.min(ids.length - 1, Number(appState._homeSubjectIndex) || 0)) : 0;
        const homeCards = renderSubjectCards(ids, homeIndex, 'home');
        const reducedHomeMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        const homeDeckMotion = appState.motionLevel === 'off' || reducedHomeMotion ? 'fade' : 'full';
        const totalQuestions = ids.reduce((s, id) => {
          const q = appState.subjects[id].questions || {};
          return s + ['single','multi','judge','fill','short'].reduce((a, t) => a + (q[t]?.length || 0), 0);
        }, 0);
        const resume = readStoredSession();
        const resumeSub = resume ? (appState.subjects[resume.subjectId] || {}) : null;
        return `
        <div class="home-bento">
          <div class="home-hero-track" id="homeRevealTrack">
            <section class="home-hero">
              <div class="home-hero-topline">
                <p class="home-kicker"><span class="home-kicker-dot"></span> FINAL REVIEW / 学习工作台</p>
                <div class="home-controls flex gap-2 items-center">
                  ${ids.length && resume && resume.progress ? `<button class="btn-ghost press home-resume-btn" onclick="window._resumeSession()" title="继续：${escapeHtml(resumeSub.name || '')} · ${escapeHtml(SESSION_MODE_NAMES[resume.mode] || '顺序')}作答 · 已答 ${resume.progress}/${resume.total} 题">
                    <span class="home-resume-text">继续练习</span>
                    <span class="home-resume-subject"><span class="home-resume-subject-name">${escapeHtml(resumeSub.name || '未知题库')}</span></span>
                    <span class="home-resume-count">${resume.progress}/${resume.total}</span>
                  </button>` : ''}
                  <div class="home-actions">
                    ${ids.length ? `
                      <button class="btn-primary press" onclick="window._pickSubject('open')">开始复习 <span aria-hidden="true">↗</span></button>
                      <button class="btn-ghost press" onclick="window._navigateTo('upload')">上传题库</button>
                      <button class="btn-ghost press" onclick="window._pickSubject('comp')">综合测试</button>
                    ` : `
                      <button class="btn-ghost press" onclick="window._navigateTo('upload')">上传题库</button>
                    `}
                  </div>
                  <button class="btn-icon ${appState.motionLevel !== 'off' ? 'on' : ''}" id="motionBtn" onclick="window._cycleMotion()" aria-label="${motionLevelTitle()}" title="${motionLevelTitle()}">${iconSvg('motion',16)}</button>
                  <button class="btn-icon" id="darkModeBtn" onclick="window.toggleDarkMode()" aria-label="${appState.darkMode ? '切换到浅色模式' : '切换到深色模式'}" title="深浅色模式">${iconSvg(appState.darkMode ? 'sun' : 'moon',16)}</button>
                </div>
              </div>
            <div class="home-hero-body">
              <div class="home-reveal-panel" aria-hidden="true"></div>
              <div class="home-backdrop-word" aria-hidden="true"><span class="home-backdrop-accent home-split-left">步步</span><span class="home-split-right">有数</span></div>
              <div class="home-visual" role="img" aria-label="立体莫比乌斯环带标志">
                <canvas class="home-visual-mark" id="homeMobiusCanvas" width="480" height="480" aria-hidden="true"></canvas>
              </div>
              <div class="home-copy">
                <h1 class="home-title-accessible">步步有数</h1>
                <p class="home-meta">Simply Lovely</p>
              </div>
            </div>
            <div class="home-hero-footer">
              <div class="home-visual-foot">SMALL STEPS, CLEAR PROGRESS</div>
              <div class="home-hero-metrics">
                <div class="home-visual-count"><strong data-home-count="${totalQuestions}">0</strong><span>道练习题<br>已收录</span></div>
                <div class="home-visual-index"><strong data-home-count="${ids.length}" data-home-pad="2">00</strong><small>个题库<br>已建立</small></div>
              </div>
              <a class="home-scroll-cue" href="#homeLibraryTitle"><span>SCROLL TO INSPECT · 向下浏览题库与学习轨迹</span><span class="home-scroll-cue-arrow" aria-hidden="true">↓</span></a>
            </div>
            </section>
          </div>
          <section class="home-library home-scroll-page" aria-labelledby="homeLibraryTitle">
            <header class="home-section-head"><div><p class="home-index">02 / YOUR LIBRARY</p><h2 id="homeLibraryTitle">我的题库</h2></div><span class="home-count-chip">${ids.length} 个题库</span></header>
            <div class="home-subject-list">${ids.length ? `
              <div class="home-subject-deck">
                <div class="subject-picker-stage" id="homeSubjectStage" data-context="home" data-motion="${homeDeckMotion}" role="group" aria-roledescription="carousel" aria-label="我的题库卡片">${homeCards}</div>
                <div class="subject-picker-controls">
                  <button type="button" class="btn-icon" data-picker-step="-1" aria-label="上一个题库" aria-controls="homeSubjectStage" ${ids.length < 2 ? 'disabled' : ''}><span aria-hidden="true">←</span></button>
                  <span class="subject-picker-live" data-picker-status role="status" aria-live="polite" aria-atomic="true"></span>
                  <button type="button" class="btn-icon" data-picker-step="1" aria-label="下一个题库" aria-controls="homeSubjectStage" ${ids.length < 2 ? 'disabled' : ''}><span aria-hidden="true">→</span></button>
                </div>
                <p class="subject-picker-hint">使用 ← → 切换题库，或左右滑动</p>
              </div>` : `
                <div class="home-empty"><p class="font-semibold">还没有题库</p><p class="text-sm text-secondary">上传复习资料后，即可整理题目并开始练习</p></div>`}
            </div>
          </section>
          <aside class="home-progress home-scroll-page" aria-labelledby="homeProgressTitle">
            <header class="home-section-head"><div><p class="home-index">03 / PRACTICE TRACE</p><h2 id="homeProgressTitle">学习轨迹</h2></div></header>
            ${renderStatsCard()}
          </aside>
          <div class="home-utilities">
            <button class="btn-ghost text-sm press" onclick="window._navigateTo('changelog')">更新日志</button>
            <button class="btn-ghost text-sm press" onclick="window._exportBackup()">导出备份</button>
            <button class="btn-ghost text-sm press" onclick="document.getElementById('backupImportInput').click()">导入备份</button>
            <input type="file" id="backupImportInput" accept=".json,application/json" class="vh" onchange="window._importBackup(event)">
            <button class="btn-ghost text-sm press" onclick="window._resetAll()" style="color:var(--red)">重置数据</button>
          </div>
        </div>`;
      }
      function renderSubjectPickerPage() {
        const ids = Object.keys(appState.subjects);
        const action = appState._subjectPickerAction === 'comp' ? 'comp' : 'open';
        const activeIndex = ids.length ? Math.max(0, Math.min(ids.length - 1, Number(appState._subjectPickerIndex) || 0)) : 0;
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        const motion = appState.motionLevel === 'off' || reduced ? 'fade' : 'full';
        if (!ids.length) return `
          <main class="subject-picker-page">
            <header class="subject-picker-topbar"><button class="subject-picker-back" onclick="window._back()"><span aria-hidden="true">←</span> 返回</button><span class="subject-picker-toplabel">YOUR LIBRARY</span><span class="subject-picker-count">00 / 00</span></header>
            <section class="subject-picker-empty"><div><p class="subject-picker-eyebrow">SUBJECT SELECTION</p><h1 class="subject-picker-title">还没有题库</h1><p class="subject-picker-intro">上传复习资料后，即可整理题目并开始练习</p></div><button class="btn-primary" onclick="window._navigateTo('upload')">上传题库</button></section>
            <span></span>
          </main>`;
        const cards = renderSubjectCards(ids, activeIndex, action);
        return `
          <main class="subject-picker-page">
            <header class="subject-picker-topbar">
              <button class="subject-picker-back" onclick="window._back()"><span aria-hidden="true">←</span> 返回</button>
              <span class="subject-picker-toplabel">YOUR LIBRARY / 题库</span>
              <span class="subject-picker-count"><strong data-picker-current>${String(activeIndex + 1).padStart(2,'0')}</strong> / ${String(ids.length).padStart(2,'0')}</span>
            </header>
            <section class="subject-picker-main" aria-labelledby="subjectPickerTitle">
              <p class="subject-picker-eyebrow">SUBJECT SELECTION</p>
              <h1 class="subject-picker-title" id="subjectPickerTitle">选择题库</h1>
              <p class="subject-picker-intro">${action === 'comp' ? '选择一个题库开始综合测试' : '选择要复习的题库'}</p>
              <div class="subject-picker-stage" id="subjectPickerStage" data-motion="${motion}" role="group" aria-roledescription="carousel" aria-label="题库卡片">${cards}</div>
              <div class="subject-picker-controls">
                <button type="button" class="btn-icon" data-picker-step="-1" aria-label="上一个题库" aria-controls="subjectPickerStage" ${ids.length < 2 ? 'disabled' : ''}><span aria-hidden="true">←</span></button>
                <span class="subject-picker-live" id="subjectPickerStatus" role="status" aria-live="polite" aria-atomic="true"></span>
                <button type="button" class="btn-icon" data-picker-step="1" aria-label="下一个题库" aria-controls="subjectPickerStage" ${ids.length < 2 ? 'disabled' : ''}><span aria-hidden="true">→</span></button>
              </div>
              <p class="subject-picker-hint">使用 ← → 切换题库，或左右滑动；点击卡片继续</p>
            </section>
            <span aria-hidden="true"></span>
          </main>`;
      }
      function animateHomeMetrics() {
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches && !document.body.classList.contains('motion-explicit-full');
        const duration = appState.motionLevel === 'lite' ? 320 : 680;
        document.querySelectorAll('#app [data-home-count]').forEach(el => {
          const target = Number(el.dataset.homeCount) || 0;
          const pad = Number(el.dataset.homePad) || 0;
          const paint = value => { el.textContent = String(value).padStart(pad, '0'); };
          if (appState.motionLevel === 'off' || reduced) { paint(target); return; }
          const start = performance.now();
          const tick = now => {
            const p = Math.min(1, (now - start) / duration);
            paint(Math.round(target * (1 - Math.pow(1 - p, 4))));
            if (p < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
      }
      function drawHomeMobius(canvas, progress, turn, overshoot, tileWhite) {
        const width = canvas.clientWidth, height = canvas.clientHeight;
        if (!width || !height) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
        const pixelWidth = Math.round(width * dpr), pixelHeight = Math.round(height * dpr);
        if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) { canvas.width = pixelWidth; canvas.height = pixelHeight; }
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const size = Math.min(width, height), unit = size * 0.35;
        const yaw = -0.62 + Math.PI * 1.55 * turn + 0.18 * overshoot;
        const pitch = 0.34 * (1 - turn) - 0.22 * turn - 0.07 * overshoot;
        const roll = 0.06 + 0.36 * Math.sin(Math.PI * Math.max(0, Math.min(1, progress / 0.94)));
        const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
        const rotate = p => {
          const x = p.x * cy + p.z * sy, z = -p.x * sy + p.z * cy;
          const y = p.y * cp - z * sp, rz = p.y * sp + z * cp;
          return { x: x * cr - y * sr, y: x * sr + y * cr, z: rz };
        };
        // Standard one-half-twist parameterization of a Möbius ribbon.
        const pointAt = (u, v) => {
          const radius = 1 + v * Math.cos(u / 2);
          return { x: radius * Math.cos(u), y: radius * Math.sin(u), z: v * Math.sin(u / 2) };
        };
        const camera = 4.6, cx = width / 2, midY = height / 2;
        const project = p => {
          const q = rotate(p), perspective = camera / (camera - q.z);
          return { x: cx + q.x * unit * perspective, y: midY - q.y * unit * perspective, z: q.z };
        };

        ctx.save();
        ctx.fillStyle = 'rgba(13,20,35,.16)';
        ctx.shadowColor = 'rgba(13,20,35,.18)';
        ctx.shadowBlur = size * 0.075;
        ctx.beginPath();
        ctx.ellipse(cx, midY + unit * 0.82, unit * 0.88, unit * 0.16, -0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const uSteps = 80, vSteps = 12, halfBand = 0.34, vertices = [];
        for (let i = 0; i <= uSteps; i++) {
          const row = [], u = Math.PI * 2 * i / uSteps;
          for (let j = 0; j <= vSteps; j++) row.push(project(pointAt(u, -halfBand + 2 * halfBand * j / vSteps)));
          vertices.push(row);
        }
        const light = { x: -0.34, y: 0.58, z: 0.74 };
        const lightLength = Math.hypot(light.x, light.y, light.z);
        const patches = [];
        for (let i = 0; i < uSteps; i++) for (let j = 0; j < vSteps; j++) {
          const u = Math.PI * 2 * (i + 0.5) / uSteps;
          const v = -halfBand + 2 * halfBand * (j + 0.5) / vSteps;
          const p00 = vertices[i][j], p10 = vertices[i + 1][j], p11 = vertices[i + 1][j + 1], p01 = vertices[i][j + 1];
          const du0 = pointAt(u + 0.008, v), du1 = pointAt(u - 0.008, v);
          const dv0 = pointAt(u, v + 0.008), dv1 = pointAt(u, v - 0.008);
          const du = { x: du0.x - du1.x, y: du0.y - du1.y, z: du0.z - du1.z };
          const dv = { x: dv0.x - dv1.x, y: dv0.y - dv1.y, z: dv0.z - dv1.z };
          const normal = rotate({ x: du.y * dv.z - du.z * dv.y, y: du.z * dv.x - du.x * dv.z, z: du.x * dv.y - du.y * dv.x });
          const normalLength = Math.hypot(normal.x, normal.y, normal.z) || 1;
          const facing = Math.abs((normal.x * light.x + normal.y * light.y + normal.z * light.z) / (normalLength * lightLength));
          const shade = 0.36 + 0.68 * facing + 0.06 * (1 - Math.abs(v / halfBand));
          const accentRamp = Math.max(0, 1 - Math.abs(u - 1.15) / 0.56);
          const accent = accentRamp * accentRamp * (3 - 2 * accentRamp);
          const base = [13 + 37 * shade, 18 + 43 * shade, 28 + 54 * shade];
          const blue = [21, 88, 245].map(channel => (channel * (1 - tileWhite) + 255 * tileWhite) * (0.78 + 0.28 * facing));
          const color = base.map((channel, k) => Math.round(Math.min(255, channel * (1 - accent) + blue[k] * accent)));
          patches.push({ depth: (p00.z + p10.z + p11.z + p01.z) / 4, points: [p00, p10, p11, p01], color });
        }
        patches.sort((a, b) => a.depth - b.depth);
        for (const patch of patches) {
          ctx.fillStyle = `rgb(${patch.color[0]} ${patch.color[1]} ${patch.color[2]})`;
          ctx.beginPath();
          ctx.moveTo(patch.points[0].x, patch.points[0].y);
          for (let i = 1; i < patch.points.length; i++) ctx.lineTo(patch.points[i].x, patch.points[i].y);
          ctx.closePath();
          ctx.fill();
        }
        ctx.lineWidth = Math.max(0.8, size * 0.003);
        ctx.strokeStyle = 'rgba(235,241,252,.42)';
        for (const edge of [0, vSteps]) {
          ctx.beginPath();
          for (let i = 0; i <= uSteps; i++) {
            const p = vertices[i][edge];
            if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();
        }
        ctx.beginPath();
        for (let i = 0; i <= uSteps; i++) {
          const p = vertices[i][vSteps / 2];
          if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.lineWidth = Math.max(0.7, size * 0.002);
        ctx.strokeStyle = 'rgba(255,255,255,.15)';
        ctx.stroke();
      }
      let homeRevealRaf = null;
      function updateHomeScrollReveal() {
        if (homeRevealRaf !== null) return;
        homeRevealRaf = requestAnimationFrame(() => {
          homeRevealRaf = null;
          const track = document.getElementById('homeRevealTrack');
          if (!track) return;
          const travel = Math.max(1, track.offsetHeight - window.innerHeight);
          const scrollProgress = Math.max(0, Math.min(1, -track.getBoundingClientRect().top / travel));
          const reduceMotion = appState.motionLevel === 'off' || (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches && !document.body.classList.contains('motion-explicit-full'));
          const progress = reduceMotion ? 0 : scrollProgress;
          const smooth = value => { const t = Math.max(0, Math.min(1, value)); return t * t * (3 - 2 * t); };
          const turn = smooth(progress / 0.72);
          const settle = smooth((progress - 0.62) / 0.16);
          const overshoot = turn * (1 - settle);
          const grow = smooth((progress - 0.12) / 0.68);
          const absorb = smooth((progress - 0.82) / 0.17);
          const tileWhite = smooth(progress / 0.82);
          const panelIn = smooth((progress - 0.55) / 0.42);
          const panelGray = smooth((progress - 0.78) / 0.22);
          const split = smooth((progress - 0.68) / 0.32);
          const mobile = window.matchMedia('(max-width:900px)').matches;
          const peakScale = mobile ? 1.55 : 2.12;
          const panelBase = Math.max(120, Math.min(240, window.innerWidth * 0.42));
          const panelScale = Math.max(window.innerWidth, window.innerHeight) / panelBase * 1.45;
          const splitDistance = window.innerWidth * 0.58 * split;
          track.style.setProperty('--logo-scale', (0.9 + (peakScale - 0.9) * grow).toFixed(3));
          track.style.setProperty('--logo-opacity', (1 - 0.99 * absorb).toFixed(3));
          track.style.setProperty('--backdrop-shift', `${(-window.innerWidth * 0.05 * progress).toFixed(1)}px`);
          track.style.setProperty('--backdrop-scale', (0.9 + 0.15 * grow).toFixed(3));
          track.style.setProperty('--backdrop-opacity', (1 - split).toFixed(3));
          track.style.setProperty('--panel-scale', (0.12 + (panelScale - 0.12) * panelIn).toFixed(3));
          track.style.setProperty('--panel-opacity', (0.98 * panelIn).toFixed(3));
          track.style.setProperty('--panel-gray', `${(panelGray * 100).toFixed(1)}%`);
          track.style.setProperty('--panel-radius', `${(20 * (1 - panelIn)).toFixed(1)}px`);
          track.style.setProperty('--hero-chrome-opacity', (1 - smooth((progress - 0.90) / 0.10)).toFixed(3));
          track.style.setProperty('--split-opacity', (1 - split).toFixed(3));
          track.style.setProperty('--split-blur', `${(12 * split).toFixed(1)}px`);
          track.style.setProperty('--split-left-x', `${(-splitDistance).toFixed(1)}px`);
          track.style.setProperty('--split-right-x', `${splitDistance.toFixed(1)}px`);
          track.style.setProperty('--meta-opacity', (1 - split).toFixed(3));
          track.style.setProperty('--meta-shift', `${(10 * split).toFixed(1)}px`);
          track.style.setProperty('--title-opacity', '1');
          track.style.setProperty('--title-shift', '0px');
          const canvas = document.getElementById('homeMobiusCanvas');
          if (canvas) drawHomeMobius(canvas, progress, turn, overshoot, tileWhite);
        });
      }
      function bindHomeScrollReveal() {
        if (!window._homeRevealScrollBound) {
          window.addEventListener('scroll', updateHomeScrollReveal, { passive:true });
          window.addEventListener('resize', updateHomeScrollReveal, { passive:true });
          window._homeRevealScrollBound = true;
        }
        window._homePageObserver?.disconnect();
        const pages = Array.from(document.querySelectorAll('.home-scroll-page'));
        const systemReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches && !document.body.classList.contains('motion-explicit-full');
        const reduceSectionMotion = appState.motionLevel === 'off' || systemReduced;
        if (reduceSectionMotion || typeof IntersectionObserver !== 'function') {
          pages.forEach(page => page.classList.add('is-in-view'));
        } else {
          const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
              if (!entry.isIntersecting) return;
              entry.target.classList.add('is-in-view');
              observer.unobserve(entry.target);
            });
          }, { threshold:.12, rootMargin:'0px 0px -8% 0px' });
          window._homePageObserver = observer;
          pages.forEach(page => observer.observe(page));
        }
        updateHomeScrollReveal();
      }
      // ================= 更新日志（从首页抽出，独立视图） =================
      function renderChangelogPage() {
        const rows = CHANGELOG.map((log, i) => `
          <div class="flex gap-3 items-start">
            <div class="flex flex-col items-center">
              <div class="timeline-dot" style="background:${i===0?'var(--accent)':i===1?'var(--purple)':'var(--green)'}"></div>
              ${i<CHANGELOG.length-1?'<div class="timeline-line"></div>':''}
            </div>
            <div class="pb-4 min-w-0">
              <p class="font-medium text-sm">${log.date} · ${escapeHtml(log.version)}</p>
              <p class="text-xs text-secondary mt-1">${escapeHtml(log.content)}</p>
            </div>
          </div>`).join('');
        return `
        <div class="space-y-4">
          <div class="rise-item">
            <button class="btn-ghost text-sm press" onclick="window._back()">← 返回</button>
            <h2 class="text-xl font-semibold mt-2">更新日志</h2>
            <p class="text-sm text-secondary">共 ${CHANGELOG.length} 个版本</p>
          </div>
          <div class="card-elegant p-5 rise-item" style="animation-delay:60ms">${rows}</div>
        </div>`;
      }

      // ================= 题库主页 =================
      function renderSubjectPage() {
        const sub = appState.subjects[appState.currentSubjectId];
        if (!sub) { navigateTo('home'); return ''; }
        const cats = [
          { key:'single', name:'单选题', count:sub.questions?.single?.length||0 },
          { key:'multi', name:'多选题', count:sub.questions?.multi?.length||0 },
          { key:'judge', name:'判断题', count:sub.questions?.judge?.length||0 },
          { key:'fill', name:'填空题', count:sub.questions?.fill?.length||0 },
          { key:'short', name:'简答题', count:sub.questions?.short?.length||0 },
        ];
        const total = cats.reduce((s, c) => s + c.count, 0);
        const wrongTotal = totalWrongCount(appState.currentSubjectId);
        let catCards = '';
        cats.forEach((c, i) => {
          catCards += `<button type="button" class="card-elegant card-hover p-4 cursor-pointer rise-item w-full text-left" style="animation-delay:${80+i*50}ms" onclick="window._openModePicker('${c.key}')"><div class="flex justify-between items-center"><div><div class="font-semibold">${c.name}</div><p class="text-xs text-secondary">${c.count}题 · 选择作答方式</p></div><span class="tag-pill tag-${c.key}">${c.count}</span></div></button>`;
        });
        const savedHere = readStoredSession();
        const resumeHere = savedHere && savedHere.subjectId === appState.currentSubjectId && savedHere.progress ? savedHere : null;
        return `
        <div class="space-y-4">
          <div class="rise-item">
            <button class="btn-ghost text-sm" onclick="window._back()">← 返回</button>
            <h2 class="text-xl font-semibold mt-2">${escapeHtml(sub.name)}</h2>
          </div>
          <button type="button" class="card-elegant card-hover p-4 cursor-pointer rise-item w-full text-left" style="animation-delay:50ms;border-left:3px solid var(--purple)" onclick="window._openModePicker('comprehensive')">
            <div class="flex items-center gap-3">
              <span class="mode-opt-icon" style="background:color-mix(in srgb, var(--purple) 10%, transparent);color:var(--purple)">${iconSvg('target', 22)}</span>
              <div class="flex-1"><div class="font-semibold">综合测试</div><p class="text-xs text-secondary">全题型混合 · 共 ${total} 题</p></div>
              <span class="tag-pill tag-comprehensive">${total} 题</span>
            </div>
          </button>
          <button type="button" class="card-elegant card-hover p-4 cursor-pointer rise-item w-full text-left" style="animation-delay:60ms;border-left:3px solid var(--red)" onclick="window._openModePicker('wrong')">
            <div class="flex items-center gap-3">
              <span class="mode-opt-icon" style="background:color-mix(in srgb, var(--red) 10%, transparent);color:var(--red)">${iconSvg('bookmark', 22)}</span>
              <div class="flex-1"><div class="font-semibold">错题复习</div><p class="text-xs text-secondary">${wrongTotal>0?`共 ${wrongTotal} 道错题 · 答对自动移出`:'暂无错题 · 答错后自动收录'}</p></div>
              <span class="tag-pill tag-wrong">${wrongTotal}</span>
            </div>
          </button>
          ${resumeHere ? `<button type="button" class="card-elegant card-hover p-4 cursor-pointer rise-item w-full text-left" style="animation-delay:55ms;border-left:3px solid var(--accent)" onclick="window._resumeSession()">
            <div class="flex items-center gap-3">
              <span class="mode-opt-icon" style="background:color-mix(in srgb, var(--accent) 10%, transparent);color:var(--accent)">${iconSvg('refresh', 22)}</span>
              <div class="flex-1"><div class="font-semibold">继续上次练习</div><p class="text-xs text-secondary">${TYPE_NAMES[resumeHere.category]||resumeHere.category} · ${SESSION_MODE_NAMES[resumeHere.mode]||'顺序'}作答 · 停在第 ${resumeHere.index+1} 题</p></div>
              <span class="tag-pill tag-${resumeHere.category}">${resumeHere.progress}/${resumeHere.total}</span>
            </div>
          </button>` : ''}
          <div class="flex gap-2 flex-wrap rise-item" style="animation-delay:70ms">
            <button class="btn-ghost text-sm" onclick="window._browseSubject('${appState.currentSubjectId}')">浏览全部题目</button>
            <button class="btn-ghost text-sm" onclick="window._renameSubject('${appState.currentSubjectId}')">重命名</button>
            ${wrongTotal>0?`<button class="btn-ghost text-sm" style="color:var(--red)" onclick="window._clearWrongBook()">清空错题本</button>`:''}
            <button class="btn-ghost text-sm" style="color:var(--red)" onclick="window._deleteSubject('${appState.currentSubjectId}')">删除题库</button>
          </div>
          <div class="grid gap-3 sm:grid-cols-2">${catCards}</div>
        </div>`;
      }

      // ================= 浏览 =================
      function renderBrowsePage() {
        const sub = appState.subjects[appState.currentSubjectId];
        if (!sub) { navigateTo('home'); return ''; }
        let allQuestions = [];
        for (let [type, arr] of Object.entries(sub.questions)) {
          if (arr && arr.length) {
            arr.forEach((q, i) => allQuestions.push({ type, typeName: TYPE_NAMES[type] || type, index: i, question: q }));
          }
        }
        window._allBrowseQuestions = allQuestions;
        return `
        <div class="space-y-4">
          <div class="rise-item">
            <button class="btn-ghost text-sm" onclick="window._back()">← 返回</button>
            <h2 class="text-xl font-semibold mt-2">浏览题库：${escapeHtml(sub.name)}</h2>
          </div>
          <input type="text" class="input-elegant" id="searchInput" placeholder="搜索题目..." oninput="window._filterBrowse()">
          <div class="flex gap-2 flex-wrap">
            <button class="btn-ghost text-sm" id="pendingToggle" onclick="window._toggleBrowsePending()">只看待补答案</button>
          </div>
          <div id="browseList" class="space-y-3"></div>
        </div>`;
      }

      // ================= 练习页（顺序 / 乱序 / 看题 三模式） =================
      function renderExamPage() {
        const questions = appState.currentQuestions;
        if (!questions.length) { navigateTo('home'); return ''; }
        const total = questions.length;
        const answered = Object.keys(appState.answeredSet).length;
        const correct = Object.values(appState.answeredSet).filter(v=>v==='correct').length;
        const mode = appState.currentMode;
        const cat = appState.currentCategory;
        return `
        <div class="space-y-4">
          <div class="exam-bar">
            <div class="exam-bar-row flex items-center gap-2 flex-wrap">
              <button class="btn-ghost text-sm" onclick="window._back()">← 返回</button>
              <span class="tag-pill tag-${cat}">${TYPE_NAMES[cat]||cat}</span>
              <div class="seg" id="orderSeg" role="tablist" aria-label="作答模式">
                <span class="seg-ind" id="segInd" aria-hidden="true"></span>
                <button class="seg-btn ${mode==='order'?'active':''}" role="tab" aria-selected="${mode==='order'}" data-mode="order" onclick="window._setMode('order')">顺序</button>
                <button class="seg-btn ${mode==='shuffle'?'active':''}" role="tab" aria-selected="${mode==='shuffle'}" data-mode="shuffle" onclick="window._setMode('shuffle')">乱序</button>
                <button class="seg-btn ${mode==='view'?'active':''}" role="tab" aria-selected="${mode==='view'}" data-mode="view" onclick="window._setMode('view')">看题</button>
              </div>
              <button class="btn-ghost text-sm" id="answerCardBtn" onclick="window._openAnswerCard()">答题卡</button>
              <button class="btn-ghost text-sm" id="catalogBtn" onclick="window._openCatalog()" style="display:none">目录</button>
              <button class="btn-primary text-sm ml-auto" id="resultBtn" onclick="window._goToResult()" style="display:none">查看结果</button>
            </div>
            <div class="exam-meta">
              <div class="progress-line exam-progress"><div class="progress-line-fill" id="progressFill"></div></div>
              <div class="exam-stats">
                <span class="exam-stat" id="answeredCount" aria-live="polite">${answered}/${total}</span>
                <span class="exam-stat is-correct" id="correctCount" title="已答对">${correct}</span>
                <span class="exam-stat is-wrong" id="wrongCount" title="已答错">${Object.values(appState.answeredSet).filter(v=>v==='wrong').length}</span>
              </div>
            </div>
          </div>
          <div class="card-elegant p-4 sm:p-6" id="questionCard"><div id="questionInner"></div></div>
          <div class="exam-nav flex justify-between items-center gap-2">
            <button class="btn-ghost text-sm press" onclick="window._prevQuestion()" id="prevBtn">← 上一题</button>
            <div id="jumpBar" class="flex-1 flex gap-1 overflow-x-auto py-1"></div>
            <button class="btn-ghost text-sm press" onclick="window._nextQuestion()" id="nextBtn">下一题 →</button>
          </div>
          <p class="text-center text-xs text-secondary" id="qIndicator" aria-live="polite"></p>
        </div>`;
      }

      function startExam(subId, cat, mode, limit, opts = {}) {
        const sub = appState.subjects[subId];
        if (!sub) return;
        // 上次这道练习没做完：直接接着做（显式重来除外）
        if (!opts.forceNew) {
          const saved = readStoredSession();
          if (saved && saved.subjectId === subId && saved.category === cat && (saved.progress > 0 || saved.index > 0)) {
            resumeStoredSession(saved);
            showToast(`已恢复上次练习进度：${saved.progress}/${saved.total} 题`, 'success');
            navigateTo('exam');
            return;
          }
        }
        let items = [];
        if (cat === 'comprehensive') {
          for (const t of ['single','multi','judge','fill','short']) {
            for (const q of (sub.questions[t] || [])) items.push(Object.assign({}, q, { _type: t }));
          }
        } else if (cat === 'wrong') {
          const wb = appState.wrongBook && appState.wrongBook[subId];
          if (!wb || !totalWrongCount(subId)) { showToast('错题本是空的，完成练习后会自动收录错题','error'); return; }
          for (const t of ['single','multi','judge','fill','short']) {
            for (const q of (wb[t] || [])) items.push(Object.assign({}, q, { _type: t }));
          }
        } else {
          for (const q of (sub.questions[cat] || [])) items.push(Object.assign({}, q, { _type: cat }));
        }
        if (mode !== 'view') {
          const before = items.length;
          items = items.filter(q => !questionNeedsReview(q._type, q));
          if (before !== items.length) showToast(`${before - items.length} 道答案待核对的题目已跳过，请修正后再练习`,'info');
        }
        if (!items.length) return showToast('该分类暂无题目','error');
        appState.currentSubjectId = subId;
        appState.currentCategory = cat;
        // 题池取样三选一：
        //  1) 自选题目（opts.customItems）：只用勾选的题，不打乱；
        //  2) 顺序 + 题量：按游标从上次结束处继续，走完一圈回环（分组顺下去）；
        //  3) 其余：全量，或乱序后取前 N。
        const wanted = Number(limit) > 0 ? Math.floor(Number(limit)) : 0;
        const custom = Array.isArray(opts.customItems) && opts.customItems.length ? opts.customItems : null;
        let pool;
        if (custom) {
          pool = custom.slice();
          appState._group = null;
          appState._custom = { size: pool.length, total: items.length };
          showToast(`本次练习自选 ${pool.length} 题（本类共 ${items.length} 题）`, 'info');
        } else if (wanted && wanted < items.length && mode === 'order') {
          const start = opts.groupStart != null ? Number(opts.groupStart) : readGroupStart(subId, cat);
          const step = Math.min(wanted, items.length);
          const size = opts.groupSize != null ? Math.min(step, Math.max(1, Math.floor(Number(opts.groupSize) || step))) : step;
          pool = circularSlice(items, start, size);
          const from = ((Math.floor(Number(start) || 0) % items.length) + items.length) % items.length;
          appState._group = { start: from, size: pool.length, total: items.length, step };
          appState._custom = null;
          showToast(`本组 ${pool.length} 题（第 ${from + 1}–${((from + pool.length - 1) % items.length) + 1} 题 · 本类共 ${items.length} 题）`, 'info');
        } else if (wanted && wanted < items.length) {
          pool = shuffleArr(items).slice(0, wanted);
          appState._group = null;
          appState._custom = null;
          showToast(`本次练习 ${pool.length} 题（本类共 ${items.length} 题）`, 'info');
        } else {
          pool = items;
          appState._group = null;
          appState._custom = null;
        }
        appState._originalOrder = pool;
        appState.currentQuestions = mode === 'shuffle' ? shuffleArr(pool) : pool.slice();
        appState.currentMode = mode;
        appState._sessionStartMode = mode;
        appState._lastAnswerMode = mode === 'view' ? 'order' : mode;
        appState.currentIndex = 0;
        appState.answeredSet = {};
        appState.userAnswers = {};
        appState.multiTempSelections = [];
        appState.examStartTime = Date.now();
        appState.lastResult = null;
        navigateTo('exam');
      }

      function updateExamUI(opts = {}) {
        const questions = appState.currentQuestions;
        if (!questions.length) return;
        const idx = appState.currentIndex;
        const qData = questions[idx];
        const cat = qData._type || appState.currentCategory;
        const isView = appState.currentMode === 'view';
        const key = `exam-${idx}`;
        const hasAnswered = appState.answeredSet[key] !== undefined;
        const inner = document.getElementById('questionInner');
        if (!inner) return;
        appState.multiTempSelections = Array.isArray(appState.userAnswers[key]) ? [...appState.userAnswers[key]] : [];
        inner.innerHTML = renderQuestionInner(qData, cat, key, hasAnswered, isView);
        if (!hasAnswered && !isView) {
          const draft = inner.querySelector('#fillInput, #shortInput');
          if (draft) draft.value = appState.userAnswers[key] || '';
        }
        // 切题方向动画：整块题目卡按方向滑入
        const dir = opts.direction || appState._qDirection || 'right';
        const card = document.getElementById('questionCard');
        if (card && appState.motionLevel !== 'off') {
          card.classList.remove('swap-in-right', 'swap-in-left');
          void card.offsetWidth; // 强制重排，让动画能重复播放
          card.classList.add(dir === 'left' ? 'swap-in-left' : 'swap-in-right');
          card.addEventListener('animationend', () => {
            card.classList.remove('swap-in-right', 'swap-in-left');
          }, { once: true });
        }
        updateHeaderStats();
        updatePagination();
        refreshSeg();
        const pf = document.getElementById('progressFill');
        if (pf) {
          const ratio = questions.length ? Object.keys(appState.answeredSet).length / questions.length : 0;
          pf.style.transform = `scaleX(${ratio})`;
        }
        const qi = document.getElementById('qIndicator');
        if (qi) qi.innerHTML = `第 ${idx+1} / ${questions.length} 题${isView?' · 看题模式':''}<span class="kbd-only"> · 键盘 ← → 切题，数字键跳题</span><span class="touch-only"> · 左右滑动切题</span>`;
        const pb = document.getElementById('prevBtn');
        const nb = document.getElementById('nextBtn');
        if (pb) { pb.disabled = idx <= 0; pb.style.opacity = idx <= 0 ? '.4' : '1'; }
        if (nb) { nb.style.opacity = idx >= questions.length-1 ? '.4' : '1'; }
        const rb = document.getElementById('resultBtn');
        if (rb) {
          const answerStates = Object.values(appState.answeredSet);
          const allDone = questions.length > 0 && answerStates.length === questions.length && answerStates.every(v => v === 'correct' || v === 'wrong');
          rb.style.display = (allDone && !isView) ? '' : 'none';
        }
        const cb = document.getElementById('catalogBtn');
        if (cb) cb.style.display = isView ? '' : 'none';
        // 焦点管理：切换题目后把焦点交回题目标题，键盘/读屏用户不会迷失
        if (opts.focus !== false) {
          const h = inner.querySelector('[data-question-title]');
          if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
        }
        scheduleSessionSave();
      }

      // 只渲染题目区（供 updateExamUI 与后续局部刷新复用）
      function renderQuestionInner(qData, cat, key, hasAnswered, isView) {
        let html = `<p class="text-xs text-secondary mb-2">第 ${appState.currentIndex+1} / ${appState.currentQuestions.length} 题</p>`
                 + `<h3 class="text-lg font-medium mb-4" data-question-title>${escapeHtml(qData.q)}</h3>`;
        if (questionNeedsReview(cat, qData)) return html + '<p class="text-sm" style="color:var(--orange-text)">答案待核对，暂不能参与评分。请在导入预览中修正答案。</p>';
        const optKey = i => `<span class="opt-key">${String.fromCharCode(65+i)}</span>`;
        if (cat === 'single') {
          for (let i=0;i<qData.opts.length;i++) {
            let cls = 'option-elegant';
            if (isView) { cls += ' disabled'; if (i===qData.ans) cls += ' correct-flash'; }
            else {
              if (hasAnswered) cls += ' disabled';
              if (hasAnswered && i===qData.ans) cls += ' correct-flash';
              if (hasAnswered && appState.userAnswers[key]===i && i!==qData.ans) cls += ' wrong-shake';
              if (!hasAnswered && appState.userAnswers[key]===i) cls += ' selected';
            }
            html += `<button class="${cls} mb-2" aria-pressed="${appState.userAnswers[key]===i}"${hasAnswered||isView?' disabled aria-disabled="true"':''} onclick="window._selectSingle(${i},'${key}',${Number(qData.ans)||0})">${optKey(i)}<span class="flex-1 text-left">${escapeHtml(qData.opts[i])}</span>${(hasAnswered||isView)&&i===qData.ans?'<span style="color:var(--green-text)">✓</span>':''}</button>`;
          }
          if (hasAnswered || isView) html += `<div class="mt-3 p-3 rounded-xl text-sm" style="background:color-mix(in srgb, var(--green) 12%, transparent);color:var(--green-text)">正确答案：${String.fromCharCode(65+Number(qData.ans)||0)}. ${escapeHtml(qData.opts[qData.ans])}</div>`;
        } else if (cat === 'multi') {
          const correctAns = (qData.ans || []).map(Number);
          const userSel = appState.userAnswers[key] || [];
          for (let i=0;i<qData.opts.length;i++) {
            let cls = 'option-elegant';
            if (isView) { cls += ' disabled'; if (correctAns.includes(i)) cls += ' correct-flash'; }
            else {
              if (hasAnswered) cls += ' disabled';
              if (hasAnswered && correctAns.includes(i)) cls += ' correct-flash';
              if (hasAnswered && userSel.includes(i) && !correctAns.includes(i)) cls += ' wrong-shake';
              if (!hasAnswered && userSel.includes(i)) cls += ' selected';
            }
            html += `<button class="${cls} mb-2" aria-pressed="${userSel.includes(i)}"${hasAnswered||isView?' disabled aria-disabled="true"':''} onclick="window._toggleMulti(${i},'${key}')">${optKey(i)}<span class="flex-1 text-left">${escapeHtml(qData.opts[i])}</span></button>`;
          }
          if (!hasAnswered && !isView) html += `<button class="btn-primary w-full mt-2" onclick="window._submitMulti('${key}',[${correctAns.join(',')}])">提交答案</button>`;
          if (hasAnswered || isView) {
            const corrLabels = correctAns.map(i=>String.fromCharCode(65+i)).join(' ');
            html += `<div class="mt-3 p-3 rounded-xl text-sm" style="background:color-mix(in srgb, var(--green) 12%, transparent);color:var(--green-text)">正确答案：${corrLabels}</div>`;
          }
        } else if (cat === 'judge') {
          const labels = ['正确','错误'];
          [true,false].forEach((val,i) => {
            let cls = 'option-elegant';
            if (isView) { cls += ' disabled'; if (val===qData.ans) cls += ' correct-flash'; }
            else {
              if (hasAnswered) cls += ' disabled';
              if (hasAnswered && val===qData.ans) cls += ' correct-flash';
              if (hasAnswered && appState.userAnswers[key]===val && val!==qData.ans) cls += ' wrong-shake';
              if (!hasAnswered && appState.userAnswers[key]===val) cls += ' selected';
            }
            html += `<button class="${cls} mb-2" aria-pressed="${appState.userAnswers[key]===val}"${hasAnswered||isView?' disabled aria-disabled="true"':''} onclick="window._selectJudge(${val},'${key}',${qData.ans===true})"><span class="flex-1 text-center">${labels[i]}</span></button>`;
          });
          if (hasAnswered || isView) html += `<div class="mt-3 p-3 rounded-xl text-sm" style="background:color-mix(in srgb, var(--green) 12%, transparent);color:var(--green-text)">正确答案：${qData.ans?'正确':'错误'}</div>`;
        } else if (cat === 'fill') {
          if (hasAnswered || isView) {
            html += `<p>你的答案：<strong>${escapeHtml(appState.userAnswers[key]||'(未填写)')}</strong></p><div class="mt-2 p-3 rounded-xl text-sm" style="background:color-mix(in srgb, var(--green) 12%, transparent);color:var(--green-text)">正确答案：${escapeHtml(fillAnswersText(qData.ans))}</div>`;
          } else {
            html += `<input class="input-elegant" id="fillInput" placeholder="请输入答案" oninput="window._saveDraft('${key}',this.value)"><button class="btn-primary w-full mt-3" onclick="window._submitFill('${key}')">提交答案</button>`;
          }
        } else if (cat === 'short') {
          if (hasAnswered || isView) {
            html += `<p>你的回答：</p><p class="p-3 rounded-xl" style="background:var(--fill-quiet)">${escapeHtml(appState.userAnswers[key]||'(未填写)')}</p><div class="p-3 rounded-xl text-sm" style="background:color-mix(in srgb, var(--green) 12%, transparent);color:var(--green-text)">参考答案：${escapeHtml(qData.a)}</div>`;
            if (appState.answeredSet[key] === 'pending' && !isView) {
              html += `<div class="flex gap-2 mt-3"><button class="btn-primary" onclick="window._selfGradeShort('${key}',true)">我答对了</button><button class="btn-ghost" onclick="window._selfGradeShort('${key}',false)">我答错了</button></div>`;
            }
          } else {
            html += `<textarea class="input-elegant" id="shortInput" oninput="window._saveDraft('${key}',this.value)"></textarea><button class="btn-primary w-full mt-3" onclick="window._submitShort('${key}')">提交回答</button>`;
          }
        }
        return html;
      }

      function refreshSeg() {
        const m = appState.currentMode;
        const seg = document.getElementById('orderSeg');
        if (!seg) return;
        const btns = Array.from(seg.querySelectorAll('.seg-btn'));
        btns.forEach(b => {
          const on = b.dataset.mode === m;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', String(on));
        });
        const ind = document.getElementById('segInd');
        const active = btns.find(b => b.dataset.mode === m);
        if (!ind || !active) return;
        // 指示器位置用 transform + width，两个属性都在 Task 4 声明了过渡
        const segRect = seg.getBoundingClientRect();
        const r = active.getBoundingClientRect();
        ind.style.width = r.width + 'px';
        ind.style.transform = `translateX(${r.left - segRect.left}px)`;
      }

      function updateHeaderStats() {
        const total = appState.currentQuestions.length;
        const answered = Object.keys(appState.answeredSet).length;
        const correct = Object.values(appState.answeredSet).filter(v => v === 'correct').length;
        const wrong = Object.values(appState.answeredSet).filter(v => v === 'wrong').length;
        const ac = document.getElementById('answeredCount');
        const cc = document.getElementById('correctCount');
        const wc = document.getElementById('wrongCount');
        if (ac) ac.textContent = `${answered}/${total}`;
        if (cc) cc.textContent = correct;
        if (wc) wc.textContent = wrong;
      }

      function fillAnswersText(ans) {
        const arr = Array.isArray(ans) ? ans : String(ans == null ? '' : ans).split('|');
        return arr.map(s => String(s).trim()).filter(Boolean).join(' 或 ') || '（未提供）';
      }
      function normalizeFillValue(s) {
        return String(s == null ? '' : s).trim().replace(/\s+/g, '').toLowerCase().replace(/[。；;，,：:！!？?]$/, '');
      }

      function updatePagination() {
        const total = appState.currentQuestions.length;
        const idx = appState.currentIndex;
        const container = document.getElementById('jumpBar') || document.getElementById('paginationDots');
        if (!container) return;
        let html = '';
        for (let i=0; i<total; i++) {
          const key = `exam-${i}`;
          const st = appState.answeredSet[key];
          let cls = 'jump-dot';
          if (st === 'correct') cls += ' ok';
          else if (st === 'wrong') cls += ' bad';
          if (i === idx) cls += ' cur';
          html += `<button class="${cls}" onclick="window._goToQ(${i})" aria-label="第 ${i+1} 题" title="第 ${i+1} 题">${i+1}</button>`;
        }
        container.innerHTML = html;
        container.classList.toggle('is-overflow', container.scrollWidth > container.clientWidth + 1);
        const cur = container.querySelector('.jump-dot.cur');
        if (cur && typeof cur.scrollIntoView === 'function') {
          cur.scrollIntoView({ inline: 'center', block: 'nearest', behavior: appState.motionLevel === 'off' ? 'auto' : 'smooth' });
        }
      }

      function computeResult() {
        const vals = Object.values(appState.answeredSet);
        if (vals.length !== appState.currentQuestions.length || vals.some(v => v === 'pending')) {
          showToast('请完成全部题目，并对简答题完成自评','error');
          return false;
        }
        const correct = vals.filter(v => v === 'correct').length;
        const wrong = vals.filter(v => v !== 'correct').length;
        const seconds = Math.max(1, Math.round((Date.now() - (appState.examStartTime || Date.now())) / 1000));
        const total = appState.currentQuestions.length;
        const acc = total ? Math.round(correct / total * 100) : 0;
        appState.lastResult = { total, correct, wrong, seconds };
        // 记录正确率趋势
        const d = new Date();
        const date = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        appState.stats = appState.stats || [];
        appState.stats.push({
          t: d.getTime(), date, acc, total, correct, wrong,
          subjectId: appState.currentSubjectId,
          subjectName: (appState.subjects[appState.currentSubjectId] || {}).name || '',
          category: appState.currentCategory,
        });
        if (appState.stats.length > 200) appState.stats = appState.stats.slice(-200);
        saveData();
        clearStoredSession();
        return true;
      }

      // ================= 作答报告 =================
      function renderResultPage() {
        const r = appState.lastResult || { total: 0, correct: 0, wrong: 0, seconds: 0 };
        const acc = r.total ? Math.round(r.correct / r.total * 100) : 0;
        const C = 2 * Math.PI * 52;
        const ringColor = acc >= 80 ? 'var(--green)' : acc >= 60 ? 'var(--accent)' : 'var(--red)';
        const grade = acc >= 90 ? '优秀' : acc >= 75 ? '良好' : acc >= 60 ? '及格' : '需加强';
        return `
        <div class="space-y-4">
          <div class="rise-item">
            <button class="btn-ghost text-sm" onclick="window._back()">← 返回题库</button>
            <h2 class="text-xl font-semibold mt-2">${TYPE_NAMES[appState.currentCategory]||'练习'} · 作答报告</h2>
          </div>
          <div class="card-elegant p-6 text-center rise-item" style="animation-delay:60ms">
            <span class="tag-pill" style="margin-bottom:12px">${grade}</span>
            <div class="relative inline-block mt-3" style="width:172px;height:172px">
              <svg class="ring-svg" width="172" height="172" viewBox="0 0 160 160" aria-hidden="true">
                <circle class="ring-bg" cx="80" cy="80" r="52" fill="none" stroke-width="12"/>
                <circle id="resultRing" cx="80" cy="80" r="52" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" style="stroke:${ringColor};filter:drop-shadow(0 0 10px color-mix(in srgb, ${ringColor} 45%, transparent))"/>
              </svg>
              <div class="absolute inset-0 flex flex-col items-center justify-center">
                <span class="text-4xl font-bold num" id="resultAcc" style="font-family:var(--font-num);letter-spacing:-0.04em">0%</span>
                <span class="text-xs text-secondary mt-1">正确率</span>
              </div>
            </div>
            <div class="grid grid-cols-3 gap-2 mt-6">
              <div class="stat-tile"><div class="stat-value">${r.total}</div><div class="stat-label">总题数</div></div>
              <div class="stat-tile"><div class="stat-value" style="color:var(--green-text)">${r.correct}</div><div class="stat-label">答对</div></div>
              <div class="stat-tile"><div class="stat-value" style="color:var(--red)">${r.wrong}</div><div class="stat-label">答错</div></div>
            </div>
            <p class="text-sm text-secondary mt-4">用时 ${fmtTime(r.seconds)}</p>
            ${r.wrong?`<p class="text-xs text-secondary mt-2">答错的 ${r.wrong} 题已自动存入错题本，可在题库页随时复习</p>`:''}
            ${appState._group ? `<div class="group-bar">
              <span class="group-bar-label">${groupRangeLabel(appState._group.start, appState._group.size, appState._group.total)} · 本组 ${appState._group.size} 题</span>
              <div class="group-actions">
                <button class="btn-primary text-sm press" onclick="window._groupNext()">下一组</button>
                <button class="btn-ghost text-sm press" onclick="window._groupRedo()">重做本组</button>
              </div>
            </div>` : ''}
            ${appState._custom ? `<div class="group-bar">
              <span class="group-bar-label">自选 ${appState._custom.size} 题</span>
              <div class="group-actions"><button class="btn-ghost text-sm press" onclick="window._customRepick()">重新选题目</button></div>
            </div>` : ''}
            <div class="result-actions">
              ${r.wrong ? `<button class="btn-primary press" onclick="window._redoWrong()">重练错题（${r.wrong}）</button>` : '<button class="btn-primary" disabled>全部答对</button>'}
              <button class="btn-ghost press" onclick="window._restartExam()">再来一遍</button>
              <button class="btn-ghost press" onclick="window._back()">返回题库</button>
            </div>
          </div>
        </div>`;
      }

      // 分组/自选练习交卷后的追问：重做这一组，还是下一组
      function groupRangeLabel(start, size, total) {
        const from = ((start % total) + total) % total;
        const to = (from + size - 1) % total;
        return from <= to ? `第 ${from + 1}–${to + 1} 题` : `第 ${from + 1} 题起 · 绕回第 ${to + 1} 题`;
      }
      function showGroupDoneModal() {
        const g = appState._group;
        const c = appState._custom;
        if (!g && !c) return;
        const catName = TYPE_NAMES[appState.currentCategory] || '练习';
        let title, sub, primaryBtn, secondaryBtn;
        if (g) {
          const step = g.step || g.size;
          const nextStart = nextGroupStart(g.start, step, g.total);
          title = '这一组做完了';
          sub = `${groupRangeLabel(g.start, g.size, g.total)} · ${g.size} 题（${catName}共 ${g.total} 题）`;
          primaryBtn = `<button class="btn-primary press" onclick="window._groupNext()">下一组 · ${groupRangeLabel(nextStart, step, g.total)}</button>`;
          secondaryBtn = `<button class="btn-ghost press" onclick="window._groupRedo()">重做这一组</button>`;
        } else {
          title = '自选题目做完了';
          sub = `本次自选 ${c.size} 题（${catName}共 ${c.total} 题）`;
          primaryBtn = `<button class="btn-primary press" onclick="window._customRepick()">重新选题目</button>`;
          secondaryBtn = `<button class="btn-ghost press" onclick="window._customRedo()">再做一次这批</button>`;
        }
        openModal(`
          <div class="p-5 sm:p-6 space-y-3 text-center">
            <span class="mode-opt-icon" style="background:color-mix(in srgb, var(--green) 12%, transparent);color:var(--green-text);margin:0 auto 8px">${iconSvg('check', 24)}</span>
            <h3 class="text-lg font-semibold">${title}</h3>
            <p class="text-sm text-secondary">${sub}</p>
            <div style="display:flex;flex-direction:column;gap:8px;padding-top:4px">
              ${primaryBtn}
              ${secondaryBtn}
            </div>
            <button class="btn-ghost w-full text-sm" onclick="window._closeModal()">先看看报告</button>
          </div>`);
      }

      // 数字滚动：用 easeOutExpo 而非线性步进，且写等宽数字不抖
      function countUp(el, target, dur = 900) {
        if (!el) return;
        if (appState.motionLevel === 'off') { el.textContent = target + '%'; return; }
        const t0 = performance.now();
        const tick = (now) => {
          const p = Math.min(1, (now - t0) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(target * eased) + '%';
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }

      function animateResult() {
        const r = appState.lastResult || { total: 0, correct: 0 };
        const acc = r.total ? Math.round(r.correct / r.total * 100) : 0;
        const C = 2 * Math.PI * 52;
        const ring = document.getElementById('resultRing');
        const accEl = document.getElementById('resultAcc');
        requestAnimationFrame(() => {
          if (ring) ring.style.strokeDashoffset = C * (1 - acc / 100);
          countUp(accEl, acc);
        });
        if (acc === 100) burstConfetti();
      }

      // 中心爆发粒子（取代旧版从顶部飘落 5.2 秒的方片）
      function burstConfetti() {
        if (appState.motionLevel === 'off') return;
        const colors = ['#0071e3','#34c759','#ff9500','#af52de','#ffcc00','#30d158'];
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight * 0.42;
        const N = 44;
        for (let i = 0; i < N; i++) {
          const el = document.createElement('div');
          el.className = 'confetti';
          const angle = (Math.PI * 2 * i) / N + (Math.random() - 0.5) * 0.5;
          const dist = 130 + Math.random() * 260;
          const size = 5 + Math.random() * 7;
          el.style.left = cx + 'px';
          el.style.top = cy + 'px';
          el.style.width = size + 'px';
          el.style.height = size + 'px';
          el.style.background = colors[i % colors.length];
          el.style.boxShadow = `0 0 12px ${colors[i % colors.length]}66`;
          el.style.setProperty('--bx', Math.cos(angle) * dist + 'px');
          el.style.setProperty('--by', (Math.sin(angle) * dist + 120) + 'px');
          el.style.setProperty('--bs', (0.3 + Math.random() * 0.5).toFixed(2));
          el.style.setProperty('--br', (Math.random() * 360 - 180) + 'deg');
          el.style.setProperty('--burst-dur', (900 + Math.random() * 700) + 'ms');
          document.body.appendChild(el);
          setTimeout(() => el.remove(), 1900);
        }
      }

      // ================= 上传页 =================
      function renderUploadPage() {
        const subjectsOptions = Object.entries(appState.subjects).map(([id,sub])=>`<option value="${id}">${escapeHtml(sub.name)}</option>`).join('');
        const cfg = appState.aiConfig || defaultAiConfig();
        const preset = providerOf(cfg);
        return `
        <div class="space-y-4">
          <div class="rise-item">
            <button class="btn-ghost text-sm" onclick="window._back()">← 返回</button>
            <h2 class="text-xl font-semibold mt-2">上传题库</h2>
            <p class="text-sm text-secondary">支持 .docx .xlsx .xls .pdf .txt .csv（旧版 .doc 请先另存为 .docx）</p>
          </div>
          <div class="card-elegant p-4 rise-item" style="animation-delay:40ms;background:color-mix(in srgb, #ff9500 10%, var(--card-bg));border:0.5px solid color-mix(in srgb, #ff9500 26%, transparent)">
            <p class="text-sm" style="color:#c2740a">温馨提示：AI 识别可能存在偏差，导入后请核对题目准确性。</p>
          </div>
          <div class="card-elegant p-4 rise-item" style="animation-delay:60ms">
            <div class="flex items-center gap-3">
              <span class="provider-logo" id="aiSummaryLogo">${providerLogoHtml(preset, 20)}</span>
              <div class="flex-1 min-w-0">
                <div class="text-sm font-semibold truncate" id="aiSummaryLabel">${escapeHtml(cfg.displayName || cfg.model || '未配置模型')}</div>
                <div class="text-xs text-secondary truncate" id="aiSummarySub">${escapeHtml(cfg.name)} · ${escapeHtml(cfg.model)}${cfg.apiKey ? ' · 已配置 Key' : ' · 未配置 Key'}</div>
              </div>
              <button class="btn-ghost text-sm" onclick="window._openAiModal()">更改设置</button>
            </div>
            <div class="flex gap-2 mt-3 flex-wrap items-center">
              <label class="text-sm cursor-pointer"><input type="radio" name="recognitionMode" value="ai" checked onchange="window._setRecognitionMode('ai')"> AI识别</label>
              <label class="text-sm cursor-pointer"><input type="radio" name="recognitionMode" value="local" onchange="window._setRecognitionMode('local')"> 本地识别</label>
              <a class="text-sm" style="color:var(--accent);text-decoration:none" href="${TUTORIAL_URL}" target="_blank" rel="noopener">新手？查看接入教程</a>
            </div>
          </div>
          <div class="card-elegant p-6 rise-item" style="animation-delay:80ms">
            <label class="upload-zone" id="uploadZone" for="fileInput">
              <span style="color:var(--accent);display:inline-flex">${iconSvg('upload', 30)}</span>
              <p class="mt-2 font-medium">点击选择文件或拖拽到此处</p>
              <p class="text-xs text-secondary mt-1">手机端点击即可直接选择文件</p>
            </label>
            <input type="file" id="fileInput" accept=".docx,.xlsx,.xls,.pdf,.txt,.csv" multiple class="vh" onchange="window._handleFileUpload(event)">
            <div id="uploadStatus" class="mt-3 text-sm font-medium" style="color:var(--accent)" aria-live="polite"></div>
            <div id="uploadProgress" style="display:none" class="mt-2">
              <div class="progress-line"><div class="progress-line-fill" id="uploadProgressFill" style="transform:scaleX(0)"></div></div>
            </div>
          </div>
          <div class="card-elegant p-4 rise-item" style="animation-delay:100ms">
            <h3 class="font-semibold mb-2">粘贴纯文本内容</h3>
            <textarea class="input-elegant" id="pasteTextarea" placeholder="在此粘贴题目文本..."></textarea>
            <button class="btn-ghost text-sm mt-2" onclick="window._parsePastedText()">识别粘贴文本</button>
          </div>
          <div class="card-elegant p-4 rise-item" style="animation-delay:120ms">
            <h3 class="font-semibold mb-2">题库名称</h3>
            <input class="input-elegant" id="subjectNameInput" placeholder="请输入题库名称（留空自动生成）">
            <select class="input-elegant mt-2" id="existingSubjectSelect"><option value="">创建新题库</option>${subjectsOptions}</select>
            <button class="btn-primary w-full mt-3" id="processUploadBtn" onclick="window._processUploadedFile()" disabled>开始识别并导入</button>
            <button class="btn-ghost w-full mt-2" id="cancelRecognitionBtn" onclick="window._cancelRecognition()" style="display:none">取消识别</button>
          </div>
          <div class="card-elegant p-4 rise-item" style="animation-delay:140ms;display:none" id="previewArea">
            <div class="flex justify-between"><h3 class="font-semibold">识别预览</h3><button class="btn-ghost text-sm" onclick="window._showDetailPreview()">查看/编辑详情</button></div>
            <div id="previewContent" class="text-sm mt-2"></div>
          </div>
          <div id="detailEditor" style="display:none;"></div>
        </div>`;
      }

      function updateAiSummary() {
        const cfg = appState.aiConfig || defaultAiConfig();
        const l = document.getElementById('aiSummaryLabel');
        const s = document.getElementById('aiSummarySub');
        const logo = document.getElementById('aiSummaryLogo');
        if (l) l.textContent = cfg.displayName || cfg.model || '未配置模型';
        if (s) s.textContent = cfg.name + ' · ' + cfg.model + (cfg.apiKey ? ' · 已配置 Key' : ' · 未配置 Key');
        if (logo) logo.innerHTML = providerLogoHtml(providerOf(cfg), 20);
      }

      // ================= AI 配置弹窗 =================
      function aiModalHtml() {
        const cfg = window._modalCfg;
        const chips = PROVIDER_PRESETS.map(p => `
          <button type="button" class="provider-chip ${cfg.providerId===p.id?'active':''}" style="--bc:${p.color}" onclick="window._pickProvider('${p.id}')">
            <span class="provider-logo">${providerLogoHtml(p, 18)}</span>${escapeHtml(p.name)}
          </button>`).join('');
        const customField = cfg.providerId === 'custom' ? `
          <div><label class="field-label">供应商名称</label><input class="input-elegant" id="aiNameInput" placeholder="例如：我的中转站" value="${escapeHtml(cfg.name)}"></div>` : '';
        const cur = PROVIDER_PRESETS.find(x => x.id === cfg.providerId);
        const registerRow = (cur && cur.registerUrl)
          ? `<a class="btn-ghost text-sm" href="${cur.registerUrl}" target="_blank" rel="noopener">在哪注册${escapeHtml(cur.name)}的 API？</a>` : '';
        const regList = PROVIDER_PRESETS.filter(p => p.registerUrl).map(p =>
          `<div>· <a href="${p.registerUrl}" target="_blank" rel="noopener" style="color:var(--accent)">${escapeHtml(p.name)}</a>（${escapeHtml(p.registerUrl)}）</div>`).join('');
        return `
        <div class="p-5 sm:p-6 space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-semibold">AI 模型配置</h3>
            <button class="btn-ghost text-sm" onclick="window._closeModal()">关闭</button>
          </div>
          <div>
            <label class="field-label">选择供应商</label>
            <div class="flex flex-wrap gap-2">${chips}</div>
          </div>
          ${customField}
          <div class="grid gap-3 sm:grid-cols-2">
            <div>
              <label class="field-label">API Key</label>
              <div style="position:relative">
                <input class="input-elegant" id="aiKeyInput" type="password" placeholder="sk-..." value="${escapeHtml(cfg.apiKey || '')}">
                <button type="button" class="input-eye" aria-label="显示或隐藏 API Key" onclick="window._toggleKeyVis(this)">${iconSvg('eye', 16)}</button>
              </div>
              <label class="text-xs text-secondary mt-2" style="display:flex;gap:6px;align-items:center"><input id="rememberAiKey" type="checkbox" ${cfg.rememberKey?'checked':''}> 在此浏览器中记住 API Key</label>
            </div>
            <div>
              <label class="field-label">API 地址（${protocolOf(cfg) === 'anthropic' ? 'Claude 协议 · 自动补 /messages' : 'OpenAI 兼容'}）</label>
              <input class="input-elegant" id="aiUrlInput" placeholder="https://api.xxx.com/v1" value="${escapeHtml(cfg.baseUrl)}">
            </div>
          </div>
          <div>
            <label class="field-label">模型名称</label>
            <div class="flex gap-2">
              <div class="select-wrap flex-1">
                <input class="input-elegant" id="aiModelInput" placeholder="输入或选择模型" value="${escapeHtml(cfg.model)}" onfocus="window._openModelList()" oninput="window._renderModelList()" autocomplete="off">
                <div class="dropdown-panel" id="aiModelList" style="display:none">
                  <div id="aiModelItems" style="max-height:200px;overflow-y:auto"></div>
                  <p class="text-xs" id="modelFetchNote" style="color:var(--red);margin-top:4px"></p>
                  <button type="button" class="btn-ghost text-sm w-full mt-2" id="fetchModelsBtn" onclick="window._fetchModels()">获取供应商可用模型</button>
                </div>
              </div>
              <button type="button" class="btn-ghost flex-none" aria-label="获取可用模型" title="获取可用模型" onclick="window._fetchModels()">${iconSvg('refresh', 16)}</button>
            </div>
            <p class="text-xs text-secondary mt-1">可手动输入模型名，或点击「获取供应商可用模型」联网拉取当前可用列表。</p>
          </div>
          <div>
            <label class="field-label">模型显示名称（可选）</label>
            <input class="input-elegant" id="aiDisplayInput" placeholder="留空使用模型名" value="${escapeHtml(cfg.displayName || '')}">
          </div>
          <details class="text-xs text-secondary"><summary class="cursor-pointer">高级：反向代理地址（选填，遇到 CORS 失败时使用）</summary><input class="input-elegant mt-2" id="aiProxyInput" placeholder="https://your-proxy.example.com/v1（OpenAI兼容路径）" value="${escapeHtml(cfg.proxyUrl || '')}"></details>
          <div class="flex flex-wrap gap-2">
            <a class="btn-ghost text-sm" href="${TUTORIAL_URL}" target="_blank" rel="noopener">我不会接入 API · 教学视频</a>
            ${registerRow}
            <button type="button" class="btn-ghost text-sm" onclick="window._toggleRegList()">全部供应商注册入口</button>
          </div>
          <div id="regList" style="display:none;background:var(--border-light)" class="text-xs text-secondary space-y-1 p-3 rounded-xl">
            ${regList || '<p>所选供应商暂无注册入口，可自定义。</p>'}
          </div>
          <p class="text-xs text-secondary">密钥会直接发送给你选择的供应商或反向代理；仅在勾选上方选项时长期保存在当前浏览器中。</p>
          <div class="flex gap-2 pt-1">
            <button class="btn-primary flex-1" onclick="window._saveAiConfigModal()">保存配置</button>
            <button class="btn-ghost" onclick="window._closeModal()">取消</button>
          </div>
        </div>`;
      }

      function readModalFields() {
        const get = id => document.getElementById(id)?.value?.trim() || '';
        const providerId = window._modalCfg.providerId || 'custom';
        const preset = PROVIDER_PRESETS.find(p => p.id === providerId);
        return {
          providerId,
          name: providerId === 'custom' ? (get('aiNameInput') || '自定义供应商') : (preset ? preset.name : '自定义供应商'),
          baseUrl: get('aiUrlInput'),
          model: get('aiModelInput'),
          displayName: get('aiDisplayInput'),
          apiKey: get('aiKeyInput'),
          proxyUrl: get('aiProxyInput'),
          rememberKey: Boolean(document.getElementById('rememberAiKey')?.checked),
        };
      }

      function renderModelListItems() {
        const listEl = document.getElementById('aiModelItems');
        if (!listEl) return;
        const input = document.getElementById('aiModelInput');
        const kw = (input?.value || '').toLowerCase().trim();
        const pid = window._modalCfg.providerId;
        const preset = PROVIDER_PRESETS.find(p => p.id === pid);
        const pool = (window._modelCache && window._modelCache[pid] && window._modelCache[pid].length)
          ? window._modelCache[pid]
          : (preset ? preset.models : []);
        const items = pool.filter(m => !kw || String(m).toLowerCase().includes(kw));
        const cur = window._modalCfg.model;
        if (items.length) {
          listEl.innerHTML = items.map((m, i) => {
            return `<button type="button" class="model-item ${m===cur?'active':''}" data-model-index="${i}"><span class="truncate">${escapeHtml(m)}</span>${m===cur?'<span>✓</span>':''}</button>`;
          }).join('');
          listEl.onclick = e => {
            const button = e.target.closest('[data-model-index]');
            if (button && listEl.contains(button)) window._pickModel(String(items[Number(button.dataset.modelIndex)]));
          };
        } else {
          listEl.innerHTML = `<p class="text-xs text-secondary p-2">${kw ? '没有匹配的模型，可直接在上方输入' : '该供应商暂无预置模型，点击下方按钮获取'}</p>`;
        }
      }

      // ================= 日志页 =================
      function renderLogPage() {
        let logHtml = '';
        CHANGELOG.forEach((log,i) => {
          logHtml += `<div class="flex gap-3 items-start"><div class="flex flex-col items-center"><div class="timeline-dot" style="background:${i===0?'var(--accent)':i===1?'var(--purple)':'var(--green)'}"></div>${i<CHANGELOG.length-1?'<div class="timeline-line" style="min-height:40px;"></div>':''}</div><div><p class="font-semibold">${log.date} · ${log.version}</p><p class="text-sm text-secondary">${log.content}</p></div></div>`;
        });
        return `<div class="space-y-4">
          <div class="rise-item"><button class="btn-ghost text-sm" onclick="window._back()">← 返回</button><h2 class="text-xl font-semibold mt-2">更新日志</h2></div>
          <div class="card-elegant p-5 space-y-5 rise-item" style="animation-delay:50ms">${logHtml}</div>
        </div>`;
      }

      // ================= 事件绑定（每次渲染全量绑定，保证所有入口可用） =================
      function bindEvents() {
        window._navigateTo = navigateTo;
        window._back = goBack;
        window._closeModal = closeModal;
        window.toggleDarkMode = toggleDarkMode;
        window._setRecognitionMode = (mode) => { window._recognitionMode = mode; };

        // 动效开关由 window._cycleMotion 承担（Task 4），此处不再重复绑定

        // 首页 / 通用
        window._pickSubject = (action) => {
          const ids = Object.keys(appState.subjects);
          if (!ids.length) { showToast('还没有题库，请先上传题库','error'); return; }
          appState._subjectPickerAction = action === 'comp' ? 'comp' : 'open';
          appState._subjectPickerIndex = 0;
          navigateTo('subject-picker', { skipViewTransition:true });
        };
        window._pickSubjectGo = (id, action) => {
          closeModal();
          appState.currentSubjectId = id;
          if (action === 'comp') window._openModePicker('comprehensive');
          else navigateTo('subject');
        };
        window._openSubject = (id) => { appState.currentSubjectId = id; navigateTo('subject'); };
        const bindSubjectDeck = stage => {
          if (!stage) return;
          const isHomeDeck = stage.dataset.context === 'home';
          const deckRoot = stage.closest(isHomeDeck ? '.home-subject-deck' : '.subject-picker-page');
          const cards = Array.from(stage.querySelectorAll('.subject-picker-card'));
          const ids = Object.keys(appState.subjects);
          const steps = Array.from(deckRoot.querySelectorAll('[data-picker-step]'));
          const status = deckRoot.querySelector('.subject-picker-live');
          const currentCount = deckRoot.querySelector('[data-picker-current]');
          let activeIndex = Math.max(0, Math.min(cards.length - 1, Number(isHomeDeck ? appState._homeSubjectIndex : appState._subjectPickerIndex) || 0));
          let animating = false, swipeStart = null, suppressClick = false, suppressTimer = null, deckDirection = 1;
          const motionForDeck = () => {
            const systemReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches && !document.body.classList.contains('motion-explicit-full');
            return systemReduced || appState.motionLevel === 'off' ? 'fade' : 'full';
          };
          const refreshDeck = () => {
            stage.dataset.motion = motionForDeck();
            cards.forEach((card, index) => {
              const offset = subjectCardOffset(index, activeIndex, cards.length, deckDirection);
              const distance = Math.abs(offset), side = Math.sign(offset);
              const cardWidth = card.offsetWidth || stage.clientWidth * .6;
              const x = side * Math.min(cardWidth * (.88 + Math.max(0, distance - 1) * .5), window.innerWidth * .42 + cardWidth * .1);
              const scale = distance ? Math.max(.28, 1 - .14 * distance) : 1;
              const z = distance ? -(34 * distance + 6 * distance * distance) : 0;
              const rotate = -side * Math.min(16 * distance, 70);
              const opacity = distance ? Math.max(.2, 1 - .14 * distance) : 1;
              const visible = distance === 0 || (opacity > .22 && Math.abs(x) < window.innerWidth / 2 + cardWidth * scale / 2);
              card.dataset.offset = String(offset);
              card.style.setProperty('--card-x', `${x.toFixed(1)}px`);
              card.style.setProperty('--card-y', `${Math.min(distance * 4,20).toFixed(1)}px`);
              card.style.setProperty('--card-z', `${z.toFixed(1)}px`);
              card.style.setProperty('--card-scale', scale.toFixed(3));
              card.style.setProperty('--card-rotate', `${rotate.toFixed(1)}deg`);
              card.style.setProperty('--card-opacity', opacity.toFixed(3));
              card.style.setProperty('--card-layer', String(100 - distance));
              card.style.setProperty('--card-pointer', visible ? 'auto' : 'none');
              const active = index === activeIndex;
              card.tabIndex = active ? 0 : -1;
              card.setAttribute('aria-hidden', String(!active));
              card.setAttribute('aria-current', String(active));
            });
            if (isHomeDeck) appState._homeSubjectIndex = activeIndex;
            else appState._subjectPickerIndex = activeIndex;
            if (currentCount) currentCount.textContent = String(activeIndex + 1).padStart(2,'0');
            if (status) status.textContent = `第 ${activeIndex + 1} / ${cards.length} 个题库：${cards[activeIndex]?.querySelector('.subject-picker-card-title')?.textContent || ''}`;
          };
          stage._refreshSubjectDeck = refreshDeck;
          if (!window._subjectDeckResizeBound) {
            window.addEventListener('resize', () => document.querySelectorAll('.subject-picker-stage').forEach(deck => deck._refreshSubjectDeck?.()), { passive:true });
            window._subjectDeckResizeBound = true;
          }
          const transformForCard = card => {
            const value = name => card.style.getPropertyValue(name).trim();
            return `translate3d(calc(-50% + ${value('--card-x')}),calc(-50% + ${value('--card-y')}),${value('--card-z')}) scale(${value('--card-scale')}) rotateY(${value('--card-rotate')})`;
          };
          const finishStep = () => { stage.classList.remove('is-transitioning','is-waapi-transitioning'); animating = false; };
          const stepDeck = (direction, targetIndex = null) => {
            if (animating || cards.length < 2) return;
            const previousIndex = activeIndex;
            const nextIndex = targetIndex ?? (activeIndex + direction + cards.length) % cards.length;
            const outgoing = cards[previousIndex], incoming = cards[nextIndex];
            const focusWasOnCard = cards[previousIndex] === document.activeElement;
            const mode = motionForDeck();
            const starts = mode === 'full' && typeof cards[0]?.animate === 'function'
              ? cards.map(card => ({ transform:transformForCard(card), opacity:getComputedStyle(card).opacity }))
              : null;
            cards.forEach(card => card.classList.remove('is-fading-in','is-fading-out'));
            if (mode === 'full') {
              animating = true;
              stage.classList.add('is-transitioning');
              if (starts) stage.classList.add('is-waapi-transitioning');
            }
            deckDirection = direction;
            activeIndex = nextIndex;
            refreshDeck();
            if (focusWasOnCard) incoming.focus({ preventScroll:true });
            if (mode === 'full') {
              const duration = appState.motionLevel === 'lite' ? 620 : 1000;
              if (starts) {
                const animations = cards.map((card, index) => {
                  const value = name => card.style.getPropertyValue(name).trim();
                  return card.animate([
                    { transform:starts[index].transform, opacity:starts[index].opacity },
                    { transform:transformForCard(card), opacity:value('--card-opacity') }
                  ], { duration, easing:'cubic-bezier(.25,.1,.25,1)' });
                });
                Promise.all(animations.map(animation => animation.finished.catch(() => {}))).then(finishStep);
              } else {
                window.setTimeout(finishStep, duration);
              }
              return;
            }
            animating = true;
            stage.classList.add('is-transitioning');
            outgoing.classList.add('is-fading-out');
            incoming.classList.add('is-fading-in');
            void incoming.offsetWidth;
            requestAnimationFrame(() => incoming.classList.remove('is-fading-in'));
            window.setTimeout(() => {
              outgoing.classList.remove('is-fading-out');
              finishStep();
            }, 320);
          };
          cards.forEach((card, index) => card.addEventListener('click', () => {
            if (animating) return;
            if (index !== activeIndex) {
              const offset = subjectCardOffset(index, activeIndex, cards.length, deckDirection);
              if (offset) stepDeck(Math.sign(offset), index);
              return;
            }
            if (isHomeDeck) window._openSubject(ids[index]);
            else window._pickSubjectGo(ids[index], appState._subjectPickerAction);
          }));
          steps.forEach(button => button.addEventListener('click', () => stepDeck(Number(button.dataset.pickerStep))));
          deckRoot.addEventListener('keydown', event => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            if (event.target.closest('input,textarea,select,[contenteditable="true"]') || cards.length < 2) return;
            event.preventDefault();
            stepDeck(event.key === 'ArrowRight' ? 1 : -1);
          });
          stage.addEventListener('pointerdown', event => {
            if (event.pointerType === 'mouse' || animating) return;
            swipeStart = { x:event.clientX, y:event.clientY, id:event.pointerId };
          });
          stage.addEventListener('pointerup', event => {
            if (!swipeStart || event.pointerId !== swipeStart.id) return;
            const dx = event.clientX - swipeStart.x, dy = event.clientY - swipeStart.y;
            swipeStart = null;
            if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
            suppressClick = true;
            window.clearTimeout(suppressTimer);
            suppressTimer = window.setTimeout(() => { suppressClick = false; }, 500);
            stepDeck(dx < 0 ? 1 : -1);
          });
          stage.addEventListener('pointercancel', () => { swipeStart = null; });
          stage.addEventListener('click', event => {
            if (!suppressClick) return;
            suppressClick = false;
            window.clearTimeout(suppressTimer);
            if (event.target.closest('.subject-picker-card')) { event.preventDefault(); event.stopImmediatePropagation(); }
          }, true);
          refreshDeck();
        };
        bindSubjectDeck(document.getElementById('subjectPickerStage'));
        bindSubjectDeck(document.getElementById('homeSubjectStage'));
        window._resetAll = () => {
          if (confirm('确定清空所有题库、错题与统计？')) {
            appState.subjects = {};
            appState.wrongBook = {};
            appState.stats = [];
            localStorage.removeItem(STORAGE_KEY);
            navigateTo('home');
            showToast('已重置所有数据','success');
          }
        };
        window._exportBackup = () => {
          const payload = { app:'final_review_system', version:1, exportedAt:new Date().toISOString(), subjects:appState.subjects, wrongBook:appState.wrongBook, stats:appState.stats };
          const blob = new Blob([JSON.stringify(payload, null, 2)], { type:'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `期末复习系统备份-${new Date().toISOString().split('T')[0]}.json`;
          a.click();
          URL.revokeObjectURL(a.href);
          showToast('备份已导出','success');
        };
        window._importBackup = (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          if (file.size > 5 * 1024 * 1024) { showToast('备份文件不能超过 5MB','error'); event.target.value = ''; return; }
          readFileAsText(file).then(text => {
            try {
              const data = JSON.parse(text);
              if (!data || !data.subjects || typeof data.subjects !== 'object' || Array.isArray(data.subjects)) throw new Error('格式错误');
              let newCount = 0, mergeCount = 0;
              const idMap = Object.create(null);
              const subjects = Object.assign(Object.create(null), appState.subjects);
              const wrongBook = Object.assign(Object.create(null), appState.wrongBook);
              for (const [oldId, rawSubject] of Object.entries(data.subjects)) {
                const sub = sanitizeSubject(rawSubject);
                if (!sub) continue;
                const id = isSafeSubjectId(oldId) ? oldId : createSubjectId();
                idMap[oldId] = id;
                if (!subjects[id]) { subjects[id] = sub; newCount++; }
                else {
                  const merged = { ...subjects[id], questions: { ...subjects[id].questions } };
                  for (let type of ['single','multi','judge','fill','short']) {
                    merged.questions[type] = [...(merged.questions[type] || []), ...(sub.questions[type] || [])];
                  }
                  merged.questions = dedupeParsedQuestions(normalizeParsedQuestions(merged.questions));
                  subjects[id] = merged;
                  mergeCount++;
                }
              }
              if (data.wrongBook && typeof data.wrongBook === 'object') {
                for (const [oldId, rawQuestions] of Object.entries(data.wrongBook)) {
                  const id = idMap[oldId];
                  if (!id || !rawQuestions || typeof rawQuestions !== 'object') continue;
                  const incoming = normalizeParsedQuestions(rawQuestions);
                  const current = wrongBook[id] || {};
                  for (const type of ['single','multi','judge','fill','short']) current[type] = [...(current[type] || []), ...(incoming[type] || [])];
                  wrongBook[id] = dedupeParsedQuestions(normalizeParsedQuestions(current));
                }
              }
              const stats = [...(appState.stats || []), ...sanitizeStats(data.stats, idMap)].slice(-200);
              if (saveData({ subjects, wrongBook, stats })) {
                appState.subjects = subjects;
                appState.wrongBook = wrongBook;
                appState.stats = stats;
                clearStoredSession(); // 导入可能替换题库内容，旧断点一律作废（恢复时会按题目身份二次校验）
                renderView();
                showToast(`备份导入完成：新增${newCount}个题库，合并${mergeCount}个题库`,'success');
              }
            } catch (e) { showToast('备份文件解析失败','error'); }
          });
          event.target.value = '';
        };

        // 题库主页
        window._deleteSubject = (id) => { if (confirm('删除该题库？')) { delete appState.subjects[id]; delete appState.wrongBook[id]; saveData(); navigateTo('home'); } };
        window._renameSubject = (id) => {
          const targetId = id || appState.currentSubjectId;
          const sub = appState.subjects[targetId];
          if (!sub) return;
          const input = prompt('新的题库名称', sub.name);
          if (input === null) return;
          const name = String(input).trim().slice(0, 200);
          if (!name) return showToast('名称不能为空','error');
          if (name === sub.name) return;
          if (Object.entries(appState.subjects).some(([sid, s]) => sid !== targetId && s.name === name)) return showToast(`已存在同名题库「${name}」`,'error');
          appState.subjects[targetId] = { ...sub, name };
          if (saveData()) { renderView(); showToast(`已重命名为「${name}」`,'success'); }
        };
        window._browseSubject = (id) => { appState.currentSubjectId = id; navigateTo('browse'); };
        window._clearWrongBook = () => {
          const n = totalWrongCount(appState.currentSubjectId);
          if (!n) return showToast('错题本已经是空的','info');
          if (!confirm(`确定清空错题本（${n} 题）？`)) return;
          delete appState.wrongBook[appState.currentSubjectId];
          saveData();
          renderView();
          showToast('错题本已清空','success');
        };
        window._openModePicker = (cat) => {
          const sub = appState.subjects[appState.currentSubjectId];
          if (!sub) return;
          const isComp = cat === 'comprehensive';
          const isWrong = cat === 'wrong';
          let count;
          if (isComp) count = ['single','multi','judge','fill','short'].reduce((s,t) => s + (sub.questions[t]?.length || 0), 0);
          else if (isWrong) count = totalWrongCount(appState.currentSubjectId);
          else count = (sub.questions[cat]?.length || 0);
          if (!count) return showToast(isWrong ? '错题本是空的，完成练习后会自动收录错题' : '该分类暂无题目','error');
          window._examLimit = 0;
          window._examRange = null;
          const limitOptions = [0, 5, 10, 20].filter(n => n === 0 || n < count);
          const limitChips = limitOptions.length > 1 ? `
              <div class="space-y-1">
                <p class="text-xs text-secondary">本次练习题量<span id="limitHint" style="margin-left:6px;color:var(--accent)">全部 ${count} 题</span></p>
                <div class="flex gap-2">
                  ${limitOptions.map(n => `<button class="${n === 0 ? 'btn-primary' : 'btn-ghost'} text-sm flex-1" data-limit="${n}" onclick="window._setExamLimit(${n})">${n ? n + ' 题' : '全部'}</button>`).join('')}
                </div>
              </div>` : '';
          const rangeList = (n) => {
            const out = [];
            for (let s = 0; s < count; s += n) out.push({ start: s, size: Math.min(n, count - s), label: `第 ${s + 1}–${Math.min(count, s + n)} 题` });
            return out;
          };
          window._renderExamRangePicker = () => {
            const box = document.getElementById('rangeBox');
            const grid = document.getElementById('rangeGrid');
            const hint = document.getElementById('rangeHint');
            if (!box || !grid) return;
            const n = window._examLimit;
            const list = n > 0 ? rangeList(n) : [];
            if (list.length <= 1) { box.style.display = 'none'; window._examRange = null; return; }
            let sel = window._examRange;
            if (!sel || sel.step !== n || !list.some(r => r.start === sel.start)) {
              const cursor = readGroupStart(appState.currentSubjectId, cat);
              const hit = list.find(r => cursor >= r.start && cursor < r.start + r.size) || list[0];
              sel = { start: hit.start, size: hit.size, step: n };
              window._examRange = sel;
            }
            const picked = list.find(r => r.start === sel.start) || list[0];
            box.style.display = '';
            grid.innerHTML = list.map(r => {
              const on = picked.start === r.start;
              return `<button type="button" class="range-chip${on ? ' on' : ''}" data-range="${r.start}" aria-pressed="${on ? 'true' : 'false'}" onclick="window._setExamRange(${r.start})">${r.label}</button>`;
            }).join('');
            if (hint) hint.textContent = `已选 ${picked.label}`;
          };
          const name = isComp ? '综合测试' : isWrong ? '错题复习' : TYPE_NAMES[cat];
          const iconColor = isWrong ? 'var(--red)' : isComp ? 'var(--purple)' : 'var(--accent)';
          const iconBg = isWrong ? 'color-mix(in srgb, var(--red) 10%, transparent)' : isComp ? 'color-mix(in srgb, var(--purple) 10%, transparent)' : 'color-mix(in srgb, var(--accent) 10%, transparent)';
          const iconName = isWrong ? 'bookmark' : isComp ? 'target' : 'doc';
          openModal(`
            <div class="p-5 sm:p-6 space-y-3">
              <div class="text-center">
                <span class="mode-opt-icon" style="background:${iconBg};color:${iconColor};margin:0 auto 10px">${iconSvg(iconName, 24)}</span>
                <h3 class="text-lg font-semibold">${name}</h3>
                <p class="text-sm text-secondary">共 ${count} 题 · 选择作答方式</p>
              </div>
              ${limitChips}
              <div id="rangeBox" class="space-y-1" style="display:none">
                <p class="text-xs text-secondary">顺序作答 · 从哪一组开始<span id="rangeHint" style="margin-left:6px;color:var(--accent)"></span></p>
                <div class="range-grid" id="rangeGrid"></div>
              </div>
              <button class="mode-opt" onclick="window._startExamWith('order')">
                <span class="mode-opt-icon" style="background:color-mix(in srgb, var(--accent) 10%, transparent);color:var(--accent)">${iconSvg('arrowRight', 22)}</span>
                <span class="text-left"><span class="block font-semibold text-sm">顺序作答</span><span class="text-xs text-secondary">按${isComp?'题型分组':'题目'}顺序逐题作答，即时批改</span></span>
              </button>
              <button class="mode-opt" onclick="window._startExamWith('shuffle')">
                <span class="mode-opt-icon" style="background:color-mix(in srgb, var(--purple) 10%, transparent);color:var(--purple)">${iconSvg('shuffle', 22)}</span>
                <span class="text-left"><span class="block font-semibold text-sm">乱序作答${isComp?' · 推荐':''}</span><span class="text-xs text-secondary">打乱题目顺序，避免记忆题目位置</span></span>
              </button>
              <button class="mode-opt" onclick="window._startExamWith('view')">
                <span class="mode-opt-icon" style="background:color-mix(in srgb, var(--green) 10%, transparent);color:var(--green-text)">${iconSvg('eye', 22)}</span>
                <span class="text-left"><span class="block font-semibold text-sm">看题模式</span><span class="text-xs text-secondary">直接浏览全部题目与答案，不答题</span></span>
              </button>
              <button class="mode-opt" onclick="window._openQuestionPicker('${cat}')">
                <span class="mode-opt-icon" style="background:color-mix(in srgb, var(--orange, #FF9500) 12%, transparent);color:var(--orange, #FF9500)">${iconSvg('check', 22)}</span>
                <span class="text-left"><span class="block font-semibold text-sm">自选题目</span><span class="text-xs text-secondary">从 ${count} 题里自己勾，只做勾选的那几道</span></span>
              </button>
              ${isWrong?`<p class="text-xs text-secondary text-center">答对的题目会自动移出错题本</p>`:''}
              <div class="flex gap-2">
                ${isWrong && count>0?`<button class="btn-ghost text-sm" style="color:var(--red)" onclick="window._clearWrongBook()">清空错题本</button>`:''}
                <button class="btn-ghost flex-1" onclick="window._closeModal()">取消</button>
              </div>
            </div>`);
          window._setExamLimit = (n) => {
            const next = Number(n) || 0;
            const changed = next !== window._examLimit;
            window._examLimit = next;
            if (changed) window._examRange = null;
            document.querySelectorAll('[data-limit]').forEach(b => {
              const on = Number(b.dataset.limit) === window._examLimit;
              b.className = (on ? 'btn-primary' : 'btn-ghost') + ' text-sm flex-1';
              b.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            const hint = document.getElementById('limitHint');
            if (hint) hint.textContent = window._examLimit ? `本次 ${window._examLimit} 题` : `全部 ${count} 题`;
            window._renderExamRangePicker();
          };
          window._setExamRange = (start) => {
            const n = window._examLimit;
            if (!n) return;
            const hit = rangeList(n).find(r => r.start === Number(start));
            if (!hit) return;
            window._examRange = { start: hit.start, size: hit.size, step: n };
            document.querySelectorAll('#rangeGrid .range-chip').forEach(b => {
              const on = Number(b.dataset.range) === hit.start;
              b.classList.toggle('on', on);
              b.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            const hint = document.getElementById('rangeHint');
            if (hint) hint.textContent = `已选 ${hit.label}`;
          };
          window._startExamWith = (mode) => {
            closeModal();
            const lim = window._examLimit || 0;
            const r = window._examRange;
            if (mode === 'order' && lim && r) {
              writeGroupStart(appState.currentSubjectId, cat, r.start);
              startExam(appState.currentSubjectId, cat, mode, lim, { forceNew: true, groupStart: r.start, groupSize: r.size });
              return;
            }
            startExam(appState.currentSubjectId, cat, mode, lim);
          };
        };

        // 自选题目：勾题 → 只练勾选的这批（顺序按题库顺序）
        // 面板沿用答题卡的题号网格：100+ 题也不拉长列表，题干只在悬停 title 里露一句
        function pickChipHtml(q, i) {
          const sel = Boolean(window._pickSel && window._pickSel.has(i));
          const stem = String(q.q || '').replace(/\s+/g, ' ').trim();
          const tip = escapeHtml(stem.length > 46 ? stem.slice(0, 46) + '…' : (stem || `第 ${i + 1} 题`));
          return `<button type="button" class="pick-chip${sel ? ' on' : ''}" data-i="${i}" title="${tip}" aria-pressed="${sel ? 'true' : 'false'}" onclick="window._pickToggle(${i})">${i + 1}</button>`;
        }

        window._openQuestionPicker = (cat) => {
          const sub = appState.subjects[appState.currentSubjectId];
          if (!sub) return;
          const types = cat === 'comprehensive' ? ['single','multi','judge','fill','short'] : cat === 'wrong' ? ['single','multi','judge','fill','short'] : [cat];
          const items = [];
          if (cat === 'wrong') {
            const wb = appState.wrongBook && appState.wrongBook[appState.currentSubjectId] || {};
            for (const t of types) for (const q of (wb[t] || [])) items.push(Object.assign({}, q, { _type: t }));
          } else {
            for (const t of types) for (const q of (sub.questions[t] || [])) items.push(Object.assign({}, q, { _type: t }));
          }
          const usable = items.filter(q => !questionNeedsReview(q._type, q));
          if (!usable.length) return showToast('该分类暂无可练习的题目','error');
          window._pickItems = usable;
          window._pickSel = new Set();
          const catName = cat === 'comprehensive' ? '综合测试' : cat === 'wrong' ? '错题复习' : TYPE_NAMES[cat];
          openModal(`
            <div class="pick-panel">
              <div class="pick-head">
                <h3 class="text-lg font-semibold">自选题目</h3>
                <p class="text-xs text-secondary">${catName} · 共 ${usable.length} 题 · 已选 <span id="pickCount" style="color:var(--accent);font-weight:600">0</span> 题</p>
              </div>
              <div class="pick-tools">
                <input class="input-elegant pick-search" id="pickSearch" placeholder="搜索题干或选项…" oninput="window._pickRender()">
                <button class="btn-ghost text-sm" onclick="window._pickAll(true)">全选</button>
                <button class="btn-ghost text-sm" onclick="window._pickAll(false)">清空</button>
              </div>
              <div class="pick-list" id="pickList"></div>
              <div class="pick-foot">
                <button class="btn-ghost text-sm" onclick="window._closeModal()">取消</button>
                <button class="btn-primary text-sm flex-1" id="pickStart" onclick="window._pickStart()">开始练习</button>
              </div>
            </div>`);
          window._pickRender = () => {
            const kw = (document.getElementById('pickSearch')?.value || '').trim().toLowerCase();
            const list = document.getElementById('pickList');
            if (!list) return;
            const matched = window._pickItems.map((q, i) => ({ q, i })).filter(({ q }) => {
              if (!kw) return true;
              const hay = [q.q, ...(Array.isArray(q.opts) ? q.opts : []), q.answer].map(s => String(s || '')).join(' ').toLowerCase();
              return hay.includes(kw);
            });
            const order = ['single', 'multi', 'judge', 'fill', 'short'];
            const groups = order
              .map(t => ({ t, rows: matched.filter(r => r.q._type === t) }))
              .filter(g => g.rows.length);
            // 与答题卡同一套分组样式：题型标题 + 右侧题数，题目卡片完整展示题干与选项
            list.innerHTML = groups.length ? groups.map(g => `
              <div class="pick-group">
                <p class="answer-sheet-group-title">${TYPE_NAMES[g.t] || g.t}<span>${g.rows.length} 题</span></p>
                <div class="pick-grid">${g.rows.map(({ q, i }) => pickChipHtml(q, i)).join('')}</div>
              </div>`).join('') : '<p class="text-sm text-secondary" style="padding:16px 4px">没有匹配的题目</p>';
            const c = document.getElementById('pickCount');
            if (c) c.textContent = window._pickSel.size;
            const btn = document.getElementById('pickStart');
            if (btn) btn.textContent = window._pickSel.size ? `开始练习（${window._pickSel.size} 题）` : '请先勾选题目';
            if (btn) btn.disabled = !window._pickSel.size;
          };
          window._pickToggle = (i) => {
            if (window._pickSel.has(i)) window._pickSel.delete(i); else window._pickSel.add(i);
            const card = document.querySelector(`.pick-chip[data-i="${i}"]`);
            if (card) {
              const on = window._pickSel.has(i);
              card.classList.toggle('on', on);
              const mark = card.querySelector('.pick-mark');
              if (mark) mark.innerHTML = on ? iconSvg('check', 14) : '';
            }
            const c = document.getElementById('pickCount');
            if (c) c.textContent = window._pickSel.size;
            const btn = document.getElementById('pickStart');
            if (btn) { btn.textContent = window._pickSel.size ? `开始练习（${window._pickSel.size} 题）` : '请先勾选题目'; btn.disabled = !window._pickSel.size; }
          };
          window._pickAll = (on) => {
            if (on) window._pickItems.forEach((_, i) => window._pickSel.add(i));
            else window._pickSel.clear();
            window._pickRender();
          };
          window._pickStart = () => {
            const picked = [...window._pickSel].sort((a, b) => a - b).map(i => window._pickItems[i]).filter(Boolean);
            if (!picked.length) return showToast('请先勾选至少一道题','info');
            closeModal();
            startExam(appState.currentSubjectId, cat, 'order', 0, { customItems: picked, forceNew: true });
          };
          window._pickRender();
        };

        // 浏览
        window._filterBrowse = () => {
          const keyword = document.getElementById('searchInput')?.value.toLowerCase() || '';
          const onlyPending = Boolean(window._browseOnlyPending);
          const filtered = (window._allBrowseQuestions || []).filter(q => {
            if (onlyPending && !questionNeedsReview(q.type, q.question)) return false;
            return String(q.question?.q||'').toLowerCase().includes(keyword)
              || (Array.isArray(q.question?.opts) && q.question.opts.some(o=>String(o||'').toLowerCase().includes(keyword)));
          });
          const container = document.getElementById('browseList');
          if (container) {
            container.innerHTML = filtered.map(q => {
              const pending = questionNeedsReview(q.type, q.question);
              const realIdx = (window._allBrowseQuestions || []).indexOf(q);
              return `
              <div class="card-elegant card-hover p-3${pending?'':''}">
                <div class="flex justify-between items-center gap-2">
                  <span class="tag-pill tag-${q.type}">${q.typeName} #${q.index+1}</span>
                  ${pending
                    ? `<button class="btn-ghost text-xs" style="color:var(--orange-text)" onclick="window._fixAnswer(${realIdx})">补答案</button>`
                    : `<button class="btn-ghost text-xs" onclick="window._fixAnswer(${realIdx})">改答案</button>`}
                </div>
                <p class="font-medium mt-1">${escapeHtml(q.question.q)}</p>
                ${q.type==='single'?`<div class="text-sm text-secondary">选项：${q.question.opts?.map((o,i)=>String.fromCharCode(65+i)+'. '+escapeHtml(o)).join('；')}</div><p class="text-sm" style="color:var(--green-text)">答案：${pending?'<span style="color:var(--orange-text)">待核对</span>':String.fromCharCode(65+Number(q.question.ans))}</p>`:''}
                ${q.type==='multi'?`<div class="text-sm text-secondary">选项：${q.question.opts?.map((o,i)=>String.fromCharCode(65+i)+'. '+escapeHtml(o)).join('；')}</div><p class="text-sm" style="color:var(--green-text)">答案：${pending?'<span style="color:var(--orange-text)">待核对</span>':(Array.isArray(q.question.ans)?q.question.ans:[]).map(i=>String.fromCharCode(65+Number(i))).join('')}</p>`:''}
                ${q.type==='judge'?`<p class="text-sm" style="color:var(--green-text)">答案：${typeof q.question.ans==='boolean'?(q.question.ans?'正确':'错误'):'<span style="color:var(--orange-text)">待核对</span>'}</p>`:''}
                ${q.type==='fill'?`<p class="text-sm" style="color:var(--green-text)">答案：${String(q.question.ans||'').trim()?escapeHtml(q.question.ans):'<span style="color:var(--orange-text)">待核对</span>'}</p>`:''}
                ${q.type==='short'?`<p class="text-sm" style="color:var(--green-text)">参考答案：${String(q.question.a||'').trim()?escapeHtml(q.question.a):'<span style="color:var(--orange-text)">待补答案（练习时跳过）</span>'}</p>`:''}
              </div>`;
            }).join('') || '<p class="text-secondary">无匹配题目</p>';
            const toggle = document.getElementById('pendingToggle');
            if (toggle) toggle.textContent = onlyPending ? '显示全部题目' : `只看待补答案（${(window._allBrowseQuestions||[]).filter(q=>questionNeedsReview(q.type,q.question)).length}）`;
          }
        };
        // 单题补/改答案：错答案、无答案都能就地修，存回题库后立即可练
        window._toggleBrowsePending = () => { window._browseOnlyPending = !window._browseOnlyPending; window._filterBrowse?.(); };
        window._fixAnswer = (realIdx) => {
          const item = (window._allBrowseQuestions || [])[realIdx];
          if (!item) return;
          window._fixTarget = realIdx;
          const { type, question: q, typeName } = item;
          const optLines = Array.isArray(q.opts) ? q.opts.map((o,i) => String.fromCharCode(65+i) + '. ' + o).join('\n') : '';
          let field = '';
          if (type === 'single') field = `<label class="text-xs">答案（A/B/C/D）</label><input class="input-elegant text-sm" id="fixAnsInput" value="${Number.isInteger(q.ans) ? String.fromCharCode(65 + q.ans) : ''}" placeholder="如 A">`;
          else if (type === 'multi') field = `<label class="text-xs">答案（如 ABD）</label><input class="input-elegant text-sm" id="fixAnsInput" value="${(Array.isArray(q.ans) ? q.ans : []).map(i => String.fromCharCode(65 + Number(i))).join('')}" placeholder="如 ABD">`;
          else if (type === 'judge') field = `<label class="text-xs">答案</label><select class="input-elegant text-sm" id="fixAnsInput"><option value="">待核对</option><option value="true" ${q.ans === true ? 'selected' : ''}>正确 √</option><option value="false" ${q.ans === false ? 'selected' : ''}>错误 ×</option></select>`;
          else if (type === 'fill') field = `<label class="text-xs">答案</label><input class="input-elegant text-sm" id="fixAnsInput" value="${escapeHtml(q.ans || '')}">`;
          else field = `<label class="text-xs">参考答案</label><textarea class="input-elegant text-sm" id="fixAnsInput" style="min-height:130px">${escapeHtml(q.a || '')}</textarea>`;
          openModal(`<div class="p-5 sm:p-6 space-y-3">
            <h3 class="font-semibold">${questionNeedsReview(type, q) ? '补答案' : '改答案'} · ${typeName} #${item.index + 1}</h3>
            <p class="text-sm text-secondary">${escapeHtml(q.q)}</p>
            ${optLines ? `<pre class="text-xs text-secondary" style="white-space:pre-wrap;font-family:inherit">${escapeHtml(optLines)}</pre>` : ''}
            ${field}
            <div class="flex gap-2"><button class="btn-primary flex-1" onclick="window._saveFixAnswer()">保存</button><button class="btn-ghost" onclick="window._closeModal()">取消</button></div>
          </div>`);
        };
        window._saveFixAnswer = () => {
          const item = (window._allBrowseQuestions || [])[window._fixTarget];
          const sub = appState.subjects[appState.currentSubjectId];
          const el = document.getElementById('fixAnsInput');
          if (!item || !sub || !el) return;
          const raw = String(el.value || '').trim();
          const arr = sub.questions[item.type];
          if (!Array.isArray(arr) || !arr[item.index]) return;
          const next = { ...arr[item.index] };
          if (item.type === 'single') {
            const letter = raw.toUpperCase().replace(/[^A-H]/g, '');
            next.ans = letter ? letter.charCodeAt(0) - 65 : null;
            if (next.ans !== null && next.ans >= (next.opts || []).length) return showToast('答案超出选项范围','error');
          } else if (item.type === 'multi') {
            const letters = [...new Set(raw.toUpperCase().replace(/[^A-H]/g, '').split(''))].sort();
            if (!letters.length) next.ans = null;
            else {
              const idxs = letters.map(c => c.charCodeAt(0) - 65);
              if (idxs.some(i => i >= (next.opts || []).length)) return showToast('答案超出选项范围','error');
              next.ans = idxs;
            }
          } else if (item.type === 'judge') {
            next.ans = raw === 'true' ? true : raw === 'false' ? false : null;
          } else if (item.type === 'fill') {
            next.ans = raw;
          } else {
            next.a = raw;
          }
          const questions = { ...sub.questions, [item.type]: arr.map((q, i) => (i === item.index ? next : q)) };
          appState.subjects = { ...appState.subjects, [appState.currentSubjectId]: { ...sub, questions } };
          if (!saveData()) return;
          closeModal();
          window._allBrowseQuestions = (window._allBrowseQuestions || []).map((q, i) => i === window._fixTarget ? { ...q, question: next } : q);
          window._filterBrowse?.();
          showToast(questionNeedsReview(item.type, next) ? '已保存，但答案仍不完整' : '答案已更新，下次练习生效', questionNeedsReview(item.type, next) ? 'error' : 'success');
        };


        // 练习页
        const answerFx = (ok) => {
          if (appState.motionLevel === 'off') return;
          if (navigator.vibrate) { try { navigator.vibrate(ok ? 12 : [10, 40, 10]); } catch (e) {} }
        };
        window._saveDraft = (key, value) => { if (appState.answeredSet[key] === undefined) { appState.userAnswers[key] = value; scheduleSessionSave(600); } };
        window._selectSingle = (opt,key,correct) => { if (appState.answeredSet[key]||appState.currentMode==='view') return; appState.userAnswers[key]=opt; const ok = opt===correct; appState.answeredSet[key]=ok?'correct':'wrong'; afterGrade(key, ok); answerFx(ok); updateExamUI({ focus: false }); };
        window._toggleMulti = (opt,key) => { if (appState.answeredSet[key]||appState.currentMode==='view') return; const selected = [...(appState.userAnswers[key] || [])]; const idx = selected.indexOf(opt); if(idx>=0) selected.splice(idx,1); else selected.push(opt); appState.userAnswers[key]=selected; updateExamUI({ focus: false }); };
        window._submitMulti = (key,correct) => { if (appState.answeredSet[key]) return; const sel = [...(appState.userAnswers[key] || [])]; appState.userAnswers[key]=sel; const ok = sel.slice().sort().join(',')===correct.slice().sort().join(','); appState.answeredSet[key]=ok?'correct':'wrong'; afterGrade(key, ok); answerFx(ok); updateExamUI({ focus: false }); };
        window._selectJudge = (val,key,correct) => { if (appState.answeredSet[key]||appState.currentMode==='view') return; appState.userAnswers[key]=val; const ok = val===correct; appState.answeredSet[key]=ok?'correct':'wrong'; afterGrade(key, ok); answerFx(ok); updateExamUI({ focus: false }); };
        window._submitFill = (key) => {
          if (appState.answeredSet[key]) return;
          const input = document.getElementById('fillInput');
          const ans = input?.value.trim() || '';
          const ref = appState.currentQuestions[appState.currentIndex].ans;
          const accepted = (Array.isArray(ref)?ref:String(ref||'').split('|')).map(normalizeFillValue);
          const ok = accepted.includes(normalizeFillValue(ans));
          appState.userAnswers[key]=ans;
          appState.answeredSet[key]=ok?'correct':'wrong';
          afterGrade(key, ok);
          updateExamUI({ focus: false });
        };
        window._submitShort = (key) => { if (appState.answeredSet[key]) return; const input=document.getElementById('shortInput'); appState.userAnswers[key]=input?.value.trim()||''; appState.answeredSet[key]='pending'; updateExamUI({ focus: false }); };
        window._selfGradeShort = (key, ok) => { if (appState.answeredSet[key] !== 'pending') return; appState.answeredSet[key] = ok ? 'correct' : 'wrong'; afterGrade(key, ok); updateExamUI({ focus: false }); };
        window._prevQuestion = () => {
          if (appState.currentIndex <= 0) return;
          appState.currentIndex--;
          appState.multiTempSelections = [];
          appState._qDirection = 'left';
          updateExamUI({ direction: 'left' });
        };
        window._nextQuestion = () => {
          const total = appState.currentQuestions.length;
          if (appState.currentIndex < total - 1) {
            appState.currentIndex++;
            appState.multiTempSelections = [];
            appState._qDirection = 'right';
            updateExamUI({ direction: 'right' });
          } else if (total && Object.keys(appState.answeredSet).length === total) {
            window._goToResult();
          } else {
            showToast('已到最后一题','info');
          }
        };
        window._goToQ = (i) => {
          const from = appState.currentIndex;
          appState.currentIndex = i;
          appState.multiTempSelections = [];
          appState._qDirection = i < from ? 'left' : 'right';
          updateExamUI({ direction: appState._qDirection });
        };
        // 看题模式：题目目录跳转
        window._openCatalog = () => {
          const questions = appState.currentQuestions;
          if (!questions.length) return;
          const rows = questions.map((q, i) => {
            const cat = q._type || appState.currentCategory;
            const active = i === appState.currentIndex;
            return `<button class="mode-opt" onclick="window._catalogGo(${i})" style="${active?'border-color:var(--accent);background:color-mix(in srgb, var(--accent) 5%, transparent)':''}">
              <span class="tag-pill tag-${cat}">${TYPE_NAMES[cat]||cat}</span>
              <span class="text-left flex-1 min-w-0"><span class="block text-sm truncate">${escapeHtml(q.q)}</span></span>
              <span class="text-xs" style="color:var(--text-secondary)">${i+1}</span>
            </button>`;
          }).join('');
          openModal(`
            <div class="p-5 sm:p-6 space-y-3">
              <div class="text-center"><h3 class="text-lg font-semibold">题目目录</h3><p class="text-sm text-secondary">共 ${questions.length} 题 · 点击任意题目跳转</p></div>
              <div class="space-y-2" style="max-height:55vh;overflow-y:auto">${rows}</div>
              <button class="btn-ghost w-full" onclick="window._closeModal()">关闭</button>
            </div>`);
          window._catalogGo = (i) => {
            closeModal();
            appState.currentIndex = i;
            appState.multiTempSelections = [];
            updateExamUI();
          };
        };
        // 答题卡：题号网格 + 状态色，可跳题 / 清空本次记录 / 查看成绩
        window._openAnswerCard = () => {
          const questions = appState.currentQuestions;
          if (!questions.length) return;
          const total = questions.length;
          const stateOf = i => appState.answeredSet[`exam-${i}`];
          let answered = 0, correct = 0, wrong = 0, pending = 0;
          for (let i = 0; i < total; i++) {
            const st = stateOf(i);
            if (st === undefined) continue;
            answered++;
            if (st === 'correct') correct++;
            else if (st === 'wrong') wrong++;
            else if (st === 'pending') pending++;
          }
          const groups = [];
          const groupIndex = new Map();
          questions.forEach((q, i) => {
            const t = q._type || appState.currentCategory;
            if (!groupIndex.has(t)) { groupIndex.set(t, groups.length); groups.push({ type: t, items: [] }); }
            groups[groupIndex.get(t)].items.push(i);
          });
          const cell = (i) => {
            const st = stateOf(i);
            const label = st === 'correct' ? '已答对' : st === 'wrong' ? '已答错' : st === 'pending' ? '待自评' : '未作答';
            let cls = 'answer-cell';
            if (st === 'correct') cls += ' is-correct';
            else if (st === 'wrong') cls += ' is-wrong';
            else if (st === 'pending') cls += ' is-pending';
            if (i === appState.currentIndex) cls += ' is-current';
            return `<button type="button" class="${cls}" onclick="window._sheetGo(${i})" aria-label="第 ${i+1} 题，${label}" aria-current="${i === appState.currentIndex ? 'true' : 'false'}">${i+1}</button>`;
          };
          const groupHtml = groups.map(g => `
            <div class="answer-sheet-group">
              <p class="answer-sheet-group-title">${TYPE_NAMES[g.type] || g.type}<span>${g.items.length} 题</span></p>
              <div class="answer-sheet-grid">${g.items.map(cell).join('')}</div>
            </div>`).join('');
          openModal(`
            <div class="answer-sheet-body p-5 sm:p-6 space-y-4">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <h3 class="text-lg font-semibold">答题卡</h3>
                  <p class="text-xs text-secondary mt-1">点题号跳转 · 中途退出会自动保留进度</p>
                </div>
                <button class="btn-icon answer-sheet-close" onclick="window._closeModal()" aria-label="关闭答题卡">✕</button>
              </div>
              <div class="answer-sheet-actions">
                <button class="answer-sheet-action" onclick="window._sheetClear()">清空本次记录</button>
                <button class="answer-sheet-action" onclick="window._sheetResult()">查看练习成绩</button>
              </div>
              <div class="answer-sheet-summary">
                <span>已答 <b>${answered}</b>/${total}</span>
                <span class="is-correct">答对 ${correct}</span>
                <span class="is-wrong">答错 ${wrong}</span>
                ${pending ? `<span class="is-pending">待自评 ${pending}</span>` : ''}
              </div>
              <div class="answer-sheet-scroll">${groupHtml}</div>
              <div class="answer-sheet-legend">
                <span><i class="legend-dot is-empty"></i>未作答</span>
                <span><i class="legend-dot is-correct"></i>答对</span>
                <span><i class="legend-dot is-wrong"></i>答错</span>
                <span><i class="legend-dot is-pending"></i>待自评</span>
                <span><i class="legend-dot is-current"></i>当前题</span>
              </div>
            </div>`, 'answer-sheet-panel');
        };
        window._sheetGo = (i) => {
          closeModal();
          const from = appState.currentIndex;
          appState.currentIndex = i;
          appState.multiTempSelections = [];
          appState._qDirection = i < from ? 'left' : 'right';
          updateExamUI({ direction: appState._qDirection });
        };
        window._sheetClear = () => {
          if (!confirm('清空本次答题记录？所有题号会回到未作答状态（错题本里的历史记录不受影响）。')) return;
          appState.answeredSet = {};
          appState.userAnswers = {};
          appState.multiTempSelections = [];
          appState.currentIndex = 0;
          appState.examStartTime = Date.now();
          closeModal();
          writeSessionNow();
          updateExamUI();
          showToast('已清空本次记录','success');
        };
        window._sheetResult = () => {
          const total = appState.currentQuestions.length;
          const answered = Object.keys(appState.answeredSet).length;
          if (answered < total) { showToast(`还有 ${total - answered} 题未作答，做完再交卷`,'info'); return; }
          closeModal();
          window._goToResult();
        };
        // 从首页 / 题库页回到上次未完成的练习
        window._resumeSession = () => {
          const saved = readStoredSession();
          if (!saved) { showToast('没有可恢复的练习记录','info'); return; }
          resumeStoredSession(saved);
          navigateTo('exam');
          showToast(`继续上次练习：第 ${saved.index + 1} 题，已答 ${saved.progress}/${saved.total} 题`, 'success');
        };
        // 关闭页面 / 切到后台时立即落盘，最后一步作答不会丢
        if (!window._sessionFlushBound) {
          window._sessionFlushBound = true;
          window.addEventListener('beforeunload', writeSessionNow);
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') writeSessionNow();
          });
        }
        window._setMode = (m) => {
          if (appState.currentMode === m) return;
          if (m === 'view') { appState.currentMode = 'view'; updateExamUI(); return; }
          if (appState.currentMode === 'view' && m === appState._lastAnswerMode && appState.currentQuestions.every(q => !questionNeedsReview(q._type, q))) {
            appState.currentMode = m; updateExamUI(); return;
          }
          if (Object.keys(appState.answeredSet).length && !confirm('切换作答顺序将清空当前答题进度，继续？')) return;
          const available = appState._originalOrder.filter(q => !questionNeedsReview(q._type, q));
          if (!available.length) return showToast('所有题目答案待核对，暂不能作答','error');
          appState.currentQuestions = m === 'shuffle' ? shuffleArr(available) : available;
          appState.currentMode = m;
          appState._lastAnswerMode = m;
          appState.currentIndex = 0;
          appState.answeredSet = {};
          appState.userAnswers = {};
          appState.multiTempSelections = [];
          updateExamUI();
          showToast(m === 'shuffle' ? '已切换为乱序作答' : '已切换为顺序作答','success');
        };
        window._goToResult = () => {
          if (!Object.keys(appState.answeredSet).length) return showToast('还没有作答记录','error');
          if (!computeResult()) return;
          navigateTo('result');
          // 分组/自选练习做完：直接把「下一组 / 重做这一组」摆到面前
          if (appState._group || appState._custom) setTimeout(() => showGroupDoneModal(), 380);
        };
        // ---- 分组顺下去：下一组 / 重做本组 ----
        window._groupNext = () => {
          const g = appState._group;
          if (!g) return;
          const step = g.step || g.size;
          const nextStart = nextGroupStart(g.start, step, g.total);
          writeGroupStart(appState.currentSubjectId, appState.currentCategory, nextStart);
          closeModal();
          startExam(appState.currentSubjectId, appState.currentCategory, 'order', step, { forceNew: true, groupStart: nextStart });
        };
        window._groupRedo = () => {
          const g = appState._group;
          if (!g) return;
          closeModal();
          startExam(appState.currentSubjectId, appState.currentCategory, 'order', g.step || g.size, { forceNew: true, groupStart: g.start, groupSize: g.size });
        };
        window._customRedo = () => {
          const list = (appState.currentQuestions || []).slice();
          if (!list.length) return;
          closeModal();
          startExam(appState.currentSubjectId, appState.currentCategory, 'order', 0, { forceNew: true, customItems: list });
        };
        window._customRepick = () => {
          closeModal();
          window._openQuestionPicker(appState.currentCategory);
        };
        window._restartExam = () => {
          if (!appState.currentSubjectId || !appState.currentCategory) return navigateTo('subject');
          if (appState._group) return window._groupRedo();
          if (appState._custom) return window._customRedo();
          startExam(appState.currentSubjectId, appState.currentCategory, appState._sessionStartMode || appState._lastAnswerMode || 'order', 0, { forceNew: true });
        };
        window._redoWrong = () => {
          const wrongIdx = Object.entries(appState.answeredSet)
            .filter(([,v]) => v !== 'correct')
            .map(([k]) => parseInt(k.replace('exam-',''), 10))
            .filter(i => i >= 0)
            .sort((a,b) => a-b);
          if (!wrongIdx.length) return showToast('本次没有错题','success');
          const items = wrongIdx.map(i => appState.currentQuestions[i]).filter(Boolean);
          if (!items.length) return showToast('没有可重练的错题','error');
          appState._originalOrder = items;
          appState.currentQuestions = items.slice();
          appState.currentMode = appState._lastAnswerMode === 'view' ? 'order' : (appState._lastAnswerMode || 'order');
          appState._sessionStartMode = appState.currentMode;
          appState.currentIndex = 0;
          appState.answeredSet = {};
          appState.userAnswers = {};
          appState.multiTempSelections = [];
          appState.examStartTime = Date.now();
          appState.lastResult = null;
          showToast(`开始重练 ${items.length} 道错题`,'success');
          navigateTo('exam');
        };

        // 上传页
        window._recognitionMode = window._recognitionMode || 'ai';
        window._readyToImport = false;
        window._parsedQuestions = null;
        window._pendingFiles = null;
        window._recognitionUsedFallback = false;
        window._cancelRecognition = (silent = false) => {
          recognitionController?.abort();
          if (recognitionWorker) recognitionWorker.terminate().catch(() => {});
          if (!silent) {
            const status = document.getElementById('uploadStatus');
            if (status) status.textContent = '已取消识别';
          }
        };
        const setRecognitionBusy = busy => {
          const cancel = document.getElementById('cancelRecognitionBtn');
          const process = document.getElementById('processUploadBtn');
          if (cancel) cancel.style.display = busy ? '' : 'none';
          if (process) process.disabled = busy;
        };

        window._handleFileUpload = (event) => {
          const files = event.target.files;
          if (!files || !files.length) return;
          const oversized = Array.from(files).find(file => file.size > 30 * 1024 * 1024);
          if (oversized) { showToast(`${oversized.name} 超过 30MB，请拆分后再上传`,'error'); event.target.value = ''; return; }
          const names = Array.from(files).map(f=>f.name).join(', ');
          document.getElementById('uploadStatus').innerHTML = `<span style="font-size:16px;font-weight:600;">已选择：</span><br>${escapeHtml(names)}`;
          document.getElementById('processUploadBtn').disabled = false;
          window._pendingFiles = files;
          window._readyToImport = false;
          window._parsedQuestions = null;
          window._recognitionUsedFallback = false;
          document.getElementById('processUploadBtn').textContent = '开始识别并导入';
        };
        window._parsePastedText = async () => {
          const text = document.getElementById('pasteTextarea')?.value.trim();
          if (!text) return showToast('请粘贴文本','error');
          window._pendingFiles = null;
          window._recognitionUsedFallback = false;
          recognitionController?.abort();
          const controller = new AbortController();
          recognitionController = controller;
          setRecognitionBusy(true);
          try {
            const parsed = await doRecognitionV2(text);
            throwIfRecognitionCancelled();
            if (parsed && appState.currentView === 'upload') {
              displayPreview(parsed);
              window._parsedQuestions = parsed;
              window._readyToImport = true;
              document.getElementById('processUploadBtn').textContent = '导入识别结果';
            }
          } catch (e) {
            if (!controller.signal.aborted) showToast(`识别出错：${e.message || e}`,'error');
          } finally {
            if (recognitionController === controller) { recognitionController = null; setRecognitionBusy(false); }
          }
        };
        window._processUploadedFile = async () => {
          if (window._readyToImport && window._parsedQuestions) {
            await importParsedQuestionsV2(window._parsedQuestions);
            return;
          }
          window._recognitionUsedFallback = false;
          const files = window._pendingFiles;
          if (!files || !files.length) return showToast('请选择文件或粘贴文本','error');
          recognitionController?.abort();
          const controller = new AbortController();
          recognitionController = controller;
          setRecognitionBusy(true);
          try {
            const status = document.getElementById('uploadStatus');
            if (status) status.textContent = '正在解析文件...';
            let allText = '';
            for (const file of files) {
              throwIfRecognitionCancelled();
              try { allText += await extractTextFromFileV2(file) + '\n\n'; }
              catch(e) { if (controller.signal.aborted) throw e; showToast(`解析 ${file.name} 失败：${e.message || '未知错误'}`,'error'); }
            }
            throwIfRecognitionCancelled();
            if (!allText.trim()) throw new Error('未提取到文本；图片型 PDF 需要联网加载 OCR 模型');
            const parsed = await doRecognitionV2(allText);
            throwIfRecognitionCancelled();
            if (!parsed || appState.currentView !== 'upload') return;
            displayPreview(parsed);
            window._parsedQuestions = parsed;
            window._readyToImport = true;
            document.getElementById('uploadStatus').innerHTML = window._recognitionUsedFallback
              ? '<span style="color:var(--orange-text)">AI识别失败/不可用，已改用本地规则识别完成，请仔细核对题型。</span>'
              : '<span style="color:var(--green-text)">识别完成！</span>';
            document.getElementById('processUploadBtn').textContent = '导入识别结果';
          } catch (e) {
            if (!controller.signal.aborted) {
              const status = document.getElementById('uploadStatus');
              if (status) status.textContent = '识别出错：' + (e.message || String(e));
              showToast('识别出错，请检查文件或网络','error');
            }
          } finally {
            if (recognitionController === controller) { recognitionController = null; setRecognitionBusy(false); }
          }
        };
        window._showDetailPreview = () => {
          if (!window._parsedQuestions) return;
          window._editableQuestions = JSON.parse(JSON.stringify(window._parsedQuestions));
          const editorDiv = document.getElementById('detailEditor');
          if (editorDiv) {
            editorDiv.style.display = 'block';
            editorDiv.innerHTML = renderDetailEditor();
            bindDetailEditorEvents();
            editorDiv.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        };

        // AI 配置弹窗
        window._openAiModal = () => {
          window._modalCfg = Object.assign({}, appState.aiConfig || defaultAiConfig());
          window._modelCache = window._modelCache || {};
          openModal(`<div id="aiModalInner">${aiModalHtml()}</div>`);
        };
        window._pickProvider = (id) => {
          const keyInput = document.getElementById('aiKeyInput');
          window._modalCfg.apiKey = keyInput ? keyInput.value : window._modalCfg.apiKey;
          window._modalCfg.rememberKey = Boolean(document.getElementById('rememberAiKey')?.checked);
          const p = PROVIDER_PRESETS.find(x => x.id === id);
          window._modalCfg.providerId = id;
          if (p.id !== 'custom') {
            window._modalCfg.name = p.name;
            window._modalCfg.baseUrl = p.baseUrl;
            window._modalCfg.model = p.models[0] || '';
            window._modalCfg.displayName = p.displayName;
          } else {
            window._modalCfg.name = '';
            window._modalCfg.baseUrl = '';
            window._modalCfg.model = '';
            window._modalCfg.displayName = '';
          }
          const inner = document.getElementById('aiModalInner');
          if (inner) inner.innerHTML = aiModalHtml();
        };
        window._toggleKeyVis = (btn) => {
          const inp = document.getElementById('aiKeyInput');
          if (!inp) return;
          const show = inp.type === 'password';
          inp.type = show ? 'text' : 'password';
          btn.innerHTML = iconSvg(show ? 'eyeOff' : 'eye', 16);
        };
        window._toggleModelList = () => {
          const panel = document.getElementById('aiModelList');
          if (!panel) return;
          if (panel.style.display === 'none') { panel.style.display = 'block'; window._renderModelList(); }
          else panel.style.display = 'none';
        };
        window._openModelList = () => {
          const panel = document.getElementById('aiModelList');
          if (!panel) return;
          panel.style.display = 'block';
          window._renderModelList();
          const pid = window._modalCfg.providerId;
          if (!(window._modelCache && window._modelCache[pid] && window._modelCache[pid].length)) {
            const keyInput = document.getElementById('aiKeyInput');
            const urlInput = document.getElementById('aiUrlInput');
            if (keyInput?.value && urlInput?.value) window._fetchModels(true);
          }
        };
        window._renderModelList = renderModelListItems;
        // 自检用：暴露请求组装与单次调用，便于离线脚本验证两种协议的报文格式
        window.__aiDebug = { buildAiRequest, callProviderOnce };
        window._pickModel = (m) => {
          window._modalCfg.model = m;
          const input = document.getElementById('aiModelInput');
          if (input) input.value = m;
          const panel = document.getElementById('aiModelList');
          if (panel) panel.style.display = 'none';
          window._renderModelList();
        };
        window._fetchModels = async (silent) => {
          const cfg = readModalFields();
          const base = String(cfg.baseUrl || '').trim().replace(/\/+$/, '');
          if (!base || !cfg.apiKey) { showToast('请先填写 API 地址和 API Key','error'); return; }
          const protocol = protocolOf(cfg);
          const url = protocol === 'anthropic'
            ? buildAnthropicEndpoint(base).replace(/\/messages$/i, '/models')
            : base.replace(/\/chat\/completions$/i, '') + '/models';
          const btn = document.getElementById('fetchModelsBtn');
          const note = document.getElementById('modelFetchNote');
          if (note) note.textContent = '';
          if (btn) { btn.disabled = true; btn.textContent = '获取中…'; }
          try {
            const data = await fetchWithTimeout(url, {
              headers: protocol === 'anthropic'
                ? { 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true', 'Accept': 'application/json' }
                : { 'Authorization': 'Bearer ' + cfg.apiKey, 'Accept': 'application/json' }
            }, 30000, async res => {
              if (!res.ok) throw new Error('接口返回 ' + res.status);
              return res.json();
            });
            const list = (Array.isArray(data.data) ? data.data.map(m => m.id || m) : []).filter(Boolean);
            if (!list.length) throw new Error('未解析到模型列表');
            window._modelCache = window._modelCache || {};
            window._modelCache[window._modalCfg.providerId] = list;
            window._modalCfg.model = list.includes(cfg.model) ? cfg.model : list[0];
            const mi = document.getElementById('aiModelInput');
            if (mi) mi.value = window._modalCfg.model;
            if (!silent) showToast(`已获取 ${list.length} 个可用模型`,'success');
            window._renderModelList();
          } catch (e) {
            if (note) note.textContent = '获取失败：' + (e.message || e);
            if (!silent) showToast('获取模型失败：' + (e.message || e),'error');
          } finally {
            if (btn) { btn.disabled = false; btn.textContent = '获取供应商可用模型'; }
          }
        };
        window._toggleRegList = () => {
          const el = document.getElementById('regList');
          if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none';
        };
        window._saveAiConfigModal = () => {
          const cfg = readModalFields();
          if (!cfg.baseUrl || !cfg.model) { showToast('请填写 API 地址和模型名称','error'); return; }
          cfg.displayName = cfg.displayName || cfg.model;
          appState.aiConfig = cfg;
          appState.apiKey = cfg.apiKey;
          if (!saveAiConfigToStorage(cfg)) return;
          closeModal();
          updateAiSummary();
          showToast('AI 配置已保存：' + cfg.name + ' / ' + cfg.displayName,'success');
        };

        // 详情编辑
        window._addQuestion = (type) => {
          const newQ = type==='single'?{q:'新题目',opts:['选项A','选项B','选项C','选项D'],ans:null}:
                       type==='multi'?{q:'新题目',opts:['选项A','选项B','选项C','选项D'],ans:null}:
                       type==='judge'?{q:'新题目',ans:null}:
                       type==='fill'?{q:'新题目',ans:null}:
                       {q:'新题目',a:''};
          window._editableQuestions[type].push(newQ);
          document.getElementById('detailEditor').innerHTML = renderDetailEditor();
          bindDetailEditorEvents();
        };
        window._deleteQuestion = (idx) => {
          const all = [];
          for (let type of ['single','multi','judge','fill','short']) {
            (window._editableQuestions[type]||[]).forEach((q, i) => all.push({ type, index: i }));
          }
          const item = all[idx];
          window._editableQuestions[item.type].splice(item.index, 1);
          document.getElementById('detailEditor').innerHTML = renderDetailEditor();
          bindDetailEditorEvents();
        };
        window._updateQ = (idx, field, value) => {
          const all = [];
          for (let type of ['single','multi','judge','fill','short']) {
            (window._editableQuestions[type]||[]).forEach((q, i) => all.push({ type, index: i, question: q }));
          }
          const item = all[idx];
          if (field === 'opts' && typeof value === 'string') {
            const previous = item.question.opts || [];
            const next = value.split(/\r?\n/).map(s=>s.trim());
            const indices = Array.isArray(item.question.ans) ? item.question.ans : [item.question.ans];
            if (indices.every(Number.isInteger)) {
              const mapped = indices.map(i => next.map((text, j) => text && text === previous[i] ? j : -1).filter(j => j >= 0));
              item.question.ans = mapped.every(matches => matches.length === 1)
                ? (item.type === 'multi' ? mapped.map(matches => matches[0]) : mapped[0][0]) : null;
            }
            value = next;
          }
          window._editableQuestions[item.type][item.index][field] = value;
        };
        window._saveEdits = () => {
          window._parsedQuestions = normalizeParsedQuestions(window._editableQuestions);
          window._editableQuestions = JSON.parse(JSON.stringify(window._parsedQuestions));
          displayPreview(window._parsedQuestions);
          document.getElementById('detailEditor').style.display = 'none';
          showToast('修改已保存','success');
        };
      }

      // ================= 详情编辑渲染 =================
      function renderDetailEditor() {
        const all = [];
        for (let type of ['single','multi','judge','fill','short']) {
          (window._editableQuestions[type]||[]).forEach((q, i) => all.push({ type, index: i, question: q }));
        }
        let html = `<div class="space-y-4"><h3 class="font-semibold">题目详情编辑</h3><div class="flex gap-2 mb-3 flex-wrap"><button class="btn-ghost text-sm" onclick="window._addQuestion('single')">＋单选</button><button class="btn-ghost text-sm" onclick="window._addQuestion('multi')">＋多选</button><button class="btn-ghost text-sm" onclick="window._addQuestion('judge')">＋判断</button><button class="btn-ghost text-sm" onclick="window._addQuestion('fill')">＋填空</button><button class="btn-ghost text-sm" onclick="window._addQuestion('short')">＋简答</button></div>`;
        all.forEach((item, idx) => {
          const q = item.question;
          html += `<div class="card-elegant p-3" id="editQ-${idx}">
            <div class="flex justify-between"><span class="tag-pill tag-${item.type}">${TYPE_NAMES[item.type]||item.type} #${item.index+1}${questionNeedsReview(item.type, q)?' · 待核对':''}</span><button class="btn-ghost text-sm" onclick="window._deleteQuestion(${idx})" style="color:var(--red)">删除</button></div>
            <label class="text-xs">题干</label><input class="input-elegant text-sm" value="${escapeHtml(q.q)}" oninput="window._updateQ(${idx},'q',this.value)">
            ${item.type==='single'||item.type==='multi'?`<div class="mt-2"><label class="text-xs">选项（每行一个，可包含逗号）</label><textarea class="input-elegant text-sm" oninput="window._updateQ(${idx},'opts',this.value)">${escapeHtml((q.opts||[]).join('\n'))}</textarea></div>`:''}
            ${item.type==='single'?`<label class="text-xs">答案索引（A=0，B=1，依此类推）</label><input class="input-elegant text-sm w-20" type="number" min="0" value="${q.ans ?? ''}" oninput="window._updateQ(${idx},'ans',this.value===''?null:Number(this.value))">`:''}
            ${item.type==='multi'?`<label class="text-xs">答案索引（逗号分隔，如 0,2）</label><input class="input-elegant text-sm" value="${Array.isArray(q.ans)?q.ans.join(','):''}" oninput="window._updateQ(${idx},'ans',this.value.trim()?this.value.split(',').map(x=>x.trim()):null)">`:''}
            ${item.type==='judge'?`<label class="text-xs">答案</label><select class="input-elegant text-sm" onchange="window._updateQ(${idx},'ans',this.value===''?null:this.value==='true')"><option value="" ${q.ans===null?'selected':''}>待核对</option><option ${q.ans===true?'selected':''} value="true">正确</option><option ${q.ans===false?'selected':''} value="false">错误</option></select>`:''}
            ${item.type==='fill'?`<label class="text-xs">答案</label><input class="input-elegant text-sm" value="${escapeHtml(q.ans)}" oninput="window._updateQ(${idx},'ans',this.value)">`:''}
            ${item.type==='short'?`<label class="text-xs">参考答案</label><textarea class="input-elegant text-sm" oninput="window._updateQ(${idx},'a',this.value)">${escapeHtml(q.a)}</textarea>`:''}
          </div>`;
        });
        html += `<button class="btn-primary mt-3" onclick="window._saveEdits()">保存修改并返回</button></div>`;
        return html;
      }
      function bindDetailEditorEvents() { /* 所有编辑函数已在 bindEvents 中全量绑定 */ }

      function displayPreview(parsed) {
        const area = document.getElementById('previewArea');
        const content = document.getElementById('previewContent');
        if (area) area.style.display = 'block';
        const pending = ['single','multi','judge','fill','short'].reduce((sum,type) => sum + parsed[type].filter(q => questionNeedsReview(type,q)).length, 0);
        if (content) content.innerHTML = `
          <p>单选题：${parsed.single.length} 多选题：${parsed.multi.length} 判断题：${parsed.judge.length} 填空题：${parsed.fill.length} 简答题：${parsed.short.length}</p>
          <p class="mt-1"><strong>总计 ${parsed.single.length+parsed.multi.length+parsed.judge.length+parsed.fill.length+parsed.short.length} 道</strong>${pending?` · <span style="color:var(--orange-text)">${pending} 道答案待核对，暂不参与练习</span>`:''}</p>`;
      }

      // ================= V2：通用题库解析（本地规则 + 多供应商 AI） =================
      const RECOGNITION_SYSTEM_PROMPT = `你是一名专业的题库解析专家。请从用户提供的文本中提取所有题目，严格输出 JSON，不要遗漏、不要编造。

## 一、题型判定规则（最重要）
1. 单选题：题干标有“单选题/单选”，或只有一个选项字母（如答案：A），或问“正确的一项是”。答案必须是 0 开始的选项索引。
2. 多选题：题干标有“多选题/多选/不定项/至少两个/选择所有正确”，或答案字段含有两个及以上字母（如答案：AB、BCD）。即使题干没有写“多选”，只要答案有多个字母，也必须判定为多选。答案输出索引数组。
3. 判断题：题干要求判断对错、有“对/错”“正确/错误”“√/×”，或答案只有“√/×/正确/错误”。判定为判断，不要和单选混淆。
4. 填空题：题干有 “（ ）” “( )” “____” 等空缺，或题目标注“填空”。无选项。
5. 简答题：没有选项、需要文字作答，题目标注“简答/问答/论述/名词解释”，或答案是一整句解释。
6. 注意题号会在大题之间重新从 1 开始：同一段文本里出现多个大题标题（一、单项选择 / 二、多项选择 / 三、判断 / 四、简答）时，按标题判断题型，不要只靠题号。

## 一（二）、常见排版陷阱（必查）
- 选项可能挤在一行且没有空格，如「A.1B.2C.4D.不限」「A.不退还B.未使用区间C.全程D.已乘区间」：必须按字母位置切成 4 个选项，opts 里只保留选项正文，不带「A.」前缀。
- 题干可能被换行截断（「…未满（）周岁儿童应当随同成年人旅」+「行。」）：拼接成完整一句，中间不要加空格。
- 独立的页码（如单独一行的「5」「12」「- 7 -」）不是题目，遇到就跳过。
- 卷子末尾如果出现「参考答案」段落，那里面是答案表（「1.A2.D3.D」「3.√4.×」），不是题目，不要提取成题目；题目本身如果没写答案，ans 就留 null，不要编造。
- 选项字母后面的顿号/句点可能是全角「、」「．」，也可能紧贴正文，都要能分开。

## 二、填空题题干清理规则（非常重要）
如果原文题干中已经写入了答案，必须把答案从题干中删掉，换成空白，再放进 q 字段：
- “路用列车是专为运送铁路自用物资或设备的（路用）列车。答案：路用” → 输出 {"q":"路用列车是专为运送铁路自用物资或设备的（ ）列车。","ans":"路用"}
- “调车工作必须坚持（集中领导）的原则” → 输出 {"q":"调车工作必须坚持（ ）的原则","ans":"集中领导"}
- “___五短声___” → 输出 {"q":"____","ans":"五短声"}
- 答案只允许出现在 ans 字段，q 字段中不允许再出现答案内容。

## 三、输出格式
只输出一个 JSON 对象，不要输出代码块标记、不要输出其他文字。结构必须包含五个数组，没有题目也要输出空数组：
{
  "single": [{"q":"题干","opts":["选项A","选项B","选项C","选项D"],"ans":0}],
  "multi": [{"q":"题干","opts":["选项A","选项B","选项C","选项D"],"ans":[0,2]}],
  "judge": [{"q":"题干","ans":true}],
  "fill": [{"q":"含（ ）的题干","ans":"答案"}],
  "short": [{"q":"题干","a":"参考答案"}]
}
所有字符串用双引号，不要尾随逗号。单选题 ans 用数字索引；多选题 ans 用数字索引数组；判断题 ans 用 true/false。
只返回 JSON，不要输出思考过程、Markdown 或其他说明。`;

      function buildChatEndpoint(base) {
        let b = String(base || '').trim().replace(/\/+$/, '');
        if (!b) return '';
        if (/\/chat\/completions$/i.test(b)) return b;
        return b + '/chat/completions';
      }
      function protocolOf(cfg) {
        const p = PROVIDER_PRESETS.find(x => x.id === (cfg && cfg.providerId));
        return (p && p.protocol) || 'openai';
      }
      // Claude 走 Anthropic Messages 协议：POST {base}/messages，鉴权头是 x-api-key + anthropic-version
      function buildAnthropicEndpoint(base) {
        let b = String(base || '').trim().replace(/\/+$/, '');
        if (!b) return '';
        if (/\/messages$/i.test(b)) return b;
        if (/\/v1$/i.test(b)) return b + '/messages';
        return b + '/v1/messages';
      }
      function looksLikeCorsError(e) {
        const m = String((e && e.message) || e);
        return /failed to fetch|networkerror|load failed|cors|blocked by|mixed content/i.test(m);
      }
      function chunkText(text, maxLen = 3200) {
        const blocks = splitBlocksV2(text);
        const chunks = [];
        let cur = '';
        for (const b of blocks) {
          const joinLen = cur ? cur.length + 2 + b.length : b.length;
          if (b.length > maxLen) {
            if (cur) { chunks.push(cur); cur = ''; }
            for (let p = 0; p < b.length; p += maxLen) chunks.push(b.slice(p, p + maxLen));
          } else if (joinLen > maxLen && cur) { chunks.push(cur); cur = b; }
          else cur = cur ? cur + '\n\n' + b : b;
        }
        if (cur) chunks.push(cur);
        if (!chunks.length && text.trim()) chunks.push(text.trim());
        return chunks;
      }
      function mergeParsedResults(a, b) {
        for (let type of ['single','multi','judge','fill','short']) {
          if (Array.isArray(b[type])) a[type].push(...b[type]);
        }
        return a;
      }
      function dedupeParsedQuestions(parsed) {
        for (let type of ['single','multi','judge','fill','short']) {
          const seen = new Set();
          parsed[type] = (parsed[type] || []).filter(q => {
            const key = type + '::' + String(q.q || '').trim() + '::' + (Array.isArray(q.opts) ? q.opts.join('|') : (q.ans != null ? String(q.ans) : ''));
            if (!q.q || seen.has(key)) return false;
            seen.add(key);
            return true;
          });
        }
        return parsed;
      }
      function parseAnswerIndices(ans, optsLen) {
        const out = [];
        const push = n => {
          if (n === null || n === undefined || String(n).trim() === '') return;
          n = Number(n);
          if (Number.isInteger(n) && n >= 0 && n < optsLen && !out.includes(n)) out.push(n);
        };
        if (Array.isArray(ans)) ans.forEach(push);
        else if (typeof ans === 'number') push(ans);
        else if (typeof ans === 'string') {
          const s = ans.trim();
          if (/,/.test(s)) s.split(',').forEach(x => {
            x = x.trim();
            if (/^[0-9]+$/.test(x)) push(parseInt(x, 10));
            else if (/^[A-H]$/i.test(x)) push(x.toUpperCase().charCodeAt(0) - 65);
          });
          else {
            const letters = s.toUpperCase().replace(/[^A-H0-9]/g, '');
            for (const ch of letters) {
              if (/[0-9]/.test(ch)) push(parseInt(ch, 10));
              else push(ch.charCodeAt(0) - 65);
            }
          }
        }
        return out;
      }
      function parseJudgeAnswer(ans) {
        if (typeof ans === 'boolean') return ans;
        const s = String(ans || '').trim();
        if (/^(true|t|yes|y)$/i.test(s)) return true;
        if (/^(false|f|no|n)$/i.test(s)) return false;
        if (['√','✓','对','正确','是'].includes(s)) return true;
        if (['×','✗','错','错误','否'].includes(s)) return false;
        return null;
      }
      function cleanQuestionText(q) {
        return String(q || '').replace(/[ \t]+/g, ' ').replace(/\n+/g, ' ').trim();
      }
      function stripAnswerFromFillQuestion(q, ansList) {
        let out = String(q || '');
        for (const raw of ansList) {
          const a = String(raw || '').trim();
          if (!a) continue;
          const esc = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          out = out.replace(new RegExp('（\\s*' + esc + '\\s*）', 'g'), '（ ）');
          out = out.replace(new RegExp('\\(\\s*' + esc + '\\s*\\)', 'g'), '( )');
          out = out.replace(new RegExp('【\\s*' + esc + '\\s*】', 'g'), '【 】');
          out = out.replace(new RegExp('_{3,}\\s*' + esc + '\\s*_{3,}', 'g'), '____');
        }
        return out;
      }
      function normalizeParsedQuestions(raw) {
        const out = { single:[], multi:[], judge:[], fill:[], short:[] };
        if (!raw || typeof raw !== 'object') return out;
        const list = key => Array.isArray(raw[key]) ? raw[key] : (raw[key] ? [raw[key]] : []);
        for (const item of list('single')) {
          if (!item || typeof item.q !== 'string' || !item.q.trim()) continue;
          const rawOpts = Array.isArray(item.opts) ? item.opts : [];
          const optionMap = rawOpts.map((o, oldIndex) => ({ text: String(o ?? '').trim(), oldIndex })).filter(o => o.text);
          const opts = optionMap.map(o => o.text);
          if (opts.length < 2) continue;
          const parsed = parseAnswerIndices(item.ans, rawOpts.length);
          const ans = parsed.length === 1 ? optionMap.findIndex(o => o.oldIndex === parsed[0]) : -1;
          out.single.push({ q: cleanQuestionText(item.q), opts, ans: ans >= 0 ? ans : null });
        }
        for (const item of list('multi')) {
          if (!item || typeof item.q !== 'string' || !item.q.trim()) continue;
          const rawOpts = Array.isArray(item.opts) ? item.opts : [];
          const optionMap = rawOpts.map((o, oldIndex) => ({ text: String(o ?? '').trim(), oldIndex })).filter(o => o.text);
          const opts = optionMap.map(o => o.text);
          if (opts.length < 2) continue;
          const parsed = parseAnswerIndices(item.ans, rawOpts.length);
          const ans = parsed.map(i => optionMap.findIndex(o => o.oldIndex === i));
          out.multi.push({ q: cleanQuestionText(item.q), opts, ans: ans.length >= 2 && ans.every(i => i >= 0) ? ans : null });
        }
        for (const item of list('judge')) {
          if (!item || typeof item.q !== 'string' || !item.q.trim()) continue;
          out.judge.push({ q: cleanQuestionText(item.q), ans: parseJudgeAnswer(item.ans) });
        }
        for (const item of list('fill')) {
          if (!item || typeof item.q !== 'string' || !item.q.trim()) continue;
          let ansList = Array.isArray(item.ans) ? item.ans : String(item.ans == null ? '' : item.ans).split('|');
          ansList = ansList.map(s => String(s).trim()).filter(Boolean);
          out.fill.push({ q: cleanQuestionText(stripAnswerFromFillQuestion(item.q, ansList)), ans: ansList.length ? ansList.join('|') : null });
        }
        for (const item of list('short')) {
          if (!item || typeof item.q !== 'string' || !item.q.trim()) continue;
          out.short.push({ q: cleanQuestionText(item.q), a: String(item.a || '').trim() });
        }
        return out;
      }
      function questionNeedsReview(type, q) {
        if (type === 'single') return !Number.isInteger(q.ans) || q.ans < 0 || q.ans >= q.opts.length;
        if (type === 'multi') return !Array.isArray(q.ans) || q.ans.length < 2 || q.ans.some(i => !Number.isInteger(i) || i < 0 || i >= q.opts.length);
        if (type === 'judge') return typeof q.ans !== 'boolean';
        if (type === 'fill') return !String(q.ans || '').trim();
        if (type === 'short') return !String(q.a || '').trim();
        return false;
      }

      function localParseWithKey(text, key) {
        const parsed = normalizeParsedQuestions(parseQuestionsFromTextV2(text));
        window._answerKeyFilled = applyAnswerKey(parsed, key || {});
        return parsed;
      }
      async function doRecognitionV2(text) {
        const prepped = prepareRecognitionText(text);
        window._recognitionPrepared = prepped;
        const mode = window._recognitionMode || 'ai';
        if (mode === 'local') {
          window._recognitionUsedFallback = false;
          return localParseWithKey(prepped.text, prepped.key);
        }
        return await aiRecognitionV2(prepped.text, prepped.key);
      }

      // ========== V2：AI 识别（流式响应） ==========
      async function aiRecognitionV2(text, key) {
        const cfg = appState.aiConfig || loadAiConfig();
        appState.aiConfig = cfg;
        const statusEl = document.getElementById('uploadStatus');
        if (!cfg.baseUrl || !cfg.model) {
          showToast('请先在「AI 模型配置」中选择供应商并保存','error');
          window._recognitionUsedFallback = true;
          return localParseWithKey(text, key);
        }
        if (!cfg.apiKey) {
          showToast('未填写 API Key，已改用本地规则识别','error');
          if (statusEl) statusEl.innerHTML = '<span style="color:orange">未填写 API Key，已自动切换本地规则识别。</span>';
          window._recognitionUsedFallback = true;
          return localParseWithKey(text, key);
        }
        const modelLabel = cfg.displayName || cfg.model;
        if (statusEl) statusEl.innerHTML = '<span>正在调用 ' + escapeHtml(cfg.name) + '（' + escapeHtml(modelLabel) + '）识别<span id="chunkStatus"></span>…</span>';

        try {
          throwIfRecognitionCancelled();
          const chunks = chunkText(text);
          const merged = { single:[], multi:[], judge:[], fill:[], short:[] };
          // 单块：取流式内容 → 去掉思考段/围栏 → 抓最外层 JSON → 归一化
          const parseOne = async (sourceText) => {
            const { content } = await callProviderOnce(sourceText, cfg);
            let cleanContent = String(content || '').replace(/<thinking>[\s\S]*?<\/thinking>/gi, '').trim();
            cleanContent = cleanContent.replace(/```json\s*|```/g, '').trim();
            const jsonMatch = cleanContent.match(/\{[\s\S]*\}/);
            if (!jsonMatch) throw new Error('未找到有效的 JSON 对象');
            return normalizeParsedQuestions(robustJSONParse(jsonMatch[0]));
          };
          let failedChunks = 0;
          for (let i = 0; i < chunks.length; i++) {
            throwIfRecognitionCancelled();
            const cs = document.getElementById('chunkStatus');
            if (cs && chunks.length > 1) cs.textContent = '（' + (i + 1) + '/' + chunks.length + ' 段）';
            let done = false;
            let lastErr = null;
            // 输出被截断是这条链路上最常见的失败（模型写 JSON 写到一半就到 max_tokens），
            // 第一次失败后把本段再对半切开重试，而不是整份文件降级成本地规则。
            for (let attempt = 0; attempt < 2 && !done; attempt++) {
              const sources = attempt === 0
                ? [chunks[i]]
                : chunkText(chunks[i], Math.max(600, Math.ceil(chunks[i].length / 2)));
              try {
                for (const src of sources) {
                  throwIfRecognitionCancelled();
                  mergeParsedResults(merged, await parseOne(src));
                }
                done = true;
              } catch (e) {
                lastErr = e;
                if (recognitionController?.signal.aborted || e?.message === '识别已取消' || e?.noRetry) throw e;
                if (attempt === 0) await new Promise(r => setTimeout(r, 500));
              }
            }
            if (!done) {
              failedChunks++;
              console.warn('第 ' + (i + 1) + '/' + chunks.length + ' 段识别失败：', lastErr?.message || lastErr);
            }
          }
          const result = dedupeParsedQuestions(merged);
          // 题干里通常不带答案，卷子末尾的「参考答案」才是唯一来源；按题型内序号合并进来
          window._answerKeyFilled = applyAnswerKey(result, key || {});
          const total = result.single.length + result.multi.length + result.judge.length + result.fill.length + result.short.length;
          if (!total) throw new Error(failedChunks ? '模型返回内容被截断，未能解析出题目' : '模型没有识别出任何题目');
          return result;
        } catch (error) {
          if (recognitionController?.signal.aborted || error?.message === '识别已取消') throw error;
          console.error('AI识别异常:', error);
          window._recognitionUsedFallback = true;
          if (statusEl) statusEl.innerHTML = '<span style="color:orange">AI识别失败：' + escapeHtml(error.message || error) + '。已自动切换本地规则识别。</span>';
          if (looksLikeCorsError(error)) {
            showToast('浏览器直连失败（很可能是 CORS 限制）。可换供应商，或在高级设置中填写反向代理地址；本次已改用本地识别。','error');
          } else {
            showToast('AI识别失败，已自动切换本地规则识别','error');
          }
          return localParseWithKey(text, key);
        }
      }

      // 单次调用：优先流式；仅在尚未收到任何内容时降级非流式，避免重复请求和计费
      // 组装一次请求（协议适配的唯一出口）：OpenAI Chat Completions 与 Anthropic Messages 两种格式
      function buildAiRequest(text, cfg, stream) {
        const protocol = protocolOf(cfg);
        const base = cfg.proxyUrl || cfg.baseUrl;
        const endpoint = protocol === 'anthropic' ? buildAnthropicEndpoint(base) : buildChatEndpoint(base);
        if (!endpoint) throw new Error('API 地址为空');
        const userText = '请提取以下文本中的所有题目：\n\n' + text;
        const maxTokens = cfg.maxTokens || 8000;
        const headers = { 'Content-Type': 'application/json' };
        if (protocol === 'anthropic') {
          if (cfg.apiKey) headers['x-api-key'] = cfg.apiKey;
          headers['anthropic-version'] = '2023-06-01';
          // 浏览器直连 Anthropic 需要这个头；走反向代理时由代理注入，避免多带一个 CORS 预检字段
          if (!cfg.proxyUrl) headers['anthropic-dangerous-direct-browser-access'] = 'true';
        } else if (cfg.apiKey) {
          headers['Authorization'] = 'Bearer ' + cfg.apiKey;
        }
        const body = protocol === 'anthropic'
          ? JSON.stringify({
            model: cfg.model,
            max_tokens: maxTokens,
            temperature: 0.1,
            system: RECOGNITION_SYSTEM_PROMPT,
            messages: [{ role: 'user', content: [{ type: 'text', text: userText }] }],
            stream,
          })
          : JSON.stringify({
            model: cfg.model,
            messages: [
              { role: 'system', content: RECOGNITION_SYSTEM_PROMPT },
              { role: 'user', content: userText },
            ],
            temperature: 0.1, max_tokens: maxTokens, stream,
          });
        return { protocol, endpoint, headers, body };
      }

      async function callProviderOnce(text, cfg) {
        const streamReq = buildAiRequest(text, cfg, true);
        const plainReq = buildAiRequest(text, cfg, false);
        const protocol = streamReq.protocol;
        const endpoint = streamReq.endpoint;
        const headers = streamReq.headers;
        let streamedThinkLen = 0;
        let receivedAny = false;
        const readStream = async (response) => {
          if (!response.body || !response.body.getReader) throw new Error('当前浏览器不支持流式读取');
          const reader = response.body.getReader();
          const decoder = new TextDecoder('utf-8');
          let buf = '', content = '', reasoning = '';
          const onData = (line) => {
            const t = line.trim();
            if (!t.startsWith('data:')) return;
            const payload = t.slice(5).trim();
            if (!payload || payload === '[DONE]') return;
            let j;
            try { j = JSON.parse(payload); } catch (e) { return; }
            if (protocol === 'anthropic') {
              // Anthropic SSE：content_block_delta → delta.text_delta / thinking_delta
              if (j.type === 'content_block_delta' && j.delta) {
                if (typeof j.delta.text === 'string' && j.delta.text) { receivedAny = true; content += j.delta.text; }
                else if (typeof j.delta.thinking === 'string' && j.delta.thinking) {
                  receivedAny = true; reasoning += j.delta.thinking; streamedThinkLen += j.delta.thinking.length;
                }
              }
              return;
            }
            const delta = (j.choices && j.choices[0] && j.choices[0].delta) || {};
            if (typeof delta.reasoning_content === 'string' && delta.reasoning_content) {
              receivedAny = true;
              reasoning += delta.reasoning_content;
              streamedThinkLen += delta.reasoning_content.length;
            }
            if (typeof delta.content === 'string' && delta.content) { receivedAny = true; content += delta.content; }
          };
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            let idx;
            while ((idx = buf.indexOf('\n')) >= 0) {
              onData(buf.slice(0, idx));
              buf = buf.slice(idx + 1);
            }
          }
          if (buf.trim()) onData(buf);
          if (content || reasoning) return { content, reasoning, streamedThinkLen };
          throw new Error('模型未返回有效内容（可尝试更换模型）');
        };
        const readPlain = async (response) => {
          const data = await response.json();
          if (protocol === 'anthropic') {
            const blocks = Array.isArray(data.content) ? data.content : [];
            const textOut = blocks.filter(b => b && b.type === 'text').map(b => b.text || '').join('');
            const thinkOut = blocks.filter(b => b && (b.type === 'thinking' || b.type === 'redacted_thinking'))
              .map(b => b.thinking || '').join('');
            if (!textOut) throw new Error('模型未返回有效内容（可尝试更换模型）');
            return { content: textOut, reasoning: thinkOut, streamedThinkLen: 0 };
          }
          const msg = (data.choices && data.choices[0] && data.choices[0].message) || {};
          const content = msg.content;
          if (!content) throw new Error('模型未返回有效内容（可尝试更换模型）');
          return { content, reasoning: msg.reasoning_content || msg.reasoning || '', streamedThinkLen: 0 };
        };
        const onResponse = async (response) => {
          if (!response.ok) {
            const body = await response.text().catch(() => '');
            const error = new Error('接口返回 ' + response.status + ' ' + body.slice(0, 200));
            error.noRetry = true;
            throw error;
          }
          return readStream(response);
        };
        try {
          return await fetchWithTimeout(endpoint, {
            method: 'POST', headers, body: streamReq.body, signal: recognitionController?.signal,
          }, 90000, onResponse);
        } catch (e) {
          if (e.noRetry || receivedAny || recognitionController?.signal.aborted || looksLikeCorsError(e)) throw e;
          return await fetchWithTimeout(endpoint, {
            method: 'POST', headers, body: plainReq.body, signal: recognitionController?.signal,
          }, 90000, async (response) => {
            if (!response.ok) {
              const body = await response.text().catch(() => '');
              throw new Error('接口返回 ' + response.status + ' ' + body.slice(0, 200));
            }
            return readPlain(response);
          });
        }
      }

      // ========== V2：本地规则识别（增强版） ==========
      // 题型小标题 → 题型；同一份卷子里题号会在每个大题下重新从 1 开始，
      // 不带上下文时「（）」结尾的判断题会被误判成填空，所以切块时要把所属大题一起带上。
      function sectionKindOfHeader(line) {
        const t = String(line || '').trim();
        if (!/^[（(]?[一二三四五六七八九十]{1,3}[）)]?\s*[、.．]/.test(t)) return null;
        if (/单项选择|单选/.test(t)) return 'single';
        if (/多项选择|不定项|多选/.test(t)) return 'multi';
        if (/判断|是非/.test(t)) return 'judge';
        if (/填空/.test(t)) return 'fill';
        if (/简答|问答|论述|名词解释|综合题|计算题|案例分析/.test(t)) return 'short';
        return null;
      }
      function sectionHeaders(text) {
        const heads = [];
        const re = /^[ \t]*([（(]?[一二三四五六七八九十]{1,3}[）)]?\s*[、.．][^\n]{0,60})$/gm;
        let m;
        while ((m = re.exec(text)) !== null) {
          const kind = sectionKindOfHeader(m[1]);
          if (kind) heads.push({ index: m.index, kind });
        }
        return heads;
      }
      function splitBlockObjectsV2(text) {
        const src = String(text || '');
        const heads = sectionHeaders(src);
        const marks = [];
        // OCR 经常把上一题的最后一行选项和下一题的题号粘在同一行，所以题号后面跟空格/右括号也要能切块
        const regex = /(?:^|\n|[\s）)】》])\s*(\d{1,3})[、．.)）]\s*/gm;
        let m;
        while ((m = regex.exec(src)) !== null) {
          const pos = m.index;
          if (!marks.length || pos - marks[marks.length - 1] > 5) marks.push(pos);
        }
        const cuts = [];
        for (const h of heads) cuts.push({ pos: h.index, header: true });
        for (const pos of marks) cuts.push({ pos, header: false });
        cuts.sort((a, b) => a.pos - b.pos || (a.header ? -1 : 1));
        const blocks = [];
        for (let i = 0; i < cuts.length; i++) {
          // 大题标题本身不是题目，但它是一个硬边界：不切的话会粘到上一题最后一个选项后面
          if (cuts[i].header) continue;
          const start = cuts[i].pos;
          const end = i + 1 < cuts.length ? cuts[i + 1].pos : src.length;
          // 题号前可能残留上一题行尾的「）」「】」或者空白，切块后要剥掉，
          // 否则题干开头会带一个孤零零的右括号（下一块同理会被截掉对应的左括号）。
          const body = src.slice(start, end).trim()
            .replace(/^[\s）)】》〉]+/, '')
            .replace(/[\s（(【《〈]+$/, '')
            .trim();
          if (!body) continue;
          let section = null;
          for (const h of heads) { if (h.index <= start) section = h.kind; else break; }
          blocks.push({ text: body, section });
        }
        if (!blocks.length && src.trim()) blocks.push({ text: src.trim(), section: null });
        return blocks;
      }
      function splitBlocksV2(text) {
        return splitBlockObjectsV2(text).map(b => b.text);
      }
      function extractOptionsV2(trimmed) {
        // 兼容「（A）(A) A、 A. A)」以及 OCR 把选项并进同一行的情况；
        // 老版本只认行首的裸字母，遇到全角（A）就一个选项都取不到 → 整题被判成填空。
        const options = [];
        const re = /(?:[（(【《〈＜«]\s*([A-H])\s*[）)】》〉]|(?:^|[\n\s])\s*([A-H])\s*[.、．:：)）])\s*/g;
        const matches = [];
        let m;
        while ((m = re.exec(trimmed)) !== null) matches.push({ index: m.index, len: m[0].length, letter: m[1] || m[2] });
        const seq = [];
        for (const mt of matches) {
          if (!seq.length) { if (mt.letter === 'A' || mt.letter === 'B') seq.push(mt); }
          else if (mt.letter.charCodeAt(0) > seq[seq.length - 1].letter.charCodeAt(0)) seq.push(mt);
        }
        if (seq.length < 2) return [];
        for (let i = 0; i < seq.length; i++) {
          const start = seq[i].index + seq[i].len;
          const end = i + 1 < seq.length ? seq[i + 1].index : trimmed.length;
          options.push(trimmed.slice(start, end)
            .replace(/\s*(?:标准答案|参考答案|答案)\s*[：:][\s\S]*$/i, '')
            .replace(/\s*\n+\s*/g, ' ').trim());
        }
        return options.filter(Boolean);
      }
      function extractAnswerIndicesV2(trimmed) {
        const m = trimmed.match(/(?:标准答案|参考答案|答案)\s*[：:]\s*([A-Ha-h,，、\s]+)/i);
        if (!m) return [];
        const cleaned = m[1].toUpperCase().replace(/[^A-H]/g, '');
        return cleaned.split('').map(c => c.charCodeAt(0) - 65).filter(i => i >= 0);
      }
      function extractJudgeAnswerV2(trimmed) {
        const line = trimmed.match(/(?:标准答案|参考答案|答案)\s*[：:]\s*(√|×|✓|✗|正确|错误|对|错|[TF])/i);
        if (line) return ['√','✓','对','正确','t','T'].includes(line[1]);
        const bracket = trimmed.match(/[（(]\s*(√|×|✓|✗|正确|错误|对|错)\s*[）)]/);
        if (bracket) return ['√','✓','对','正确'].includes(bracket[1]);
        return null;
      }
      function extractFillAnswerV2(trimmed, hasLetterOptions) {
        if (hasLetterOptions) return '';
        const line = trimmed.match(/(?:标准答案|参考答案|答案)\s*[：:]\s*([^\n]+)/i);
        if (line) return line[1].trim();
        const underline = trimmed.match(/_{3,}\s*([^_]{1,40}?)\s*_{3,}/);
        if (underline) return underline[1].trim();
        const bracket = trimmed.match(/[（(【]\s*([^（）()【】\s]{1,40})\s*[）)】]/);
        if (bracket) return bracket[1].trim();
        return '';
      }
      function extractShortAnswerV2(trimmed) {
        const m1 = trimmed.match(/答\s*[：:]\s*([\s\S]+)/i);
        if (m1) return m1[1].trim();
        const m2 = trimmed.match(/(?:标准答案|参考答案|答案)\s*[：:]\s*([\s\S]+)/i);
        if (m2) return m2[1].trim();
        return '';
      }
      function cleanChoiceQuestionV2(trimmed) {
        let q = trimmed;
        q = q.replace(/(?:标准答案|参考答案|答案)\s*[：:]\s*[^\n]*/gi, '');
        q = q.replace(/[（(]\s*(?:√|×|✓|✗|正确|错误|对|错)\s*[）)]/g, '（ ）');
        q = q.replace(/(?:[（(【《〈＜«]\s*[A-H]\s*[）)】》〉]|(?:^|[\n\s])\s*[A-H]\s*[.、．:：)）])[^\n]*/g, ' ');
        q = q.replace(/(?:^|\n)\s*\d{1,3}[、．.)）]\s*/, ' ');
        q = q.replace(/[【\[]\s*(单选题|多项选择题|多选题|单项选择|单项选择题|不定项选择题?|判断题|填空题|简答题|问答题)\s*[】\]]?/g, ' ');
        return cleanQuestionText(q);
      }
      function cleanFillQuestionV2(trimmed, ans) {
        let q = trimmed;
        q = q.replace(/(?:标准答案|参考答案|答案)\s*[：:]\s*[^\n]*/gi, '');
        if (ans) q = stripAnswerFromFillQuestion(q, [ans]);
        q = q.replace(/[（(【]\s*[^（）()【】]{0,40}\s*[）)】]/g, m => /^[（(【]\s*[）)】]$/.test(m.replace(/\s/g, '')) ? m : (/[（(]/.test(m) ? '（ ）' : '【 】'));
        q = q.replace(/(?:^|\n)\s*\d{1,3}[、．.)）]\s*/, ' ');
        q = q.replace(/[【\[]\s*填空题?\s*[】\]]?/g, ' ');
        return cleanQuestionText(q);
      }
      // 判断题题干尾部常带一个空的「（）」，去掉才不会把判断答成填空
      function cleanJudgeQuestionV2(trimmed) {
        let q = trimmed
          .replace(/(?:标准答案|参考答案|答案)\s*[：:]\s*[^\n]*/gi, '')
          .replace(/(?:^|\n)\s*\d{1,3}[、．.)）]\s*/, ' ')
          .replace(/[【\[]\s*判断题?\s*[】\]]?/g, ' ');
        q = q.replace(/[（(]\s*(?:√|×|✓|✗|正确|错误|对|错)?\s*[）)]\s*$/g, '').trim();
        return cleanQuestionText(q);
      }
      function identifyBlockV2(block, section) {
        const sec = section || null;
        const trimmed = String(block || '').trim();
        if (!trimmed || trimmed.length < 3) return null;
        const options = extractOptionsV2(trimmed);
        const hasLetterOptions = options.length >= 2;
        const answerIndices = extractAnswerIndicesV2(trimmed);
        const judgeAns = extractJudgeAnswerV2(trimmed);
        const fillAns = extractFillAnswerV2(trimmed, hasLetterOptions);
        const shortAns = extractShortAnswerV2(trimmed);
        const explicitMulti = /多选题|多项选择|不定项|多选/.test(trimmed);
        const explicitSingle = /单选题|单项选择|单选/.test(trimmed);
        const explicitJudge = /判断题|判断对错|是非题/.test(trimmed);
        const isFill = (/填空|___|____|（\s*）|\(\s*\)|【\s*】|[（(【][^（）()【】]{1,40}[）)】]/.test(trimmed)) && !hasLetterOptions;
        const isShort = /简答|问答|论述|名词解释/.test(trimmed) && !hasLetterOptions;
        // 大题标题已经说明题型时（同一份卷子里题号每个大题都从 1 重新开始），
        // 直接按大题走，避免「（）结尾 → 填空」这类误判。
        if (sec === 'judge') {
          return { type: 'judge', data: { q: cleanJudgeQuestionV2(trimmed), ans: judgeAns } };
        }
        if (sec === 'short') {
          const sq = trimmed
            .replace(/(?:标准答案|参考答案|答案|答)\s*[：:]\s*[\s\S]*$/i, '')
            .replace(/(?:^|\n)\s*\d{1,3}[、．.)）]\s*/, ' ');
          return { type: 'short', data: { q: cleanQuestionText(sq), a: shortAns || '' } };
        }
        if (sec === 'single' || sec === 'multi') {
          if (!hasLetterOptions) {
            return { type: sec, data: { q: cleanChoiceQuestionV2(trimmed), opts: [], ans: null } };
          }
          const idxs = answerIndices.length ? answerIndices : null;
          if (sec === 'multi') return { type: 'multi', data: { q: cleanChoiceQuestionV2(trimmed), opts: options, ans: idxs } };
          return { type: 'single', data: { q: cleanChoiceQuestionV2(trimmed), opts: options, ans: idxs ? idxs[0] : null } };
        }
        if (sec === 'fill') {
          const a = fillAns || null;
          return { type: 'fill', data: { q: cleanFillQuestionV2(trimmed, a), ans: a } };
        }
        if (explicitJudge || (judgeAns !== null && !hasLetterOptions && !explicitMulti && !isFill)) {
          return { type: 'judge', data: { q: cleanChoiceQuestionV2(trimmed), ans: judgeAns } };
        }
        if (isFill || (fillAns && /___|（\s*）|\(\s*\)|【\s*】|[（(【][^（）()【】]{1,40}[）)】]/.test(trimmed) && !hasLetterOptions && !explicitJudge && !explicitMulti)) {
          const cleanedAns = fillAns || null;
          return { type: 'fill', data: { q: cleanFillQuestionV2(trimmed, cleanedAns), ans: cleanedAns } };
        }
        if (hasLetterOptions) {
          if (explicitMulti || answerIndices.length > 1) {
            return { type: 'multi', data: { q: cleanChoiceQuestionV2(trimmed), opts: options, ans: answerIndices.length ? answerIndices : null } };
          }
          return { type: 'single', data: { q: cleanChoiceQuestionV2(trimmed), opts: options, ans: answerIndices.length ? answerIndices[0] : null } };
        }
        if (isShort || shortAns) {
          return { type: 'short', data: { q: cleanQuestionText(trimmed.replace(/(?:标准答案|参考答案|答案|答)\s*[：:]\s*[\s\S]*$/i, '')), a: shortAns || '' } };
        }
        return null;
      }
      function parseQuestionsFromTextV2(text) {
        const result = { single:[], multi:[], judge:[], fill:[], short:[] };
        for (const block of splitBlockObjectsV2(text)) {
          const qObj = identifyBlockV2(block.text, block.section);
          if (qObj) result[qObj.type].push(qObj.data);
        }
        return dedupeParsedQuestions(normalizeParsedQuestions(result));
      }

      // ========== 文本清洗：去页码 / 拆粘连选项 / 跨行合并 / 答案表合并 ==========
      // 扫描版或 WPS 导出的 PDF 里，选项经常挤在一行且没有空格（「A.1B.2C.4D.不限」），
      // 题号也可能和上一题的行尾粘在一起；这里先做一轮结构修复，再交给解析器。
      function isBarePageNumber(line) {
        return /^\s*[-—–]?\s*\d{1,3}\s*[-—–]?\s*$/.test(line);
      }
      function lineEndsComplete(line) {
        const t = String(line || '').trimEnd();
        if (!t) return true;
        if (/[。！？；：!?;:]$/.test(t)) return true;
        if (/[）)】」』”"]$/.test(t)) return true;
        return false;
      }
      function splitGluedOptions(line) {
        const s = String(line || '');
        const cuts = [];
        let wanted = null;
        const re = /([A-H])\s*[.、．)）:：]/g;
        let m;
        // 只按字母严格递增认切点；允许从任意字母起切（跨行回来的一行可能只剩「C.…D.…」），
        // 至少要切出 2 段才动手，纯题干里偶尔出现的「B.」不会被误拆。
        while ((m = re.exec(s)) !== null) {
          const letter = m[1].charCodeAt(0) - 65;
          if (wanted === null) { wanted = letter; cuts.push(m.index); continue; }
          if (letter !== wanted + 1) continue;
          cuts.push(m.index);
          wanted = letter;
        }
        if (cuts.length < 2) return [s];
        const out = [];
        if (cuts[0] > 0) {
          const head = s.slice(0, cuts[0]).trim();
          if (head) out.push(head);
        }
        for (let i = 0; i < cuts.length; i++) {
          const end = i + 1 < cuts.length ? cuts[i + 1] : s.length;
          const piece = s.slice(cuts[i], end).trim();
          if (piece) out.push(piece);
        }
        return out;
      }
      function normalizeSourceText(raw) {
        const text = String(raw || '')
          .replace(/\r\n?/g, '\n')
          .replace(/[\u00a0\u3000\t]/g, ' ')
          .replace(/[ ]{2,}/g, ' ');
        const pieces = [];
        for (const rawLine of text.split('\n')) {
          const line = rawLine.trim();
          if (!line) { pieces.push({ blank: true }); continue; }
          if (isBarePageNumber(line)) continue;
          pieces.push({ text: line });
        }
        const out = [];
        for (const p of pieces) {
          if (p.blank) { out.push(''); continue; }
          const t = p.text;
          const prevIdx = out.length - 1;
          const prev = prevIdx >= 0 ? out[prevIdx] : '';
          const startsNew = /^\d{1,3}\s*[、．.)）]/.test(t)
            || /^[A-H]\s*[.、．)）:：]/.test(t)
            || /^[（(]?[一二三四五六七八九十]{1,3}[）)]?\s*[、.．]/.test(t)
            || /^(?:参考答案|答案与解析|参考答案与解析)\s*$/.test(t);
          const isBlankMarker = /^[（(【]\s*[）)】]$/.test(t) || /^_{2,}$/.test(t);
          if (prev && !startsNew && (!lineEndsComplete(prev) || isBlankMarker)) {
            out[prevIdx] = prev + t;
          } else {
            out.push(t);
          }
        }
        // 拆粘连选项要放在「跨行合并」之后：PDF 换行常把「C.…运到 / 期限终了次日D.…」
        // 拆成两行，先合并成一条逻辑行，才能按 A→B→C→D 认出 D 的位置。
        const finalLines = [];
        for (const line of out) {
          if (!line) { finalLines.push(''); continue; }
          for (const part of splitGluedOptions(line)) finalLines.push(part);
        }
        return finalLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
      }
      function parseJudgeToken(token) {
        const t = String(token || '').trim();
        if (/^(√|✓|对|正确|T|t)$/.test(t)) return true;
        if (/^(×|✗|X|x|错|错误|F|f)$/.test(t)) return false;
        return null;
      }
      function splitAnswerKeySection(text) {
        const src = String(text || '');
        const m = src.search(/(?:^|\n)\s*(?:参考答案|答案与解析|参考答案与解析)\s*(?:\n|$)/);
        if (m < 0) return { text: src, keyText: '' };
        return { text: src.slice(0, m), keyText: src.slice(m) };
      }
      function parseAnswerKey(keyText) {
        const key = { single: {}, multi: {}, judge: {}, short: {} };
        if (!keyText) return key;
        const heads = sectionHeaders(keyText);
        for (let i = 0; i < heads.length; i++) {
          const start = heads[i].index;
          const end = i + 1 < heads.length ? heads[i + 1].index : keyText.length;
          const body = keyText.slice(start, end);
          const kind = heads[i].kind;
          if (kind === 'single' || kind === 'multi') {
            const re = /(\d{1,3})\s*[.、．)）]\s*([A-H]{1,6})(?![A-Za-z])/g;
            let m;
            while ((m = re.exec(body)) !== null) {
              const n = parseInt(m[1], 10);
              const idx = m[2].toUpperCase().split('').map(c => c.charCodeAt(0) - 65);
              if (kind === 'single') key.single[n] = idx;
              else key.multi[n] = idx;
            }
          } else if (kind === 'judge') {
            const re = /(\d{1,3})\s*[.、．)）]\s*(√|×|✓|✗|对|错|正确|错误|T|F)(?![A-Za-z])/gi;
            let m;
            while ((m = re.exec(body)) !== null) key.judge[parseInt(m[1], 10)] = parseJudgeToken(m[2]);
          } else if (kind === 'short') {
            const re = /(?:^|\n)\s*(\d{1,3})\s*[.、．)）]\s*([\s\S]*?)(?=\n\s*\d{1,3}\s*[.、．)）]|$)/g;
            let m;
            while ((m = re.exec(body)) !== null) {
              const n = parseInt(m[1], 10);
              const a = m[2].replace(/\s*\n\s*/g, '').trim();
              if (a) key.short[n] = a;
            }
          }
        }
        return key;
      }
      function applyAnswerKey(parsed, key) {
        if (!parsed || !key) return 0;
        let filled = 0;
        const assign = (list, table, mapOne) => {
          list.forEach((q, i) => {
            const v = table[i + 1];
            if (v === undefined || v === null) return;
            if (mapOne) mapOne(q, v, () => filled++);
          });
        };
        assign(parsed.single, key.single, (q, idx, hit) => {
          const i = idx[0];
          if (Number.isInteger(i) && i >= 0 && i < (q.opts || []).length) { q.ans = i; hit(); }
        });
        assign(parsed.multi, key.multi, (q, idx, hit) => {
          const len = (q.opts || []).length;
          if (idx.length && idx.every(i => Number.isInteger(i) && i >= 0 && i < len)) { q.ans = idx.slice(); hit(); }
        });
        assign(parsed.judge, key.judge, (q, v, hit) => {
          if (typeof v === 'boolean') { q.ans = v; hit(); }
        });
        assign(parsed.short, key.short, (q, v, hit) => {
          if (!String(q.a || '').trim() && v) { q.a = v; hit(); }
        });
        // 答案表按「题型内序号」对齐，题量对不上说明中间漏题了，答案会错位——提示一下别盲信
        const expect = type => Object.keys(key[type] || {}).length;
        const misaligned = ['single','multi','judge'].some(type => {
          const want = expect(type);
          const got = (parsed[type] || []).length;
          return want > 0 && got !== want;
        });
        window._answerKeyMisaligned = misaligned;
        return filled;
      }
      function prepareRecognitionText(raw) {
        const normalized = normalizeSourceText(raw);
        const { text, keyText } = splitAnswerKeySection(normalized);
        return { text: text.trim(), keyText, key: parseAnswerKey(keyText) };
      }

      // ========== 文件文本提取 ==========
      function readFileAsText(file) {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result || '');
          reader.onerror = reject;
          reader.readAsText(file, 'UTF-8');
        });
      }
      async function extractDocx(file) {
        await ensureLibrary('mammoth');
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = async () => {
            try {
              if (typeof mammoth !== 'undefined') {
                const result = await mammoth.extractRawText({ arrayBuffer: reader.result });
                resolve(result.value || '');
              } else resolve('');
            } catch(e) { reject(e); }
          };
          reader.onerror = reject;
          reader.readAsArrayBuffer(file);
        });
      }
      async function extractExcel(file) {
        await ensureLibrary('xlsx');
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            try {
              if (typeof XLSX !== 'undefined') {
                const wb = XLSX.read(new Uint8Array(reader.result), { type: 'array' });
                let text = '';
                wb.SheetNames.forEach(name => text += XLSX.utils.sheet_to_csv(wb.Sheets[name]) + '\n');
                resolve(text);
              } else resolve('');
            } catch(e) { reject(e); }
          };
          reader.onerror = reject;
          reader.readAsArrayBuffer(file);
        });
      }
      // ===== 图片型 PDF 兜底：pdf.js 取不到文字层时，页面内 OCR（tesseract.js） =====
      const OCR_CDN = {
        workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',
        corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.0/',
        langPath: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/chi_sim@1.0.0/4.0.0_best_int'
      };
      function setUploadStatus(html) {
        const el = document.getElementById('uploadStatus');
        if (el) el.innerHTML = html;
      }
      function readFileBuffer(file) {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(new Uint8Array(reader.result));
          reader.onerror = reject;
          reader.readAsArrayBuffer(file);
        });
      }
      // pdf.js 给的是逐字形条目（WPS 导出的卷子每个字一个 Tj + TD），直接 join(' ') 会得到
      // 「1 . 新 生 凭 录 取 …」「A . 1 B . 2」，题号和选项全部认不出来。
      // 所以按坐标重排：同一 y 归一行（容差半个字高），行内按 x 排序拼接；
      // 只有字距超过 1.15 个字宽（真正的一个空格）时才补空格，避免把选项字母和值拆开。
      function rebuildPageText(items) {
        const lines = [];
        for (const it of items) {
          if (!it || typeof it.str !== 'string' || !it.str.trim()) continue;
          const tf = it.transform || [1, 0, 0, 1, 0, 0];
          const x = tf[4];
          const y = tf[5];
          const h = Math.abs(it.height || tf[3] || 10);
          const tol = Math.max(1.6, h * 0.45);
          let hit = null;
          for (const ln of lines) {
            if (Math.abs(ln.y - y) <= tol) { hit = ln; break; }
          }
          if (!hit) { hit = { y, items: [] }; lines.push(hit); }
          hit.items.push({ x, w: it.width || 0, str: it.str });
        }
        lines.sort((a, b) => b.y - a.y);
        return lines.map(ln => {
          ln.items.sort((a, b) => a.x - b.x);
          let out = '';
          let endX = null;
          let prevW = 0;
          for (const g of ln.items) {
            if (endX !== null) {
              const gap = g.x - endX;
              if (gap > Math.max(4, prevW * 1.15) && !/\s$/.test(out)) out += ' ';
            }
            out += g.str;
            endX = g.x + (g.w || 0);
            prevW = g.w || prevW;
          }
          return out.trimEnd();
        }).join('\n');
      }
      async function extractPdfTextLayer(file) {
        await ensureLibrary('pdf');
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        const pdf = await pdfjsLib.getDocument({ data: await readFileBuffer(file) }).promise;
        if (pdf.numPages > 100) throw new Error('PDF 超过 100 页，请拆分后再识别');
        const pages = [];
        for (let i=1; i<=pdf.numPages; i++) {
          throwIfRecognitionCancelled();
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          throwIfRecognitionCancelled();
          const pageText = rebuildPageText(content.items);
          if (pageText.trim()) pages.push(pageText);
        }
        return pages.join('\n');
      }
      // 双栏检测：只统计「横跨整幅的长行」上的墨，这样页眉/页脚/水印不会污染栏间空白的判断；
      // 再在中间 1/3 找最空的一列（不是找最长空段——个别残墨会把空段切断），两侧都确实有字才切。
      function ocrColumnRanges(img, w, h) {
        const ink = new Array(w).fill(0);
        let longRows = 0;
        for (let y = Math.round(h * 0.05); y < Math.round(h * 0.96); y++) {
          const row = y * w * 4;
          let mn = -1, mx = -1;
          for (let x = 0; x < w; x++) {
            const i = row + x * 4;
            if (img[i] < 160 && img[i+1] < 160 && img[i+2] < 160) { if (mn < 0) mn = x; mx = x; }
          }
          if (mn < 0 || (mx - mn) < w * 0.6) continue;
          longRows++;
          for (let x = mn; x <= mx; x++) {
            const i = row + x * 4;
            if (img[i] < 160 && img[i+1] < 160 && img[i+2] < 160) ink[x]++;
          }
        }
        if (longRows < 20) return [[0, w]];
        const R = 6, s = new Array(w).fill(0);
        for (let x = 0; x < w; x++) {
          let acc = 0, n = 0;
          for (let k = -R; k <= R; k++) { const j = x + k; if (j >= 0 && j < w) { acc += ink[j]; n++; } }
          s[x] = acc / n;
        }
        const lo = Math.round(w * 0.33), hi = Math.round(w * 0.67);
        let xm = lo;
        for (let x = lo; x <= hi; x++) if (s[x] < s[xm]) xm = x;
        const lim = Math.max(0.5, s[xm] * 2.5);
        let a = xm, b = xm;
        while (a > Math.round(w * 0.15) && s[a - 1] <= lim) a--;
        while (b < Math.round(w * 0.85) && s[b + 1] <= lim) b++;
        const mean = arr => arr.length ? arr.reduce((p, c) => p + c, 0) / arr.length : 0;
        const L = mean(s.slice(Math.max(0, a - Math.round(w * 0.1)), a));
        const Rt = mean(s.slice(b, Math.min(w, b + Math.round(w * 0.1))));
        const ok = (b - a) >= w * 0.005 && s[xm] <= Math.max(0.5, Math.min(L, Rt) * 0.15) && L >= 8 && Rt >= 8;
        return ok ? [[0, a], [b, w]] : [[0, w]];
      }
      // 黄底 = 正确答案：按 OCR 行框在画布上采样黄色占比
      function ocrYellowRatio(img, w, x0, y0, x1, y1) {
        let yellow = 0, total = 0;
        const xe = Math.min(w, Math.ceil(x1));
        for (let y = Math.max(0, Math.floor(y0)); y < Math.ceil(y1); y++) {
          const row = y * w * 4;
          for (let x = Math.max(0, Math.floor(x0)); x < xe; x++) {
            const i = row + x * 4;
            total++;
            if (img[i] > 240 && img[i+1] > 240 && img[i+2] < 80) yellow++;
          }
        }
        return total ? yellow / total : 0;
      }
      // 逐行输出；命中的选项行后面补「答案：X」，让本地规则也能判成单选并带上正确答案
      function ocrOptionLetter(s) {
        const head = s.slice(0, 10);
        const bracketed = /[（(【《〈＜«]\s*([A-H])\s*[）)】》〉]/.exec(head);
        if (bracketed) return bracketed[1];
        const bare = /^[\s“”"'']*([A-H])\s*[.、．:：)）]/.exec(head);
        return bare ? bare[1] : '';
      }
      function ocrLinesWithAnswers(data, img, w, offsetX) {
        if (!data.lines || !data.lines.length) return data.text || '';
        const out = [];
        let optIdx = 0;
        let pendingAns = '';
        const flushAns = () => { if (pendingAns && out.length) { out[out.length - 1] += ' 答案：' + pendingAns; pendingAns = ''; } };
        for (const l of data.lines) {
          let s = (l.text || '').trim();
          if (!s) { continue; }
          const isQ = /^\d{1,3}\s*[、.．]/.test(s);
          const letter = isQ ? '' : (ocrOptionLetter(s) || (/[（(【《〈＜«]\s*[A-H]\s*[）)】》〉]/.test(s.slice(0, 10)) ? ('ABCDEFGH'[optIdx] || '') : ''));
          if (isQ) optIdx = 0;
          // 折行的续行先贴回上一行，再落答案，否则「答案：X」会插进选项中间
          if (!isQ && !letter && out.length) { out[out.length - 1] += s; continue; }
          flushAns();
          if (letter && l.bbox) {
            optIdx++;
            const b = l.bbox;
            if (ocrYellowRatio(img, w, b.x0 + offsetX, b.y0, b.x1 + offsetX, b.y1) > 0.35) pendingAns = letter;
          }
          out.push(s);
        }
        flushAns();
        return out.join('\n');
      }
      function ocrCrop(canvas, x0, x1) {
        const c = document.createElement('canvas');
        c.width = x1 - x0; c.height = canvas.height;
        c.getContext('2d').drawImage(canvas, x0, 0, x1 - x0, canvas.height, 0, 0, x1 - x0, canvas.height);
        return c;
      }
      // 逐页渲染成 canvas 再 OCR；tesseract 首次会下载中文模型（约 1.7MB，之后走 IndexedDB 缓存）
      async function ocrPdf(file) {
        await ensureLibrary('pdf');
        await ensureLibrary('tesseract');
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        const pdf = await pdfjsLib.getDocument({ data: await readFileBuffer(file) }).promise;
        if (pdf.numPages > 100) throw new Error('PDF 超过 100 页，请拆分后再识别');
        const startedAt = Date.now();
        setUploadStatus('<span>检测到图片型 PDF，正在加载中文 OCR 模型…（首次约 3.5MB，请稍候）</span>');
        const worker = await Tesseract.createWorker('chi_sim', 1, OCR_CDN);
        recognitionWorker = worker;
        let text = '';
        try {
          for (let i=1; i<=pdf.numPages; i++) {
            throwIfRecognitionCancelled();
            const secs = Math.round((Date.now() - startedAt) / 1000);
            setUploadStatus(`<span style="color:var(--accent)">图片型 PDF，正在识别… 第 ${i}/${pdf.numPages} 页（已用 ${secs} 秒，请勿关闭页面）</span>`);
            const page = await pdf.getPage(i);
            const viewport = page.getViewport({ scale: 2 });
            const canvas = document.createElement('canvas');
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            const ctx = canvas.getContext('2d');
            await page.render({ canvasContext: ctx, viewport }).promise;
            throwIfRecognitionCancelled();
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            // 双栏试卷按栏切开分别识别，否则 tesseract 会把左右两栏串成一行
            for (const [x0, x1] of ocrColumnRanges(imgData, canvas.width, canvas.height)) {
              const target = (x0 === 0 && x1 === canvas.width) ? canvas : ocrCrop(canvas, x0, x1);
              const { data } = await worker.recognize(target);
              throwIfRecognitionCancelled();
              text += ocrLinesWithAnswers(data, imgData, canvas.width, x0) + '\n';
            }
            canvas.width = 0; canvas.height = 0;
          }
        } finally {
          try { await worker.terminate(); } catch(e) {}
          if (recognitionWorker === worker) recognitionWorker = null;
        }
        return text;
      }
      async function extractPdf(file) {
        const layer = await extractPdfTextLayer(file);
        if (layer.replace(/\s/g, '').length >= 20) return layer;  // 有文字层，零成本
        return await ocrPdf(file);                                 // 图片型 PDF，走 OCR 兜底
      }
      function readTextSmart(file) {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const buf = reader.result;
              if (typeof TextDecoder !== 'undefined') {
                try { resolve(new TextDecoder('utf-8', { fatal: true }).decode(buf)); }
                catch (e) {
                  try { resolve(new TextDecoder('gbk').decode(buf)); }
                  catch (e2) { resolve(new TextDecoder('utf-8').decode(buf)); }
                }
              } else resolve('');
            } catch (e) { reject(e); }
          };
          reader.onerror = reject;
          reader.readAsArrayBuffer(file);
        });
      }
      async function extractTextFromFileV2(file) {
        const ext = file.name.split('.').pop().toLowerCase();
        if (ext === 'txt' || ext === 'csv') return readTextSmart(file);
        if (ext === 'doc') throw new Error('旧版 .doc 暂不支持，请用 Word 另存为 .docx 后重新上传');
        if (ext === 'docx') return extractDocx(file);
        if (ext === 'xlsx' || ext === 'xls') return extractExcel(file);
        if (ext === 'pdf') return extractPdf(file);
        return readTextSmart(file);
      }

      // ========== 导入题库 ==========
      async function importParsedQuestionsV2(parsed) {
        const normalized = normalizeParsedQuestions(parsed);
        const total = normalized.single.length + normalized.multi.length + normalized.judge.length + normalized.fill.length + normalized.short.length;
        if (!total) { showToast('没有可导入的有效题目，请检查识别结果','error'); return; }
        const pending = ['single','multi','judge','fill','short'].reduce((sum,type) => sum + normalized[type].filter(q => questionNeedsReview(type,q)).length, 0);
        if (pending) {
          // 练习引擎本来就过滤掉 answer 缺失的题（app.js 的 items.filter(q => !questionNeedsReview(...))），
          // 这里再拦一道只会让整份卷子导不进来，所以改成「照导，练习时自动跳过」。
          showToast(`${pending} 道题答案待核对，已一并导入，练习时会自动跳过`,'error');
          window._pendingImportNote = pending;
        }
        const nameInput = document.getElementById('subjectNameInput');
        const select = document.getElementById('existingSubjectSelect');
        const targetId = select?.value;
        const customName = nameInput?.value?.trim();
        const subjects = Object.assign(Object.create(null), appState.subjects);
        // 合并进已有题库（同名/手选都走这里），返回跳过的重复题数
        const mergeInto = (id) => {
          const sub = { ...appState.subjects[id], questions: { ...appState.subjects[id].questions } };
          subjects[id] = sub;
          let dup = 0;
          for (const type of ['single','multi','judge','fill','short']) {
            sub.questions[type] = [...(sub.questions[type] || [])];
            const existing = new Set(sub.questions[type].map(q => String(q.q || '').trim()));
            const fresh = normalized[type].filter(q => !existing.has(String(q.q || '').trim()));
            dup += normalized[type].length - fresh.length;
            sub.questions[type].push(...fresh);
          }
          return dup;
        };
        let message = '';
        if (targetId && appState.subjects[targetId]) {
          const skipped = mergeInto(targetId);
          message = `已导入 ${total - skipped} 题到「${subjects[targetId].name}」${skipped ? `，跳过重复 ${skipped} 题` : ''}`;
        } else {
          const finalName = customName || `上传题库 ${new Date().toLocaleDateString('zh-CN')}`;
          const sameId = Object.keys(appState.subjects).find(id => appState.subjects[id].name === finalName);
          if (sameId) {
            const merge = confirm(`已存在同名题库「${finalName}」。\n\n确定：合并进去（重复题自动跳过）\n取消：再新建一份同名题库`);
            if (merge) {
              const skipped = mergeInto(sameId);
              message = `已合并到「${subjects[sameId].name}」，导入 ${total - skipped} 题${skipped ? `，跳过重复 ${skipped} 题` : ''}`;
            }
          }
          if (!message) {
            let newId = createSubjectId();
            while (subjects[newId]) newId = createSubjectId();
            subjects[newId] = {
              name: finalName,
              createdAt: new Date().toISOString().split('T')[0],
              questions: { single: normalized.single, multi: normalized.multi, judge: normalized.judge, fill: normalized.fill, short: normalized.short }
            };
            message = `已创建题库「${finalName}」，共 ${total} 题`;
          }
        }
        if (!saveData({ subjects, wrongBook: appState.wrongBook, stats: appState.stats })) return;
        appState.subjects = subjects;
        showToast(message,'success');
        window._parsedQuestions = null;
        window._readyToImport = false;
        window._pendingFiles = null;
        navigateTo('home');
      }

      // ========== JSON 容错解析 ==========
      function robustJSONParse(jsonString) {
        try { return JSON.parse(jsonString); } catch (firstError) { console.warn('初次解析失败，尝试修复JSON...'); }
        let fixed = jsonString;
        fixed = fixed.replace(/(\{|\,)\s*(\w+)\s*\:/g, '$1"$2":');
        fixed = fixed.replace(/\:\s*(\[.*?\])/g, (match, arrStr) => {
          let inner = arrStr.slice(1, -1);
          if (!inner.trim()) return match;
          const parts = inner.split(',');
          const fixedParts = parts.map(p => {
            p = p.trim();
            if (/^".*"$/s.test(p) || /^-?\d+(\.\d+)?$/.test(p) || /^(true|false|null)$/.test(p)) return p;
            return '"' + p.replace(/"/g, '\\"') + '"';
          });
          return ': [' + fixedParts.join(',') + ']';
        });
        fixed = fixed.replace(/,\s*}/g, '}').replace(/,\s*]/g, ']');
        fixed = fixed.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
        try { return JSON.parse(fixed); } catch (e) { throw new Error('JSON解析失败，请检查题库格式或使用本地识别'); }
      }

      // ================= 全局事件 =================
      document.addEventListener('keydown', e => {
        const inField = ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(e.target.tagName) || e.target.isContentEditable || Boolean(e.target.closest?.('[role="button"], [role="tab"]'));
        const modalOpen = (document.getElementById('modalRoot') || {}).style?.display !== 'none';
        if (e.key === 'Escape') {
          if (modalOpen) { closeModal(); return; }
          if (appState.currentView !== 'home') { goBack(); return; }
        }
        if (inField) return;
        if (appState.currentView === 'exam' && !modalOpen) {
          if (e.key === 'ArrowLeft') { e.preventDefault(); window._prevQuestion?.(); }
          else if (e.key === 'ArrowRight') { e.preventDefault(); window._nextQuestion?.(); }
          else if (e.key === ' ') { e.preventDefault(); window._nextQuestion?.(); }
        }
        // 数字键 1-9 直接跳题（仅答题页）
        if (appState.currentView === 'exam' && !modalOpen && /^[1-9]$/.test(e.key)) {
          const i = Number(e.key) - 1;
          if (i < appState.currentQuestions.length) { e.preventDefault(); window._goToQ?.(i); }
        }
      });

      // ================= 移动端左右滑动切题 =================
      (() => {
        let sx = 0, sy = 0, st = 0, tracking = false, locked = false;
        const NO_SWIPE = 'input, textarea, select, [contenteditable="true"], .modal-panel, .upload-zone, #jumpBar, .exam-bar-row, [data-noswipe]';
        const canSwipe = () => appState.currentView === 'exam'
          && ((document.getElementById('modalRoot') || {}).style || {}).display === 'none';
        document.addEventListener('touchstart', e => {
          tracking = false; locked = false;
          if (!canSwipe() || e.touches.length !== 1) return;
          const t = e.target;
          if (t && t.closest && t.closest(NO_SWIPE)) { locked = true; return; }
          sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
          tracking = true;
        }, { passive: true });
        document.addEventListener('touchmove', e => {
          if (!tracking || e.touches.length !== 1) return;
          // 竖向滚动/捏合时放弃本次滑动判定，避免翻页误触
          if (Math.abs(e.touches[0].clientY - sy) > 60) tracking = false;
        }, { passive: true });
        document.addEventListener('touchend', e => {
          if (!tracking || locked) { tracking = false; return; }
          tracking = false;
          const t = e.changedTouches && e.changedTouches[0];
          if (!t) return;
          const dx = t.clientX - sx, dy = t.clientY - sy, dt = Date.now() - st;
          if (dt > 900) return;
          if (Math.abs(dx) < 56) return;
          if (Math.abs(dy) > Math.abs(dx) * 0.7) return;
          if (dx < 0) window._nextQuestion && window._nextQuestion();
          else window._prevQuestion && window._prevQuestion();
        }, { passive: true });
      })();
      document.addEventListener('click', e => {
        const panel = document.getElementById('aiModelList');
        if (panel && panel.style.display !== 'none' && !e.target.closest('.select-wrap')) {
          panel.style.display = 'none';
        }
      });

      document.addEventListener('dragover', e => {
        e.preventDefault();
        const z = document.getElementById('uploadZone');
        if (z && appState.currentView === 'upload') z.classList.add('dragover');
      });
      document.addEventListener('dragleave', e => {
        const z = document.getElementById('uploadZone');
        if (z && !e.relatedTarget) z.classList.remove('dragover');
      });
      document.addEventListener('drop', e => {
        e.preventDefault();
        document.getElementById('uploadZone')?.classList.remove('dragover');
        if (appState.currentView === 'upload' && e.dataTransfer.files.length) {
          const fileInput = document.getElementById('fileInput');
          if (fileInput) {
            const dt = new DataTransfer();
            for (const f of e.dataTransfer.files) dt.items.add(f);
            fileInput.files = dt.files;
            window._handleFileUpload?.({ target: { files: dt.files } });
          }
        }
      });

      // ================= 动效档位 =================
      function motionLevelTitle() {
        const systemReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        const explicitFull = document.body.classList.contains('motion-explicit-full');
        if (appState.motionLevel === 'full' && systemReduced && !explicitFull) return '动效：完整（系统减少动态中，点击启用）';
        return appState.motionLevel === 'full' ? '动效：完整' : appState.motionLevel === 'lite' ? '动效：精简' : '动效：关闭';
      }
      function applyMotionLevel(level, explicitlyFull = false) {
        const b = document.body;
        b.classList.remove('motion-full', 'motion-lite', 'motion-off', 'no-motion');
        b.classList.add('motion-' + level);
        b.classList.toggle('motion-explicit-full', level === 'full' && explicitlyFull);
        appState.motionLevel = level;
        appState.motion = level !== 'off';
      }
      function cycleMotion() {
        const order = ['full', 'lite', 'off'];
        const systemReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        const explicitFull = document.body.classList.contains('motion-explicit-full');
        const enableFullOverride = appState.motionLevel === 'full' && systemReduced && !explicitFull;
        const next = enableFullOverride ? 'full' : order[(order.indexOf(appState.motionLevel) + 1) % 3];
        applyMotionLevel(next, next === 'full');
        localStorage.setItem(MOTION_KEY, next === 'full' ? '2' : next === 'lite' ? '1' : '0');
        const btn = document.getElementById('motionBtn');
        if (btn) {
          btn.classList.toggle('on', next !== 'off');
          btn.title = motionLevelTitle();
          btn.setAttribute('aria-label', motionLevelTitle());
        }
        bindHomeScrollReveal();
        showToast(enableFullOverride ? '已按你的选择启用完整动效' : motionLevelTitle(), 'info');
      }
      window._cycleMotion = cycleMotion;

      // ================= 启动 =================
      function initApp() {
        loadData();
        appState.aiConfig = loadAiConfig();
        appState.apiKey = appState.aiConfig.apiKey;
        appState.darkMode = localStorage.getItem(DARK_KEY) === 'true';
        // 兼容旧值：旧版 '0'=关、'1'=开；新版 '2'=full '1'=lite '0'=off。必须显式处理 '1'（旧=开 / 新=精简）
        const rawMotion = localStorage.getItem(MOTION_KEY);
        appState.motionLevel = rawMotion === '0' ? 'off' : rawMotion === '1' ? 'lite' : 'full';
        appState.motion = appState.motionLevel !== 'off';
        if (appState.darkMode) document.body.classList.add('dark');
        applyMotionLevel(appState.motionLevel, rawMotion === '2');
        renderView();
      }

      initApp();
      console.log('✅ 期末复习系统 v' + APP_VERSION + ' 已就绪（设计令牌 · 三档动效 · 转场 · 跳题条）');
    })();








