/* NGD · Neural Graph Designer
 * Copyright (c) 2026 charlieshu
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * SPDX-License-Identifier: Apache-2.0
 * Original project: https://gitee.com/charlieshu/ngd
 */
/* ============================================================
 * NGD（Neural Graph Designer）构建脚本
 *   node .build/build.js            生成两种形态（单文件 + 多文件工程）
 *   node .build/build.js --single   只生成单文件 index.html
 *   node .build/build.js --multi    只生成多文件工程 app/
 * 源码：.build/template.html（页面骨架 + 内联 CSS）+ .build/js/*.js（逻辑模块）
 * ============================================================ */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const dir = __dirname;
const jsDir = path.join(dir, 'js');
const ORDER = [
  '01-core.js', '01b-view-act.js', '02-render.js', '03-files.js', '04-dialogs.js',
  '05-codegen.js', '06-validate-import.js', '07-bindings.js', '08-subnet.js'
];
const args = process.argv.slice(2);
const onlySingle = args.includes('--single');
const onlyMulti = args.includes('--multi');
const wantSingle = !onlyMulti;
const wantMulti = !onlySingle;

function readModules() {
  const parts = [];
  for (const f of ORDER) {
    const p = path.join(jsDir, f);
    if (!fs.existsSync(p)) { console.error('缺少模块：' + f); process.exit(1); }
    parts.push(`\n/* ==================== ${f} ==================== */\n` + fs.readFileSync(p, 'utf8'));
  }
  const js = parts.join('\n');
  if (/<\/script/i.test(js)) { console.error('JS 中包含 </script，无法内联'); process.exit(1); }
  return js;
}
function readTemplate() {
  const tpl = fs.readFileSync(path.join(dir, 'template.html'), 'utf8');
  if (!tpl.includes('/*__APP_JS__*/')) { console.error('模板缺少 /*__APP_JS__*/ 占位'); process.exit(1); }
  return tpl;
}
function splitCss(tpl) {
  const m = tpl.match(/<style>([\s\S]*?)<\/style>/);
  if (!m) { console.error('模板中没有找到 <style> 块'); process.exit(1); }
  return { css: m[1].trim(), html: tpl.replace(m[0], '/*__APP_CSS__*/') };
}
function checkSyntax(js) {
  const tmp = path.join(dir, '_bundle.check.js');
  fs.writeFileSync(tmp, js, 'utf8');
  try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }); }
  catch (e) { console.error('语法检查失败：\n' + (e.stderr ? e.stderr.toString() : e.message)); process.exit(1); }
  finally { try { fs.unlinkSync(tmp); } catch (_) {} }
  console.log('语法检查通过');
}
function ensureDir(d) { fs.mkdirSync(d, { recursive: true }); }

/* ---------- 单文件分发版 ---------- */
if (wantSingle) {
  const js = readModules();
  const tpl = readTemplate();
  checkSyntax(js);
  const out = tpl.replace('/*__APP_JS__*/', () => js);
  const dest = path.join(dir, '..', 'index.html');
  fs.writeFileSync(dest, out, 'utf8');
  console.log(`单文件版：index.html（${out.split('\n').length} 行，${(Buffer.byteLength(out, 'utf8') / 1024).toFixed(1)} KB）`);
}

/* ---------- 多文件工程版 ---------- */
if (wantMulti) {
  const js = readModules();
  const { css, html } = splitCss(readTemplate());
  checkSyntax(js);
  const appDir = path.join(dir, '..', 'app');
  ensureDir(path.join(appDir, 'assets', 'css'));
  ensureDir(path.join(appDir, 'assets', 'js'));
  fs.writeFileSync(path.join(appDir, 'assets', 'css', 'app.css'), css + '\n', 'utf8');
  for (const f of ORDER) {
    fs.copyFileSync(path.join(jsDir, f), path.join(appDir, 'assets', 'js', f));
  }
  const scriptTags = ORDER.map(f => `<script src="assets/js/${f}"></script>`).join('\n');
  let page = html.replace('/*__APP_CSS__*/', '<link rel="stylesheet" href="assets/css/app.css">');
  if (/<script>\s*\/\*__APP_JS__\*\/\s*<\/script>/.test(page)) {
    page = page.replace(/<script>\s*\/\*__APP_JS__\*\/\s*<\/script>/, () => scriptTags);
  } else {
    page = page.replace('/*__APP_JS__*/', () => scriptTags);
  }
  fs.writeFileSync(path.join(appDir, 'index.html'), page, 'utf8');
  fs.writeFileSync(path.join(appDir, 'assets', 'js', 'README.md'),
    '# 逻辑模块说明（按加载顺序）\n\n' + ORDER.map(f => `- \`${f}\``).join('\n') +
    '\n\n模块以普通 <script> 顺序加载，共享全局作用域，因此不同模块里不能出现重复的顶层 const / let 声明。\n', 'utf8');
  console.log(`多文件版：app/index.html + app/assets/css/app.css + app/assets/js/*.js（${ORDER.length} 个模块）`);
}
