# TorrentPlayer 简体中文版（中文覆盖层）

本目录是 [torrentplayer/torrentplayer](https://github.com/torrentplayer/torrentplayer) 的**中文覆盖层**：
不改动上游任何源码文件，在构建时把中文字典、鸿蒙字体和注入脚本叠加到上游源码之上，
因此上游每次发布新版本，都可以自动产出一个中文版安装包。

- 上游仓库：<https://github.com/torrentplayer/torrentplayer>（Apache-2.0 / MIT）
- 本仓库：<https://github.com/awpde/torrentplayer>（fork，自动同步上游 `main`）
- 中文版发布页：<https://github.com/awpde/torrentplayer/releases>
- 不内置字体、使用电脑系统默认字体的版本：<https://github.com/awpde/torrentplayer-zh>

## 自动更新机制

| 工作流 | 触发 | 作用 |
| --- | --- | --- |
| [`zh-sync.yml`](../.github/workflows/zh-sync.yml) | 每天 03:23（定时）+ 手动 | 把上游 `main` 合并进本仓库 `main`（只新增 `zh/` 与 `zh-*.yml`，不会冲突） |
| [`zh-release.yml`](../.github/workflows/zh-release.yml) | 每天北京时间 08:00（UTC 00:00）+ 手动 | 发现上游新正式版 → 用上游 tag 源码 + 本仓库 `zh/` 构建 **Windows / Linux** 安装包 → 发布到本仓库 release（tag 形如 `zh-v0.3.3`）；不构建 macOS（需要 macOS 版请用上游官方发布） |

- 中文版 release 的 tag 以 `zh-` 开头，不会触发上游自带的 `v*.*.*` 发布工作流。
- GitHub 定时任务用 UTC，`cron: '0 0 * * *'` 即**北京时间每天 08:00**（平台高峰期可能延迟几分钟到十几分钟启动）；公共仓库若连续 60 天没有任何提交活动，GitHub 会自动暂停定时任务，届时在 Actions 页面重新启用即可（或手动 Run workflow）。
- `zh-release.yml` 只补建缺失的平台：某个平台已有安装包就不重打；Windows 与 Linux 都齐全后自动跳过，直到上游再发新版。需要全量重打时：
  **Actions → 中文版发布 (zh-release) → Run workflow**，勾选 `force`，或填 `tag` 指定上游版本。
- 只构建 **Windows (x64)** 与 **Linux (x64)** 两个平台，**不构建 macOS**（macOS 用户请用上游官方发布）。
- 构建脚本、字体、词典都来自本仓库 `main` 的 `zh/`，所以**改词典不需要重新同步上游**；上游更新后新出现的英文词条会回退为英文显示，不会导致构建失败。

## 目录结构

```
zh/
├── locale.zh.js            # 中英文对照词典（exact 精确整句 + rules 正则规则）
├── i18n.js                 # 运行时 DOM 翻译器（启动扫描 + MutationObserver 跟踪 Svelte 更新）
├── i18n.css                # @font-face 引入鸿蒙字体并覆盖字体栈
├── fonts/
│   ├── HarmonyOS_SansSC_Regular.ttf   # 官方原版字体（未做子集化/转换，遵守许可“不得修改”）
│   ├── HarmonyOS_SansSC_Medium.ttf
│   ├── HarmonyOS_SansSC_Bold.ttf
│   └── LICENSE.txt         # HarmonyOS Sans Fonts License Agreement 全文
└── scripts/
    ├── build-frontend.mjs  # 前端构建 + 把语言包/字体注入 ui/dist + 在「关于」页追加字体声明
    └── make-tauri-config.mjs  # 生成 src-tauri/tauri.zh.conf.json（窗口标题、安装包描述、beforeBuildCommand、字体许可资源）
```

## 翻译是怎么生效的

上游 UI 没有 i18n 框架，文案直接写死在 Svelte 模板与 TS 模块里。为了能“零改动跟随上游”：

1. 构建时 `zh/scripts/build-frontend.mjs` 把 `i18n.js`、`locale.zh.js`、`i18n.css`、`fonts/` 复制进 `ui/dist/zh/`，
   并在 `dist/index.html` 中引入（`<html lang="zh-CN">`、标题改为「TorrentPlayer 中文版」）。
2. 应用启动后 `i18n.js` 遍历整个 DOM：文本节点按 `locale.zh.js` 的 `exact`（整句）→ `rules`（正则）翻译；
   `title` / `placeholder` / `aria-label` / `alt` 等属性同样翻译；` · ` 连接的状态行（如下载状态）逐段翻译。
3. `MutationObserver` 持续监听新增/变化的节点和属性，Svelte 的响应式更新、弹窗、提示都会即时中文化。
4. 未收录的文案保持英文原文——上游改文案、加新功能都不会让构建失败。

## 如何补充/修改翻译

编辑 `zh/locale.zh.js`：

- **固定文案**：在 `exact` 里加一行 `'English text': '中文翻译',`
- **带数字/变量的文案**：在 `rules` 里加一条 `['^正则$', '替换（$1 引用捕获组）'],`
- 词典是运行时加载的普通 JS 文件，**不需要重新编译 Rust**；提交到 `main` 后下次 release 构建自动生效。
- 本地自检（无需浏览器）：

```bash
node -e "
require('./zh/locale.zh.js'); require('./zh/i18n.js');
const t = globalThis.__ZH_TRANSLATE__;
console.log(t('Search'), t('↓ 2.4 MB/s · 14 peers · 37% · 4 min left'));
"
```

## 本地构建中文版

需要 Rust（见上游 `rust-toolchain.toml`）、Node 22、Tauri 对应平台依赖（见上游 `docs/building.md`）：

```bash
node zh/scripts/make-tauri-config.mjs     # 生成 src-tauri/tauri.zh.conf.json
npm --prefix ui run tauri -- build \
  --config src-tauri/tauri.sidecar.conf.json \
  --config src-tauri/tauri.zh.conf.json   # 需先按上游脚本准备 FFmpeg sidecar
```

> 正常发布无需本地构建，交给 GitHub Actions 即可（公开仓库免费）。

## 鸿蒙字体（HarmonyOS Sans）与许可

- 字体来源：华为官方发布的 [HarmonyOS Sans](https://developer.huawei.com/consumer/cn/doc/design-guides/font-0000001828772001)
  （`HarmonyOS-Sans-v2.zip`，SC 字重 Regular / Medium / Bold）。
- 许可要点（[`fonts/LICENSE.txt`](fonts/LICENSE.txt) 全文）：
  - 免费、免版税、可在全球范围使用，可**随软件嵌入、打包、再分发**（可商用）；
  - 需在软件中显著声明使用了 HarmonyOS Sans 字体；
  - **不得修改**字体文件本身 → 本项目直接使用官方原版 TTF，未做子集化或格式转换；
  - 不得单独分发字体本身；须保留版权声明与许可协议。
- 落实方式：
  - 「关于 → 第三方软件」页追加了字体声明（构建时注入 `THIRD_PARTY_NOTICES.md`，源码不改）；
  - 安装包附带 `HarmonyOS-Sans-LICENSE.txt`（`bundle.resources`），仓库内为 `zh/fonts/LICENSE.txt`；
  - 仓库内保留官方 TTF 原文件及许可全文。
- 样式：`i18n.css` 用 `@font-face` 注册 `HarmonyOS Sans SC`（400 / 500 / 600–700），
  `--font-ui` 首选鸿蒙字体，`--font-display` 保留原西文衬线体、中文由鸿蒙字体补齐。

## 已知说明

- 安装包**未做代码签名**（上游亦未公开签名证书）：Windows 会弹 SmartScreen，选择「更多信息 → 仍要运行」即可。
- 少数由 Rust 后端动态拼接的错误/事件文案、以及搜索结果里的分类细分（如 `Movies/HD`）可能仍显示英文，
  欢迎在 `locale.zh.js` 补充规则。
- 上游界面更新后如个别词条失效，页面只会显示英文原文；在 `rules`/`exact` 补一条即可。
