# 离线双语 EPUB 阅读器

在 iPhone 上本地导入 EPUB、双语对照阅读、离线翻译并导出新 EPUB。

## 当前进度

- Step 1：Expo TypeScript 项目初始化，已完成。
- Step 2：本地 EPUB 导入、书架、章节目录、原文预览与持久化，已实现，待 iPhone 真机验收。
- Step 3：双语阅读界面与阅读设置，待实现。
- Step 4：离线翻译模块，待实现；词典只用于占位。
- Step 5：双语 EPUB 导出，待实现。

当前可以导入 EPUB、打开章节原文，关闭应用后保留图书；相同文件不会重复导入。翻译、阅读设置、书签、阅读位置恢复和导出尚未实现。

## 技术结构

使用 Expo、React Native、TypeScript 和 StyleSheet；Document Picker 选择文件，FileSystem 保存文件，SQLite 保存译文、书签与进度，JSZip 解包和打包，fast-xml-parser 解析 XML/XHTML，Sharing 调用系统分享。

`src/screens` 存放书架与原文预览，`src/epub` 负责导入和解析，`src/storage` 负责 SQLite，`src/types` 定义图书结构。后续再添加双语组件和翻译模块。

原 EPUB 保存在应用 Documents/books 下，以文件 SHA-256 命名；SQLite 按章节保存解析结果。书架只加载摘要，打开章节时才读取该章。解析成功并复制原书后，通过事务保存记录；失败时回滚，不留下半本书。路径使用相对文件名，不记录会随 iOS 安装变化的容器绝对路径。

原始 EPUB 单独保留。第一版面向无 DRM、以文字为主的 EPUB。句子或段落作为对照单位，不依赖屏幕视觉换行。

## 第一次在 Mac 上运行

1. 推荐 Node.js 24 LTS。可从 https://nodejs.org/ 获取对应的 macOS 安装包，双击并按提示安装。当前这台 Mac 已有 Node.js，直接从下一步开始；本次也已在现有 Node.js 26 上通过检查。
2. 按 `Command + 空格`，输入“终端”，回车。
3. 复制下面命令并回车，进入项目目录：

   ```bash
   cd "/Users/jianrunlu/Documents/ChatGPT/图书/bilingual-reader"
   ```

4. 输入 `node --version`，确认能显示版本号。第一次在新电脑运行时输入 `npm ci`，等待依赖安装完成；当前 Mac 已安装，无需重复安装。下载依赖需要网络。
5. 输入 `npm run typecheck`，然后输入 `npm test`。前者没有错误，后者显示 8 个测试通过，表示代码检查通过。
6. 在 iPhone 的 App Store 安装 Expo Go，让手机和 Mac 连接同一个可互相访问的 Wi-Fi。
7. 终端输入 `npx expo start --go`，等待二维码出现。使用 iPhone 相机扫描，再点提示在 Expo Go 中打开。首次打开时允许必要的本地网络访问。
8. 预期看到“我的书架”和“＋ 导入 EPUB”。首次打开书架为空，下面按测试步骤导入样本。
9. 停止时回到终端按 `Control + C`。

如提示 Expo Go 不兼容当前 SDK，请记录完整提示，再准备对应的开发构建；不要自行升级或降级一组依赖。连接失败时，反馈终端的错误文字、手机提示和两台设备是否在同一个 Wi-Fi。不要发送密码或密钥。

## Step 2：第一次在 iPhone 测试

1. 在 Mac 的终端进入上面的项目目录，输入 `npm run sample`。这会生成我们自己编写的测试书，不需要下载其他图书。
2. 打开 Finder（程序坞中的蓝白笑脸），按 `Command + Shift + G`，粘贴以下路径后回车：

   ```text
   /Users/jianrunlu/Documents/ChatGPT/图书/bilingual-reader/local-data
   ```

