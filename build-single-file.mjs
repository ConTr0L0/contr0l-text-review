// 生成单文件版：把 index.html 的 styles.css / app.js 引用替换为内联内容
// 用法：node build-single-file.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(dir, f), 'utf8');

const css = read('styles.css');
const js = read('app.js');
let html = read('index.html');

const banner = '<!-- 期末复习系统 · v1.3.5 | 单文件版（内联 CSS/JS，可直接双击打开） -->';
html = html.replace(/^<!--[\s\S]*?-->\r?\n/, banner + '\n');

const linkRe = /  <link rel="stylesheet" href="styles\.css(?:\?[^"]*)?">/;
const scriptRe = /  <script src="app\.js(?:\?[^"]*)?"><\/script>/;
if (!linkRe.test(html) || !scriptRe.test(html)) {
  throw new Error('index.html 结构变了：找不到 styles.css / app.js 引用行');
}
// 注意：replacement 里必须用函数形式，否则代码里的 $1/$&/$' 会被当成替换模式吃掉
html = html.replace(linkRe, () => '  <style>\n' + css + '\n  </style>');
html = html.replace(scriptRe, () => '  <script>\n' + js + '\n  </script>');

const out = '期末复习-单文件版.html';
writeFileSync(join(dir, out), html, 'utf8');
console.log(`已生成 ${out} · ${(html.length / 1024 / 1024).toFixed(2)} MB · ${html.split('\n').length} 行`);

