# Step 4：在自己的 iPhone 安装并测试离线翻译

当前整书翻译已切换为 Apple 基础，支持英语到简体中文；Google ML Kit 保留在样段对比中。完整断网整书测试见 [Apple 全文验收](apple-full-book.md)。联网下载语言包后，翻译计算在手机上完成，译文逐段保存到 SQLite。可以暂停后继续，重启后也能复用已保存的译文。尚未实现 EPUB 导出。

Expo Go 不包含这个自定义原生模块，需要安装自己的阅读器应用。没有 Apple Developer 付费会员也可以使用 Mac、Xcode 和自己的 Apple 账号安装到自己的 iPhone。以下按第一次操作说明。

## 1. 安装并打开完整 Xcode

1. 在 Mac 打开 App Store，搜索 **Xcode**，选择 Apple 发布的应用并安装。
2. 安装完成后，从“应用程序”打开 Xcode。按提示接受许可并完成首次组件安装，保留 iOS 平台支持。
3. 在菜单栏选择 **Xcode → Settings → Accounts**，点击“＋”，登录自己的 Apple 账号。免费账号通常显示为 **Personal Team**。
4. 按 `Command + 空格`，输入“终端”，回车。依次运行：

   ```bash
   sudo xcode-select --switch /Applications/Xcode.app/Contents/Developer
   xcodebuild -version
   ```

   第一条需要输入 Mac 登录密码，输入时终端不会显示字符，输入完成按回车。第二条应显示完整 Xcode 的版本信息。当前这台 Mac 已安装 Xcode 27.2，并已完成 Release 真机编译和安装。

## 2. 安装原生依赖

1. 仍在终端中输入：

   ```bash
   brew install ruby@3.4
   /opt/homebrew/opt/ruby@3.4/bin/gem install cocoapods -v 1.16.2 --no-document
   ```

2. 进入项目：

   ```bash
   cd "/Users/jianrunlu/Documents/ChatGPT/图书/bilingual-reader"
   ```

3. 依次运行：

   ```bash
   npx expo prebuild --platform ios --no-install
   env LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer /opt/homebrew/opt/ruby@3.4/bin/ruby scripts/install-pods.rb install --project-directory=ios --repo-update
   ```

   当前这台 Apple Silicon Mac 使用以上兼容工具版本，脚本处理中文项目路径的 UTF-8 编码。等待完成。这一步需要网络，会下载 Google ML Kit 等 iOS 编译依赖。不要添加 `--clean`，以免清除后面在 Xcode 中保存的签名设置。

4. 打开 Finder，按 `Command + Shift + G`，粘贴：

   ```text
   /Users/jianrunlu/Documents/ChatGPT/图书/bilingual-reader/ios
   ```

5. 双击当前生成的 **bilingualreaderMotion.xcworkspace**（稳定版为 `bilingualreader.xcworkspace`），不要打开 `.xcodeproj`。

## 3. 设置免费签名与连接手机

1. 用数据线连接 iPhone 和 Mac。解锁手机；如果询问是否信任电脑，选择“信任”。
2. Xcode 左侧点击蓝色的 **bilingualreaderMotion** 项目图标，在中间选择 **TARGETS → bilingualreaderMotion**（稳定版名称为 `bilingualreader`）。
3. 打开 **Signing & Capabilities**，勾选 **Automatically manage signing**。
4. **Team** 选择自己的 **Personal Team**。动效版 Bundle Identifier 默认为 `com.wendyadjn.bilingualreader.motion`（稳定版为 `com.wendyadjn.bilingualreader`）；若 Xcode 明确提示已被占用，可以在末尾加一段自己的字母后再试。
5. Xcode 顶部运行目标选择连接的 iPhone。若列表中暂时没有手机，在菜单 **Xcode → Open Developer Tool → Device Hub** 中选择手机并等待配对完成；旧版 Xcode 的入口是 **Window → Devices and Simulators**。
6. 在 iPhone 打开 **设置 → 隐私与安全性 → 开发者模式**，开启并按提示重启、确认。如果该选项尚未出现，先完成上一步 Xcode 的设备连接。

## 4. 安装开发版并打开项目

1. 回到 Mac 终端的项目目录，运行：

   ```bash
   npm run ios:device
   ```

2. 如果要求选择设备，选择自己的 iPhone。若出现签名错误，回到 Xcode 检查上面的 Team 和自动签名设置。
3. 成功后，手机会出现一个独立的 **bilingual-reader** 应用。首次若提示“未受信任的开发者”，在手机 **设置 → 通用 → VPN 与设备管理 → 开发者 App** 中选择自己的 Apple 账号并信任，保持联网完成验证后再打开。它与 Expo Go 的书库分开，需要在新应用里重新导入 EPUB；Expo Go 原来的数据仍保留。
4. 当前 Wi-Fi 的局域网连接曾失败，使用已授权的 ngrok 通道。先停止旧的预览服务：自己终端中的服务按 `Control + C`；若服务由 Codex 启动，让 Codex 停止并切换为开发版。
5. 在项目目录运行：

   ```bash
   npx expo start --dev-client --tunnel ngrok --port 8082
   ```

