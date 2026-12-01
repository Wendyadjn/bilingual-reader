import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { registerHooks } from 'node:module';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { cleanup } from './sqlite-adapter.mjs';
import { File, Directory, Paths, cleanupFiles } from './files-adapter.mjs';
import { shared, setAvailable, setOnShare } from './sharing-adapter.mjs';
import { makeEpub } from './fixture.mjs';
import { parseEpub } from '../src/epub/parse.ts';
const hooks = registerHooks({ resolve(specifier, context, next) {
  const adapters = { 'expo-sqlite': './sqlite-adapter.mjs', 'expo-file-system': './files-adapter.mjs', 'expo-sharing': './sharing-adapter.mjs' };
  if (adapters[specifier]) return { url: new URL(adapters[specifier], import.meta.url).href, shortCircuit: true };
  if (specifier.startsWith('.') && context.parentURL.startsWith(new URL('../src/', import.meta.url).href)) return next(`${specifier}.ts`, context);
  return next(specifier, context);
} });
after(() => { hooks.deregister(); cleanup(); cleanupFiles(); });
const { createBilingualEpub, exportFilename, escapeXml } = await import('../src/epub/package.ts');
const { exportBilingualBook } = await import('../src/epub/export.ts');
const store = await import('../src/storage/database.ts');
const { needsTranslation, APPLE_TRANSLATION_ENGINE, TRANSLATION_ENGINE } = await import('../src/translation/text.ts');
const now = new Date('2026-12-01T00:00:00Z');
async function translated() {
  const parsed = await parseEpub(await makeEpub());
  for (const chapter of parsed.chapters) for (const paragraph of chapter.paragraphs) {
    if (needsTranslation(paragraph.text)) { paragraph.translation = `译文:${paragraph.text}`; paragraph.translationEngine = APPLE_TRANSLATION_ENGINE; }
  }
  return { book: { id: 'export-test', title: 'Book & <tag>', author: 'A & B', language: 'en', chapterCount: parsed.chapters.length }, chapters: parsed.chapters };
}

test('EPUB export has uncompressed first mimetype, valid XML, matching spine and both navigation documents', async () => {
  const { book, chapters } = await translated(); const before = JSON.stringify({ book, chapters });
  const bytes = await createBilingualEpub(book, chapters, now);
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert.equal(header.getUint32(0, true), 0x04034b50);
  assert.equal(header.getUint16(8, true), 0); assert.equal(header.getUint16(28, true), 0);
  assert.equal(new TextDecoder().decode(bytes.slice(30, 38)), 'mimetype');
  const zip = await JSZip.loadAsync(bytes, { checkCRC32: true });
  assert.equal(await zip.file('mimetype').async('string'), 'application/epub+zip');
  for (const file of Object.values(zip.files)) if (/\.(xml|opf|xhtml|ncx)$/.test(file.name)) assert.equal(XMLValidator.validate(await file.async('string')), true, file.name);
  const parser = new XMLParser({ ignoreAttributes: false });
  const opf = parser.parse(await zip.file('OEBPS/package.opf').async('string')).package;
  assert.equal(opf['@_version'], '3.0');
  assert.equal(opf.metadata['dc:title'], 'Book & <tag>（双语版）');
  assert.equal(opf.metadata['dc:creator'], 'A & B');
  assert.equal(opf.spine.itemref.length, chapters.length);
  assert.equal(opf.manifest.item.filter(item => item['@_properties'] === 'nav').length, 1);
  assert.equal(new Set(opf.manifest.item.map(item => item['@_id'])).size, opf.manifest.item.length);
  for (const item of opf.manifest.item) assert.ok(zip.file(`OEBPS/${item['@_href']}`));
  const nav = await zip.file('OEBPS/nav.xhtml').async('string');
  for (let i = 1; i <= chapters.length; i++) assert.ok(nav.includes(`href="Text/chapter-${i}.xhtml"`));
  const reparsed = await parseEpub(bytes);
  assert.equal(reparsed.chapters.length, chapters.length);
  assert.deepEqual(reparsed.chapters.map(chapter => chapter.title), chapters.map(chapter => chapter.title));
  assert.ok(reparsed.chapters[0].paragraphs.some(paragraph => paragraph.text === chapters[0].paragraphs[1].translation));
  assert.equal(reparsed.chapters[0].paragraphs.filter(paragraph => paragraph.text === 'Chapter One').length, 1);
  assert.equal(JSON.stringify({ book, chapters }), before);
  assert.equal(zip.file('OEBPS/images/google-translate.png'), null);
});