3. 右键 `reader-sample.epub`，选择“共享 → AirDrop”，选择自己的 iPhone。手机收到后选择存入“文件 → 我的 iPhone”下可用的文件夹。若自动打开了图书 App，改用 iCloud Drive 传输：在 Mac Finder 中把样本复制到 iCloud Drive，手机“文件”App 中长按它并选择下载，再复制到“我的 iPhone”下的可用文件夹。
4. 回到 Mac 终端，输入 `npx expo start --go`。保持终端打开、手机和 Mac 连同一 Wi-Fi，用 iPhone 相机扫描二维码，在 Expo Go 中打开。
5. 点“＋ 导入 EPUB”，在系统文件选择器中找到刚才的 `reader-sample.epub`。成功后书架应出现 `Offline Reader Sample`、作者 `Reader Test`、2 个章节。
6. 点这本书，目录应先显示 `Chapter One`，再显示 `Chapter Two`。打开第一章，应看到 `Hello world & friends.` 只出现一次，`First line.` 和 `Second line.` 分成两行，还包含中文和 📚。返回目录，再打开第二章，应看到 `A standalone div.` 和两个列表项。
7. 返回书架，再导入同一个文件，应提示“已在书架中”，书架仍只有一本书。打开文件选择器再取消，书架应保持可操作。
8. 关闭 Expo Go（从手机多任务界面向上划掉），再打开 Expo Go 并进入相同项目；也可以重新扫码。书架中的图书仍在，章节可重新打开。这里验证保存图书，不验证上次滚动位置恢复。
9. 另试一本你自己的无 DRM、文字重排版 EPUB，核对书名、章节顺序和正文。若失败，把图书格式信息及页面错误文字发来。
10. 测试结束回到 Mac 终端，按 `Control + C` 停止服务。若出现红色错误页，把手机错误信息和终端最后一段报错发来，先不要卸载 Expo Go，以免丢失本地测试书架。

这轮预览保持 Wi-Fi；应用处理 EPUB 的流程不调用网络服务，Expo Go 加载开发代码仍需连接 Mac。完整断网冷启动会在独立构建阶段验收。

## 自动测试

`npm test` 覆盖 EPUB 2/3、元数据、spine 顺序、编码路径、嵌套段落、实体和换行、损坏文件、加密正文、文件大小边界，以及 SQLite 写入回滚和关闭连接后重新读取。

导入流程测试还检查取消、重复导入、原文件不被修改、应用副本保存及缓存清理。测试使用本地文件和真实 SQLite 替代 Expo 的原生桥接，iOS 文件选择器、原生文件接口及界面交互仍需真机验证。

## 离线验证边界

Expo Go 开发预览通常需要访问 Mac 的开发服务，不能作为完全离线验收。后续接入原生翻译模块后使用开发构建，最终用内置 JS 与模型的独立构建，在飞行模式下验证导入、翻译、阅读、进度和导出。若模型需要首次下载，必须在离线验收前完成并明确说明。

## GitHub 同步

公开仓库：[Wendyadjn/bilingual-reader](https://github.com/Wendyadjn/bilingual-reader)。本地 `main` 分支通过 `origin` 同步至该仓库。

按功能提交，并在完成检查后推送。提交锁文件；不提交 node_modules、电子书、数据库、环境变量或签名文件。

## 已知限制

导入文件最多 20 MB，ZIP 最多 3000 个条目，声明的解压总量最多 80 MB，单个条目最多 10 MB；单个 XML/XHTML 文本最多约 200 万字符，全书提取文字最多约 400 万字符。暂不支持 ZIP64、分卷、加密正文及固定版式。章节需要结构完整的 XHTML，不自动修复损坏 HTML。仅提取文字，图片、CSS、脚注跳转和复杂表格排版不在本阶段范围内。独立的 `linear="no"` 附录暂不进入章节列表。

初始化使用 Expo SDK 58 官方空白 TypeScript 模板。最新初始化工具存在依赖加载问题，因此改用 `create-expo-app@3.5.3` 获取模板，应用依赖仍由模板和 `expo install` 确定。

安装审计报告有 5 个中等风险依赖项，来自 Expo 工具链的 glob/minimatch 依赖；尚未解决。不运行会跨 SDK 降级的 `npm audit fix --force`，后续跟随兼容的上游修复。
