# 期末复习系统

把复习资料变成可刷的题库：上传 PDF / Word / Excel / 文本，识别成题目，按题型或综合测试练，自动收错题、看统计。纯前端，无框架、无构建步骤，双击就能用。

**在线使用：<https://contr0l-text-review.netlify.app/>**

![version](https://img.shields.io/badge/version-v1.6.0-blue)
![build](https://img.shields.io/badge/build-none-brightgreen)
![backend](https://img.shields.io/badge/backend-none-lightgrey)
![offline](https://img.shields.io/badge/single--file-offline-success)

![首页](screenshots/home.png)

## 功能

**识别入库**
- 支持 `.pdf` `.docx` `.xlsx` `.xls` `.txt` `.csv` 与直接粘贴文本。
- 两种识别：AI 识别（更准，需 Key）与本地识别（免 Key，离线可用）。
- 文末「参考答案」自动按题型序号合并；识别结果可逐题改题干、选项、答案后再入库。

**题库管理**
- 多题库并存、重命名、同名导入自动提示合并（重复题跳过）。
- 「只看待补答案」逐题补或改答案。

**练习**
- 五种题型单练或综合测试；顺序 / 乱序 / 看题三种模式。
- 题量可选全部、5、10、20 —— **顺序模式下按题库分组顺下去**：这一组做完问「下一组还是重做这一组」，从上次结束的地方继续，走完整库自动回环，不会每次进来都抽到同一批题。
- **自选题目**：自己勾题练，支持搜索题干/选项、全选、清空，只练勾选的那几道。

**答题卡与断点续做**
- 练习页随时打开答题卡：按题型分组列出全部题号，答对绿 / 答错红 / 待自评橙 / 当前题描边，点题号直接跳。
- 一键「清空本次记录」或「查看练习成绩」直接交卷。
- 作答进度自动存在本地，中途退出后从首页「继续练习」或题库页「继续上次练习」接着做；交卷或清空即清除。

| 答题卡 | 自选题目 | 分组做完 |
| --- | --- | --- |
| ![答题卡](screenshots/answercard.png) | ![自选题目](screenshots/pick.png) | ![分组完成](screenshots/group.png) |

**判分与统计**
- 单选、多选、判断即时判定（多选严格全对才得分），简答自评。
- 答错自动进错题本，重练答对自动移出。
- 练习报告：正确率、用时、逐题回顾；另有正确率趋势、练习次数、平均正确率、最佳成绩。

**体验**
- 深色模式；动效三档（完整 / 精简 / 关闭）。
- 移动端：左右滑动切题，320–430px 全宽度适配，横屏与底部安全区都处理过。
- 单文件版：`期末复习-单文件版.html` 把 CSS/JS 内联，断网也能双击打开。

<img src="screenshots/mobile.png" width="330" alt="移动端练习页">

## 快速开始

### 在线使用

打开 <https://contr0l-text-review.netlify.app/>，无需安装。

### 本地运行

1. 克隆仓库，保证 `index.html`、`styles.css`、`app.js` 在同一目录。
2. 双击 `index.html`，或用任意静态服务器打开（`npx serve` 也行）。
3. 上传页选文件或粘贴文本 → 本地识别（免 Key）或 AI 识别。
4. 核对预览、改错，导入新题库或合并到已有题库。
5. 回首页进题库开练；定期「导出备份」。

### 配置 AI 识别

设置里选供应商：DeepSeek、阿里云百炼·通义、智谱 GLM、月之暗面 Kimi、字节跳动·豆包、腾讯混元、硅基流动、百度千帆·文心、OpenAI、Google Gemini、Anthropic Claude、MiniMax、小米 MiMo、OpenRouter，也可填自定义地址。

两种协议自动切换：OpenAI 兼容（`/chat/completions` + Bearer）与 Anthropic Claude（`/messages` + `x-api-key`）。浏览器直连遇 CORS 时，可在高级设置填自己的反向代理地址。

## 识别能力

- PDF 优先解析文字层；纯图片 PDF 退回浏览器内中文 OCR（首次需联网加载语言模型）。
- 针对 WPS「逐字定位」PDF 做过专门修复：按坐标重建行与词、拆开 `A.1B.2C.4D.不限` 这类粘连选项、跨行拆断自动接回。
- AI 识别按 3200 字分块并带 `max_tokens`，单块 JSON 解析失败自动对半重试，不会整份降级。
- 限制：单文件 ≤ 30 MB，PDF ≤ 100 页。识别结果受原排版影响，导入前建议核对。

## 操作

- 桌面：`←` / `→` 切题，数字键 `1`–`9` 跳题，`空格` 下一题。
- 移动端：题干区域左右滑动切题（输入框、跳题条、顶栏横滑区不会误触）。
- 顶栏「答题卡」：分组看题号状态并跳题；「清空本次记录」重置进度，「查看练习成绩」交卷。

## 数据与隐私

- 题库、错题本、统计、主题设置都存在浏览器 `localStorage`（`final_review_data_v1` 等键），没有自建后端。
- 启用 AI 识别时，题目文本会发往你选的供应商或你自填的代理地址。
- 备份 JSON 含题库、错题本、统计，不含 API Key；换浏览器或清缓存前先导出。
- 存储写满时会有明确提示，不会静默丢进度。

## 目录结构

```
index.html                入口页面
styles.css                全部样式（含深色模式与移动端断点）
app.js                    全部逻辑（识别、判分、统计、备份）
build-single-file.mjs     生成单文件版：把 CSS/JS 内联进 index.html
期末复习-单文件版.html      离线可用的单文件版本（构建产物）
CHANGELOG.md              更新日志
screenshots/              README 截图
test-*.mjs                自动化测试（CDP 驱动 Chrome，无需额外依赖）
项目说明.md                实现说明、版本备注、测试记录
```

跑测试（需要本机有 Chrome）：

```bash
node test-smoke-stress.mjs    # 冒烟 + 压力 + 极端压力，48 项
node test-group-custom.mjs    # 分组顺下去 + 自选题目，29 项
node test-mobile.mjs          # 320–430px、横屏、横扫，50 项
node test-answercard.mjs      # 答题卡，13 项
node test-resume-pill.mjs     # 首页续做按钮，10 项
node test-fresh-flow.mjs      # 空库冷启动全流程，10 项
node test-ai-protocols.mjs    # AI 协议与请求构造，17 项
```

## 部署

纯静态，构建命令留空、发布目录为仓库根目录即可；改动 `main` 后 Netlify 自动重新发布。

外链资源（Tailwind CSS、Mammoth、SheetJS、pdf.js、tesseract.js）走 CDN，文档解析与图片 OCR 需要相应网络；断网时会启用内置的基础样式兜底，页面仍可用。

## 更新记录

见 [CHANGELOG.md](CHANGELOG.md)。

## License

个人复习工具，随缘使用。
