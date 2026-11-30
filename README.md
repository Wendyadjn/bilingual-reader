# 离线双语 EPUB 阅读器

在 iPhone 上本地导入 EPUB、双语对照阅读、离线翻译并导出新 EPUB。

## 当前进度

- Step 1：Expo TypeScript 项目初始化。
- Step 2：EPUB 导入与解析，待实现。
- Step 3：双语阅读界面与阅读设置，待实现。
- Step 4：离线翻译模块，待实现；词典只用于占位。
- Step 5：双语 EPUB 导出，待实现。

当前页面仅用于确认项目可以启动，尚不支持导入或翻译。

## 技术结构

使用 Expo、React Native、TypeScript 和 StyleSheet；Document Picker 选择文件，FileSystem 保存文件，SQLite 保存译文、书签与进度，JSZip 解包和打包，fast-xml-parser 解析 XML/XHTML，Sharing 调用系统分享。

后续代码按 `src/screens`、`src/components`、`src/epub`、`src/translation`、`src/storage` 和 `src/types` 组织；在实际实现时创建文件。

原始 EPUB 单独保留。第一版面向无 DRM、以文字为主的 EPUB。句子或段落作为对照单位，不依赖屏幕视觉换行。

## 第一次在 Mac 上运行

1. 安装 Node.js 24 LTS。可从 https://nodejs.org/ 获取对应的 macOS 安装包，双击并按提示安装。已有其他版本时，优先使用现有的版本管理器切换，不要盲目覆盖。
2. 按 `Command + 空格`，输入“终端”，回车。
3. 复制下面命令并回车，进入项目目录：

   ```bash
   cd "/Users/jianrunlu/Documents/ChatGPT/图书/bilingual-reader"
   ```

4. 输入 `node --version`，应显示 `v24` 开头的版本。输入 `npm ci`，等待依赖安装完成。第一次安装需要网络。
5. 输入 `npm run typecheck`。没有错误且回到命令提示符，表示类型检查通过。
6. 在 iPhone 的 App Store 安装 Expo Go，让手机和 Mac 连接同一个可互相访问的 Wi-Fi。
7. 终端输入 `npx expo start --go`，等待二维码出现。使用 iPhone 相机扫描，再点提示在 Expo Go 中打开。首次打开时允许必要的本地网络访问。
8. 预期看到“离线双语阅读器”和“项目已就绪，下一步接入 EPUB 导入。”。这只验证启动，不验证阅读和翻译。
9. 停止时回到终端按 `Control + C`。

如提示 Expo Go 不兼容当前 SDK，请记录完整提示，再准备对应的开发构建；不要自行升级或降级一组依赖。连接失败时，反馈终端的错误文字、手机提示和两台设备是否在同一个 Wi-Fi。不要发送密码或密钥。

## 离线验证边界

Expo Go 开发预览通常需要访问 Mac 的开发服务，不能作为完全离线验收。后续接入原生翻译模块后使用开发构建，最终用内置 JS 与模型的独立构建，在飞行模式下验证导入、翻译、阅读、进度和导出。若模型需要首次下载，必须在离线验收前完成并明确说明。

## GitHub 同步

公开仓库：[Wendyadjn/bilingual-reader](https://github.com/Wendyadjn/bilingual-reader)。本地 `main` 分支通过 `origin` 同步至该仓库。

按功能提交，并在完成检查后推送。提交锁文件；不提交 node_modules、电子书、数据库、环境变量或签名文件。

## 已知限制

初始化使用 Expo SDK 58 官方空白 TypeScript 模板。最新初始化工具存在依赖加载问题，因此改用 `create-expo-app@3.5.3` 获取模板，应用依赖仍由模板和 `expo install` 确定。

安装审计报告有 5 个中等风险依赖项，来自 Expo 工具链的 glob/minimatch 依赖；尚未解决。不运行会跨 SDK 降级的 `npm audit fix --force`，后续跟随兼容的上游修复。
