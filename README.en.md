# Offline Bilingual EPUB Reader

[简体中文](README.md) | English

Import English EPUBs on iPhone, translate them into Simplified Chinese with Apple’s on-device translation, and export bilingual ebooks. Language packs require an initial download; translation, reading, and export then work offline.

## Features

- **Local library**: EPUB import, grid/list layouts, sorting, reading lists, finished status, renaming, and deletion.
- **One-tap translation**: Turn on translation to translate the book and show bilingual text. Turn it off to show the original and pause; turn it back on to resume using saved translations.
- **Reading settings**: Continuous scrolling across chapters or horizontal paging; adjustable font size, line spacing, fonts, paper themes, and light/dark appearance.
- **Bookmarks and resume**: Save bookmarks and paragraph positions. Books reaching 100% progress are marked as finished automatically.
- **Bilingual export**: Create a new EPUB with a table of contents, original text, and translations. Save it to Files or share it with Apple Books. The original book is preserved.

## Usage

1. Tap **＋** in the library to import an English EPUB from Files.
2. Open the book and tap **翻译** (Translate). Follow the system prompts if language packs are needed.
3. Tap **翻译** again to show the original and pause; turn it back on to resume.
4. Tap **Aa** for reading settings. Tap the text to toggle the toolbars, long-press a paragraph to highlight it and toggle its translation, or swipe right from the left edge to go back.
5. Once the whole book is translated, tap **导出** (Export) and choose Save to Files or Books in the share sheet.

Long-press a cover or tap **…** to manage a book. Tap **排序与显示** (Sort & Display) to change the layout and sorting.

## Installation and development

Requires a Mac, Xcode, CocoaPods, [Node.js](https://nodejs.org/) (see [.nvmrc](.nvmrc)), and an iPhone running iOS 26.4 or later. A free Apple account can be used for device signing. Full offline functionality requires a standalone app and is unavailable in Expo Go.

Run in Terminal on your Mac:

```sh
git clone https://github.com/Wendyadjn/bilingual-reader.git
cd bilingual-reader
npm ci
```

Follow the [iPhone installation guide (Chinese)](docs/iphone-offline-translation.md) to configure native dependencies, signing, and your device. Connect and unlock the iPhone, then run:

```sh
npm run ios:offline
```

After installation, disconnect the cable and open the app from the Home Screen. Install updates over the existing app to preserve the library.

Development commands:

```sh
npm run typecheck       # Type checking
npm test               # Automated tests
npm run ios:device     # Install a development build
npm run sample         # Generate sample EPUBs in local-data/
```

Stop the development server with `Control + C`. Built with Expo, React Native, TypeScript, Apple Translation, SQLite, and JSZip.

## Supported scope

- English → Simplified Chinese; DRM-free, reflowable text EPUBs. Images and complex layouts are not reproduced.
- Keep the app in the foreground while translating.
- Reading positions are saved by paragraph; long paragraphs spanning pages resume from their first page.
