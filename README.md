# 离线双语 EPUB 阅读器

面向 iPhone 的本地 EPUB 阅读器：导入英语电子书，使用 Apple 基础翻译生成简体中文，逐段双语阅读，并导出独立的双语 EPUB。

**导入、整书翻译、阅读、书库管理及双语导出已通过 iPhone 真机验收。**语言包首次准备需要联网；安装独立应用并准备好语言包后，可在飞行模式下完成翻译、阅读和导出。导出的 EPUB 已验证可在 Apple Books 中离线打开。

**动效测试版**：当前分支使用独立应用 `bilingual-reader Motion`，可与已验收稳定版并存。恢复点、动效说明和真机检查见 [动效与恢复](docs/motion.md)。

公开仓库：[Wendyadjn/bilingual-reader](https://github.com/Wendyadjn/bilingual-reader)。

## 现在可以做什么

| 功能 | 当前行为 |
| --- | --- |
| 导入 | 从 iOS“文件”选择 EPUB，本地解包、解析和保存；相同文件不重复导入 |
| 翻译 | 默认 Apple 基础，英语 → 简体中文；支持全书翻译、暂停续译和逐段保存 |
| 双语阅读 | 原文在上、中文在下，字号与行距一致；可切换仅原文、长按高亮段落，轻点显隐工具栏 |
| 翻页与外观 | 连续跨章滚动、横向滑动分页；字号、行距、字体和三种纸张主题可调 |
| 全局外观 | 跟随系统、浅色、深色；与阅读页纸张主题分别设置 |
| 书签与续读 | 本地保存书签和段落位置，退出后继续阅读；左边缘右滑返回 |
| 阅读状态 | 进度达到 100% 自动归入“已读完”，移出欲读清单和“继续阅读” |
| 书库管理 | 网格／列表，按最近阅读、书名、作者、添加时间排序；支持欲读、已读筛选 |
| 单书菜单 | 分享原书、欲读清单、已读标记、重命名、确认移除 |
| 双语导出 | 生成包含目录、原文和译文的新 EPUB，通过系统分享保存到“文件”或交给 Books |
| 样段对比 | 对比 Google、Apple 基础和可用时的 Apple 智能优先；不覆盖正式译文 |

## 在 iPhone 上使用

### 导入和翻译

1. 从手机桌面打开已安装的 **bilingual-reader**，点书库右上角 **＋**，选择本地英语 EPUB。
2. 打开图书，点 **翻译**，确认 **Apple 基础 · 已就绪**，再点 **翻译全书**。
3. 若语言包未就绪，先联网准备。应用内准备一直转圈时，可在系统 **设置 → App → 翻译 → 已下载的语言** 中下载英语、简体中文，然后返回阅读器。
4. 译文会逐步出现在原文下方。可暂停后继续；退出重开后再次启动翻译，会跳过已保存的 Apple 译文。
5. 全书完成后显示 **已完成翻译**，重启后仍能识别完成状态。

准备语言包后，翻译过程不需要连接 Mac、Expo Go、VPN 或在线 AI API。翻译较长图书时保持应用在前台；目前不保证后台持续翻译。

### 阅读和管理

- 点 **Aa** 调整字号、行距、字体、纸张主题，以及滚动／滑动方式。
- 点 **双语／原文** 切换显示；点段落可高亮并暂时只看该段原文。
- 点 **目录** 或 **书签** 跳转；从屏幕左边缘向右滑返回。正文中间的横滑仍用于分页。
- 书库点 **排序与显示** 切换布局和排序；点书封旁 **…** 或长按书封打开单书菜单。
- **移除** 需再次确认，会删除应用内副本、译文、书签和阅读位置；导入前的原文件保留。正在翻译的书需要先暂停。

### 导出双语 EPUB

1. 完成全书翻译，确认没有正在运行的翻译任务。
2. 点阅读页底部 **导出**，或书库 **… → 导出双语 EPUB**。
3. 在分享面板选择 **存储到“文件” → 我的 iPhone**，保存带“**双语版**”的新文件。
4. 在“文件”中长按该 EPUB，选择 **共享 → 图书**，即可用 Apple Books 阅读。也可从导出的分享面板直接选择 Books。

导出使用已保存的有效译文，不重新调用模型。未完成的章节会明确提示补齐，不会悄悄导出缺译文的“双语书”。**分享原书**与**导出双语 EPUB**是两个动作，原 EPUB 不会被覆盖。

为避免接收应用尚未读完文件，分享结束后保留生成副本；后续导出仅清理超过一周的旧生成副本。你另存到“文件”的副本不受清理影响。

## 安装与开发

### 环境要求

- Mac、完整 Xcode、Node.js（版本见 [.nvmrc](.nvmrc)）。
- 当前 Apple 翻译接入需要 **iOS 26.4 或更新版本**；真机已验证 iPhone 17 Pro／iOS 27.0.1，本机使用 Xcode 27.2。
- 安装到自己的 iPhone 可使用免费 Apple 账号和 Xcode Personal Team，无需先购买开发者会员。免费签名到期后需重新安装签名版本。
- **Expo Go 不包含自定义翻译模块**，只能用于部分界面与解析预览，不能验证完整离线功能。

### 第一次取得项目

先安装 [.nvmrc](.nvmrc) 指定主版本的 [Node.js](https://nodejs.org/)。首次安装依赖和构建需要联网。

打开 Mac“终端”（`Command + 空格`，搜索“终端”），依次执行：

```bash
git clone https://github.com/Wendyadjn/bilingual-reader.git
cd bilingual-reader
git switch feat/reader-motion
npm ci
npm run typecheck
npm test
```

已有项目时，进入原项目目录即可，不必重复克隆。`typecheck` 无错误、`npm test` 显示通过，说明本地自动检查正常；当前共有 **52 项测试**。

### 安装到 iPhone

按照 [从零安装教程](docs/iphone-offline-translation.md) 完成 Xcode、原生依赖、Personal Team、设备信任和开发者模式设置。教程包含当前 Mac 的完整项目路径及中文路径兼容处理。

环境准备好后，在项目目录执行：

```bash
# 开发版：用于连接开发服务调试
npm run ios:device

# Release 版：内置程序代码，用于断网冷启动验收
npm run ios:offline
```

开发版需要访问 Mac 开发服务时，可在项目目录运行：

```bash
npx expo start --dev-client
```

本项目曾遇到局域网直连不可用，测试时使用过以下临时通道：

```bash
npx expo start --dev-client --tunnel ngrok --port 8082
```

预览服务用 `Control + C` 停止。独立 Release 版本安装后，可以拔掉数据线，直接从桌面打开；不需要二维码或预览服务。更新时覆盖安装，保留原应用数据；不要先卸载。

### 生成测试书

在项目目录运行：

```bash
npm run sample
```

生成文件位于 `local-data/`：

- `reader-sample.epub`：两章，检查标题、实体、混合文字和换行。
- `continuous-sample.epub`：三章及跨页长段落，检查连续阅读和分页完整性。

打开 Finder，在项目的 `local-data` 文件夹中通过 AirDrop 传到 iPhone，并存入“文件”。再从阅读器的 **＋** 导入。样本没有预置中文答案，需要实际翻译。

## 翻译方案

**Apple 基础是正式整书引擎。**目前支持英语到简体中文。短段落保持完整输入，超过 1000 个 UTF-16 单位时按句与长度边界拆分；译文仍按原段落展示，换行保留。

Apple 译文按来源标识缓存，暂停或失败不会清空已完成结果。旧 Google 译文仅在对应 Apple 译文完整生成并保存后才替换；不保存被替换后的译文历史。

**Google 和 Apple 智能优先保留在“翻译 → 样段对比”。**智能优先是否可请求取决于系统、设备、地区及 Apple Intelligence 状态；它是偏好策略，不能据此保证实际模型身份。在已测小说样段中，Apple 基础整体更适合当前阅读需求，但不代表所有文本都具有同样效果。

目前未接入在线 AI API，没有 API 密钥配置或在线翻译用量费用。翻译并非词典逐词替换，也未提供单词查词功能。

## 技术结构

| 位置 | 职责 |
| --- | --- |
| `App.tsx` | 书库与阅读流程、全局设置及导出操作 |
| `src/screens`、`src/components` | 书库、阅读器、菜单和双语排版 |
| `src/epub` | EPUB 导入解析、原书管理、双语打包与分享 |
| `src/translation` | 整书任务、样段对比、完成状态与原生桥接 |
| `modules/offline-translation/ios` | Apple Translation 与 Google ML Kit |
| `src/reader`、`src/library` | 阅读进度、分页、主题、书库排序与筛选 |
| `src/storage` | SQLite 数据及迁移 |
| `tests` | 自动回归测试 |

使用 Expo SDK 58、React Native、TypeScript、StyleSheet、Expo FileSystem／Document Picker／SQLite／Sharing、JSZip 和 fast-xml-parser。运行脚本和实际依赖版本以 [package.json](package.json) 与锁文件为准。

原 EPUB 单独保存在应用 `Documents/books`，以文件 SHA-256 命名。SQLite 保存章节、有效译文、书签、阅读进度和偏好。书库读取摘要，阅读时逐章加载并预取相邻章节；导出重新打包文字内容，不修改原书。

## 验证与同步

- **真机已通过**：导入、连续阅读与分页、双语排版、主题与手势、书库管理、100% 自动归类、Apple 整书断网翻译、双语 EPUB 断网导出及 Apple Books 打开。
- **自动检查**：EPUB 解析与边界、SQLite 事务和迁移、缓存失效与续译、分页结构、书库操作、导出结构、文件交接及源数据保留。翻译测试使用替代引擎，不能替代真机模型质量评估。
- **GitHub Actions**：每次推送／PR 运行类型检查和测试；iOS 原生构建工作流可手动触发，检查无需签名的编译。

按功能提交到 `main` 并同步 GitHub。不提交电子书、数据库、`node_modules`、环境变量、密钥或签名文件。运行代码更新仍需重新构建并安装，推送 GitHub 不会自动更新手机应用。

## 已知限制

- 面向无 DRM 的文字重排版 EPUB；不支持加密正文、ZIP64、分卷和固定版式。
- 仅提取和导出文字、标题与换行，不复刻图片、复杂 CSS、脚注跳转和复杂表格。书封是本地生成的文字封面。
- 导入最多 20 MB、3000 个 ZIP 条目、声明解压总量 80 MB；单条目最多 10 MB，单个 XML/XHTML 最多约 200 万字符，全书提取文字最多约 400 万字符。
- 章节须为完整 XHTML，不自动修复损坏 HTML；`linear="no"` 的独立附录不进入当前阅读顺序。
- 阅读位置和进度按章节、段落估算。长段落跨页时续读恢复到段落起始页，不保存段内行号。
- 导出结构已做自动验证和 Apple Books 真机测试，尚未运行完整 EPUBCheck；其他阅读器的兼容性需另外验证。

## 详细操作教程

- [Xcode、免费签名与 iPhone 安装](docs/iphone-offline-translation.md)
- [Apple 整书翻译与断网验收](docs/apple-full-book.md)
- [翻译样段对比](docs/apple-translation-test.md)
- [书库管理](docs/library-management.md)
- [双语 EPUB 导出与 Apple Books 复验](docs/bilingual-export.md)