test('export escapes executable markup, preserves Unicode/newlines and sanitizes filenames', async () => {
  const { book, chapters } = await translated();
  chapters[0].paragraphs[1].text = '<script>alert("test")</script> & 📚\nSecond line.';
  chapters[0].paragraphs[1].translation = '译文 <标签> & 📚\n下一行。';
  const zip = await JSZip.loadAsync(await createBilingualEpub(book, chapters, now));
  const html = await zip.file('OEBPS/Text/chapter-1.xhtml').async('string');
  assert.ok(!html.includes('<script>')); assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('📚<br/>Second line.')); assert.ok(html.includes('📚<br/>下一行。'));
  assert.equal(XMLValidator.validate(`<p>${escapeXml('a\u0000\ud800📚&<')}</p>`), true);
  const filename = exportFilename('../Book:/\\?*"<>|', 123);
  assert.ok(!/[\\/:*?"<>|]/.test(filename)); assert.ok(filename.endsWith('123.epub'));
});

test('Google translation credits are embedded next to results without remote images', async () => {
  const { book, chapters } = await translated();
  chapters[0].paragraphs[1].translationEngine = TRANSLATION_ENGINE;
  const zip = await JSZip.loadAsync(await createBilingualEpub(book, chapters, now));
  assert.deepEqual(Buffer.from(await zip.file('OEBPS/images/google-translate.png').async('uint8array')), await readFile(new URL('../assets/google-translate@2x.png', import.meta.url)));
  const html = await zip.file('OEBPS/Text/chapter-1.xhtml').async('string');
  assert.ok(html.includes('Google Translate')); assert.ok(html.includes('../images/google-translate.png'));
  assert.ok(!/src="https?:/.test(html));
});

test('incomplete translations, missing chapters and missing synthetic title translations fail before packaging', async () => {
  const { book, chapters } = await translated();
  await assert.rejects(createBilingualEpub(book, chapters.slice(1), now), /章节不完整/);
  const first = chapters[0].paragraphs.shift();
  await assert.rejects(createBilingualEpub(book, chapters, now), /第 1 章/);
  chapters[0].titleTranslation = first.translation; chapters[0].titleTranslationEngine = first.translationEngine;
  assert.ok((await createBilingualEpub(book, chapters, now)).length > 0);
  chapters[1].paragraphs[1].translation = '';
  await assert.rejects(createBilingualEpub(book, chapters, now), /第 2 章/);
});

async function savedBook(id, complete) {
  const parsed = await parseEpub(await makeEpub()); await store.saveBook(id, parsed);
  if (complete) for (const chapter of parsed.chapters) for (const paragraph of chapter.paragraphs) if (needsTranslation(paragraph.text)) {
    await store.saveParagraphTranslation(id, chapter.id, paragraph.id, paragraph.text, `中文:${paragraph.text}`, APPLE_TRANSLATION_ENGINE);
  }
  return parsed;
}

test('offline export shares a readable new EPUB, preserves stored books and keeps the file readable after share dismissal', async () => {
  const parsed = await savedBook('saved-export', true);
  await store.renameBook('saved-export', 'Renamed book');
  await store.toggleBookmark('saved-export', 'chapter-0', 'chapter-0-p1', 'saved');
  await store.saveReadingPosition('saved-export', { chapterId: 'chapter-0', paragraphId: 'chapter-0-p1', progress: 25 });
  const directory = new Directory(Paths.document, 'books'); directory.create();
  const original = new File(directory, 'saved-export.epub'); const source = await makeEpub();
  await writeFile(new URL(original.uri), source);
  const before = await store.loadChapter('saved-export', 'chapter-0'); const stages = [];
  let exported;
  setOnShare(async (uri, options) => {
    assert.equal(options.UTI, 'org.idpf.epub-container');
    exported = await readFile(new URL(uri));
    assert.ok(uri.includes('exports/')); assert.ok(decodeURIComponent(uri).includes('Renamed book'));
    assert.equal((await parseEpub(exported)).title, 'Renamed book（双语版）');
  });
  await exportBilingualBook('saved-export', stage => stages.push(stage)); setOnShare(undefined);
  assert.ok(exported.length > 0); assert.ok(stages.length >= parsed.chapters.length + 2);
  assert.equal(new File(shared.at(-1).uri).exists, true);
  assert.deepEqual(await readFile(new URL(shared.at(-1).uri)), exported);
  assert.deepEqual(await store.loadChapter('saved-export', 'chapter-0'), before);
  assert.equal((await store.listBookmarks('saved-export')).length, 1);
  assert.equal((await store.loadReadingPosition('saved-export')).progress, 25);
  assert.deepEqual(new Uint8Array(await original.bytes()), source);
});

test('failed sharing cleans temporary EPUB and incomplete books never reach share', async () => {
  const previous = await readdir(fileURLToPath(new Directory(Paths.cache, 'exports').uri));
  setOnShare(async () => { throw new Error('share failed'); });
  await assert.rejects(exportBilingualBook('saved-export', () => {}), /share failed/); setOnShare(undefined);
  assert.deepEqual(await readdir(fileURLToPath(new Directory(Paths.cache, 'exports').uri)), previous);
  const count = shared.length;
  await savedBook('unfinished-export', false);
  await assert.rejects(exportBilingualBook('unfinished-export', () => {}), /尚未完成翻译/);
  assert.equal(shared.length, count);
  setAvailable(false); await assert.rejects(exportBilingualBook('saved-export', () => {}), /不支持分享/); setAvailable(true);
  await assert.rejects(exportBilingualBook('absent', () => {}), /不存在/);
});


test('export expiration removes only generated copies older than a week, keeping recent handoffs', async () => {
  const directory = new Directory(Paths.cache, 'exports');
  const old = new File(directory, `old（双语版）-${Date.now() - 8 * 24 * 60 * 60 * 1000}.epub`);
  const recent = new File(directory, `recent（双语版）-${Date.now() - 10000}.epub`);
  const unrelated = new File(directory, 'other.epub');
  for (const file of [old, recent, unrelated]) await writeFile(new URL(file.uri), 'keep');
  await exportBilingualBook('saved-export', () => {});
  assert.equal(old.exists, false);
  assert.equal(recent.exists, true);
  assert.equal(unrelated.exists, true);
});
