#!/usr/bin/env node
/*
 * 构建中文版前端：等价于在 ui/ 下执行 `npm run build`，然后把中文语言包与鸿蒙字体注入 dist。
 *
 * 不修改上游任何源码文件：
 *  - 仅在构建期间临时给 THIRD_PARTY_NOTICES.md 追加鸿蒙字体声明（打包进「关于」页），构建完自动还原
 *  - ui/dist 里追加 zh/i18n.js、zh/locale.zh.js、zh/i18n.css、zh/fonts/*，并在 index.html 里引入
 *
 * 用法：node zh/scripts/build-frontend.mjs [--skip-build]
 * Tauri 在构建时把它作为 beforeBuildCommand（见 make-tauri-config.mjs 生成的 tauri.zh.conf.json）。
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const root = resolve(scriptDir, '..', '..');
const uiDir = join(root, 'ui');
const distDir = join(uiDir, 'dist');
const zhDir = join(root, 'zh');
const noticesPath = join(root, 'THIRD_PARTY_NOTICES.md');

const HARMONY_MARKER = 'HarmonyOS Sans SC';
const HARMONY_NOTICE = `

## HarmonyOS Sans SC 字体（中文版附加）

本中文版界面使用 **HarmonyOS Sans SC** 字体（HarmonyOS Sans Fonts）。
Copyright 2021 Huawei Device Co., Ltd. 依据 HarmonyOS Sans Fonts License Agreement 授权使用：
可免费商用、可随本软件嵌入与再分发；字体文件未做任何修改，并随安装包附上许可全文
（安装目录下的 HarmonyOS-Sans-LICENSE.txt，仓库内 zh/fonts/LICENSE.txt）。
`;

function run(command, args, options) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited with code ${result.status}`);
  }
}

function inject() {
  // 1) 复制语言包、样式、字体到 dist/zh/
  const target = join(distDir, 'zh');
  mkdirSync(join(target, 'fonts'), { recursive: true });
  for (const file of ['i18n.js', 'locale.zh.js', 'i18n.css']) {
    cpSync(join(zhDir, file), join(target, file));
  }
  for (const font of [
    'HarmonyOS_SansSC_Regular.ttf',
    'HarmonyOS_SansSC_Medium.ttf',
    'HarmonyOS_SansSC_Bold.ttf',
    'LICENSE.txt',
  ]) {
    cpSync(join(zhDir, 'fonts', font), join(target, 'fonts', font));
  }

  // 2) 改写 dist/index.html：语言、标题、样式与脚本引用
  const indexPath = join(distDir, 'index.html');
  let html = readFileSync(indexPath, 'utf8');
  if (!html.includes('/zh/i18n.js')) {
    html = html.replace(/<html([^>]*)lang="[^"]*"/i, '<html$1lang="zh-CN"');
    if (!/lang="zh-CN"/i.test(html)) {
      html = html.replace(/<html/i, '<html lang="zh-CN"');
    }
    html = html.replace(/<title>[^<]*<\/title>/i, '<title>TorrentPlayer 中文版</title>');
    html = html.replace(/<\/head>/i, '    <link rel="stylesheet" href="/zh/i18n.css" />\n  </head>');
    const scripts =
      '    <script src="/zh/locale.zh.js"></script>\n    <script src="/zh/i18n.js"></script>\n  </body>';
    html = html.replace(/<\/body>/i, scripts);
    writeFileSync(indexPath, html, 'utf8');
  }
  console.log('[zh] 已注入中文语言包与鸿蒙字体 -> ui/dist/zh');
}

function main() {
  const skipBuild = process.argv.includes('--skip-build');
  if (!existsSync(join(uiDir, 'node_modules'))) {
    console.log('[zh] ui/node_modules 不存在，先执行 npm ci …');
    run('npm', ['ci', '--no-audit', '--no-fund'], { cwd: uiDir, shell: true });
  }

  // 构建期间给第三方声明追加鸿蒙字体说明（关于页会读取它），结束后还原。
  const originalNotices = existsSync(noticesPath) ? readFileSync(noticesPath, 'utf8') : null;
  let patched = false;
  if (originalNotices !== null && !originalNotices.includes(HARMONY_MARKER)) {
    writeFileSync(noticesPath, originalNotices + HARMONY_NOTICE, 'utf8');
    patched = true;
  }

  try {
    if (!skipBuild) {
      console.log('[zh] 构建前端（vite build）…');
      run('npm', ['run', 'build'], { cwd: uiDir, shell: true });
    }
    if (!existsSync(join(distDir, 'index.html'))) {
      throw new Error('ui/dist/index.html 不存在，前端构建似乎未产出结果');
    }
    inject();
  } finally {
    if (patched && originalNotices !== null) {
      writeFileSync(noticesPath, originalNotices, 'utf8');
    }
  }
}

main();