6. 等待 `Tunnel ready` 和新二维码，用 iPhone 相机扫描。这次应打开新安装的阅读器开发版。保持 Mac 唤醒并联网。

## 5. 测试实际翻译与暂停续译

1. 在阅读器书库点击“＋”，从手机“文件”中导入英语 EPUB。可使用 `local-data/reader-sample.epub`，也可以使用已有的无 DRM 英语图书。
2. 打开图书，点击底部 **翻译**。
3. 保持手机连接 Wi-Fi，点击 **准备 Apple 语言包**，等待状态变为“已下载”。下载失败会显示错误，不会用伪译文替代。
4. 点击 **翻译全书**，观察章节和段落计数。
5. 点击“暂停”，等待变为“已暂停”，再点击 **翻译全书** 继续。已完成段落会从缓存读取。
6. 关闭面板，确认中文出现在对应原文下。每个章节完成、暂停或出现错误时，当前已保存结果会刷新到阅读器；未完成的段落保持原文。
7. 分别测试“滚动”“滑动”。章节加入译文后，分页会按当前文字重新排版，阅读锚点仍使用原段落 ID。检查书签仍能跳回原段落。

原文和译文按原段落对照，段内优先按句处理，过长输入再按词边界拆分。标点和数字等不需要翻译的内容不会单独发送到模型。

## 6. 验证完全离线冷启动

开发版通常需要从 Mac 加载 JavaScript，不能以它的断网冷启动判断最终离线能力。用内置代码的 Release 构建测试：

1. 保留手机与 Mac 的数据线连接，在项目目录运行：

   ```bash
   npm run ios:offline
   ```

2. 等待编译和安装完成。这个构建会内置 JavaScript，不需要运行预览服务。
3. 打开新安装的阅读器，联网确认语言包已下载。若模型未保留，点击“准备 Apple 语言包”准备一次。
4. 导入一本尚未翻译的英语书，或把正在翻译的书暂停在未完成位置。
5. iPhone 开启飞行模式，并确认 Wi-Fi 已关闭；从多任务界面划掉阅读器，然后重新打开。
6. 验证以下项目：书库可打开、已有译文可读、未完成书可以继续生成新译文、设置与书签保留、滚动和分页正常。
7. 已翻译缓存和新模型推理要分开检查：仅能读缓存，不代表断网翻译已通过。

免费 Personal Team 的配置描述文件会按 Apple 的规则到期，目前通常为签发后 7 天；到期后需要从 Xcode 重新构建安装。更新安装使用相同 Bundle Identifier，并避免手动删除应用，以保留本地数据。

## 出错时反馈

把失败步骤、iPhone 的错误文字，以及终端或 Xcode 中第一条实际错误发来。出现 `** BUILD FAILED **` 时，向上找到具体的 `error:`；只有最后一行不足以定位。无需反复卸载应用。

## 当前验证范围

- TypeScript、翻译调度、拆分、缓存、暂停续译、失败保留和数据库重开测试可在 Mac/CI 验证。
- 自动测试的翻译引擎使用确定性替身，只验证流程，不代表 Google 模型的翻译质量已验证。
- 自定义原生模块可由 Expo Autolinking 识别；iOS 原生编译使用 GitHub Mac 工作流单独检查。
- 本机已使用 Xcode 27.2 完成 Release 编译、免费账号签名与 iPhone 安装；首次启动仍需手机手动信任开发者。模型下载和飞行模式推理尚待真机验收。

## 翻译来源与隐私

正式整书翻译由 Apple Translation 提供；样段对比中的 Google 结果由设备端 ML Kit 提供，并展示 Google 官方来源标识。输入文本和输出译文在设备上处理。根据 Google 的说明，SDK 在联网时可能获取模型或兼容性更新，并发送性能和使用指标；这与正文翻译计算分开。离线测试必须在语言包已准备的前提下进行。

参考：[ML Kit iOS 翻译](https://developers.google.com/ml-kit/language/translation/ios)、[ML Kit 隐私说明](https://developers.google.com/ml-kit/terms)、[翻译来源标识要求](https://developers.google.com/ml-kit/language/translation/translation-terms)、[Google Translate](https://translate.google.com/)、[Apple 免费账号说明](https://developer.apple.com/help/account/basics/about-your-developer-account)、[Expo 本机构建](https://docs.expo.dev/guides/local-app-development/)。
