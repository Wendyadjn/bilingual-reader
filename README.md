# 离线双语 EPUB 阅读器

简体中文 | [English](README.en.md)

在 iPhone 上导入英语 EPUB，使用 Apple 基础翻译逐段生成简体中文，并导出双语电子书。首次准备语言包需要联网，之后可离线翻译、阅读和导出。

## 功能

- **本地书库**：导入 EPUB、网格／列表、排序、欲读清单、已读标记、重命名和删除。
- **一键翻译**：开启后自动翻译全书并显示双语；关闭后恢复原文并暂停，重新开启可继续，已保存译文直接复用。
- **阅读设置**：连续跨章滚动或横向分页；调节字号、行距、字体和纸张主题，支持浅色／深色外观。
- **书签与续读**：保存段落位置和书签，进度达到 100% 自动标记为已读完。
- **双语导出**：生成包含目录、原文和译文的新 EPUB，保存到“文件”或通过分享面板交给 Apple Books。原书保留。

## 使用

1. 点书库右上角 **＋**，从“文件”导入英语 EPUB。
2. 打开图书，点底部 **翻译**；缺少语言包时按系统提示准备。
3. 再点 **翻译** 切回原文并暂停，再次开启可继续。
4. 点 **Aa** 调整阅读设置；轻点正文显隐工具栏，长按段落高亮并切换该段原文／双语；从左边缘右滑返回。
5. 完成全书翻译后，点 **导出**，在分享面板选择“存储到文件”或“图书”。

书库中长按书封或点 **…** 管理单本图书，点 **排序与显示** 切换布局和排序。

## 安装与开发

需要 Mac、Xcode、CocoaPods、[Node.js](https://nodejs.org/)（版本见 [.nvmrc](.nvmrc)）和 iOS 26.4 及以上的 iPhone。可使用免费 Apple 账号签名安装；完整离线功能需要独立应用，不能通过 Expo Go 使用。

在 Mac 终端运行：

```sh
git clone https://github.com/Wendyadjn/bilingual-reader.git
cd bilingual-reader
npm ci
```

按 [iPhone 安装教程](docs/iphone-offline-translation.md) 配置原生依赖、签名和设备后，连接并解锁 iPhone，运行：

```sh
npm run ios:offline
```

安装完成后可拔掉数据线，直接从手机桌面打开。更新时覆盖安装以保留书库。

开发检查与调试：

```sh
npm run typecheck       # 类型检查
npm test               # 自动测试
npm run ios:device     # 安装开发版
npm run sample         # 在 local-data/ 生成示例 EPUB
```

开发服务可用 `Control + C` 停止。技术栈：Expo、React Native、TypeScript、Apple Translation、SQLite、JSZip。

## 支持范围

- 英语 → 简体中文，无 DRM 的文字重排版 EPUB；不还原图片和复杂版式。
- 翻译时保持应用在前台。
- 阅读位置按段落保存，长段落跨页时从段落起始页恢复。
