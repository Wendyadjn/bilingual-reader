import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { registerHooks } from 'node:module';
import { writeFile, readFile } from 'node:fs/promises';
import { cleanup, closeConnections, openDatabaseAsync } from './sqlite-adapter.mjs';
import { File, Directory, Paths, cleanupFiles } from './files-adapter.mjs';
import { shared, setAvailable } from './sharing-adapter.mjs';
import { makeEpub } from './fixture.mjs';
import { parseEpub } from '../src/epub/parse.ts';
import { libraryBooks, validateLibrarySettings, defaultLibrarySettings } from '../src/library/settings.ts';
import { APPLE_TRANSLATION_ENGINE, TRANSLATION_ENGINE, needsTranslation } from '../src/translation/text.ts';

const hooks = registerHooks({ resolve(specifier, context, next) {
  const adapters = { 'expo-sqlite': './sqlite-adapter.mjs', 'expo-file-system': './files-adapter.mjs', 'expo-sharing': './sharing-adapter.mjs' };
  if (adapters[specifier]) return { url: new URL(adapters[specifier], import.meta.url).href, shortCircuit: true };
  if (specifier.startsWith('.') && context.parentURL.startsWith(new URL('../src/', import.meta.url).href)) return next(`${specifier}.ts`, context);
  return next(specifier, context);
} });
after(() => { hooks.deregister(); cleanup(); cleanupFiles(); });
const store = await import('../src/storage/database.ts');
const { removeEpub, shareOriginal } = await import('../src/epub/manage.ts');

async function book(id) {
  const parsed = await parseEpub(await makeEpub());
  return store.saveBook(id, parsed);
}

test('library sort and filters are deterministic and do not mutate source', () => {
  const books = [{ id: 'a', title: 'Zoo', author: 'Amy', importedAt: 1, lastReadAt: 20, finished: 1, readingList: 0 }, { id: 'b', title: 'Apple', author: 'Zoe', importedAt: 2, lastReadAt: 10, finished: 0, readingList: 1 }];
  const original = JSON.stringify(books);
  assert.deepEqual(libraryBooks(books, { ...defaultLibrarySettings, sort: 'title' }).map(b => b.id), ['b', 'a']);
  assert.deepEqual(libraryBooks(books, { ...defaultLibrarySettings, sort: 'author' }).map(b => b.id), ['a', 'b']);
  assert.deepEqual(libraryBooks(books, { ...defaultLibrarySettings, sort: 'recent' }).map(b => b.id), ['a', 'b']);
  assert.deepEqual(libraryBooks(books, { ...defaultLibrarySettings, filter: 'readingList' }).map(b => b.id), ['b']);
  assert.deepEqual(libraryBooks(books, { ...defaultLibrarySettings, filter: 'finished' }).map(b => b.id), ['a']);
  assert.equal(JSON.stringify(books), original);
  assert.deepEqual(validateLibrarySettings({ view: 'unknown', sort: 'bad', filter: 'bad' }), defaultLibrarySettings);
});

test('rename and reading flags preserve source chapters, positions and bookmarks', async () => {
  const summary = await book('metadata'); const chapter = await store.loadChapter(summary.id, 'chapter-0');
  await store.saveReadingPosition(summary.id, { chapterId: chapter.id, paragraphId: chapter.paragraphs[1].id, progress: 20 });
  await store.toggleBookmark(summary.id, chapter.id, chapter.paragraphs[1].id, 'bookmark');
  await store.renameBook(summary.id, '  New name  ');
  await assert.rejects(store.renameBook(summary.id, ' '), /书名/);
  await store.setBookFlag(summary.id, 'readingList', true);
  assert.equal((await store.getBook(summary.id)).readingList, 1);
  await store.setBookFlag(summary.id, 'finished', true);
  const updated = await store.getBook(summary.id);
  assert.equal(updated.title, 'New name'); assert.equal(updated.finished, 1); assert.equal(updated.readingList, 0);
  assert.equal(updated.progress, 20);
  assert.deepEqual(await store.loadChapter(summary.id, chapter.id), chapter);
  assert.equal((await store.listBookmarks(summary.id)).length, 1);
  await store.setBookFlag(summary.id, 'finished', false);
  assert.equal((await store.getBook(summary.id)).finished, 0);
});

test('translation completion checks all chapters, engine identity and valid source, including synthetic titles', async () => {
  const parsed = await parseEpub(await makeEpub()); parsed.chapters[1].paragraphs.shift();
  const summary = await store.saveBook('completion', parsed);
  assert.equal(await store.isBookTranslated(summary.id, APPLE_TRANSLATION_ENGINE), false);
  for (const chapter of parsed.chapters) {
    if (chapter.paragraphs[0]?.text !== chapter.title) await store.saveParagraphTranslation(summary.id, chapter.id, `title:${chapter.id}`, chapter.title, '标题', APPLE_TRANSLATION_ENGINE);
    for (const paragraph of chapter.paragraphs) {
      if (needsTranslation(paragraph.text)) await store.saveParagraphTranslation(summary.id, chapter.id, paragraph.id, paragraph.text, '译文', APPLE_TRANSLATION_ENGINE);
    }
  }
  assert.equal(await store.isBookTranslated(summary.id, APPLE_TRANSLATION_ENGINE), true);
  assert.equal(await store.isBookTranslated(summary.id, TRANSLATION_ENGINE), false);
  const paragraph = parsed.chapters[0].paragraphs[0];
  await store.saveParagraphTranslation(summary.id, parsed.chapters[0].id, paragraph.id, 'stale source', '旧译文', APPLE_TRANSLATION_ENGINE);
  assert.equal(await store.isBookTranslated(summary.id, APPLE_TRANSLATION_ENGINE), false);
  await store.saveParagraphTranslation(summary.id, parsed.chapters[0].id, paragraph.id, paragraph.text, '译文', APPLE_TRANSLATION_ENGINE);
  assert.equal(await store.isBookTranslated('missing', APPLE_TRANSLATION_ENGINE), false);
});

test('failed deletion rolls back every record; successful deletion removes only selected app copy', async () => {
  const id = 'a'.repeat(64); const other = await book('other');
  await book(id); const chapter = await store.loadChapter(id, 'chapter-0');
  await store.toggleBookmark(id, chapter.id, chapter.paragraphs[0].id, 'saved');
  await store.saveReadingPosition(id, { chapterId: chapter.id, paragraphId: chapter.paragraphs[0].id, progress: 10 });
  await store.saveParagraphTranslation(id, chapter.id, chapter.paragraphs[0].id, chapter.paragraphs[0].text, '译文', APPLE_TRANSLATION_ENGINE);
  await store.setBookFlag(id, 'readingList', true);
  const directory = new Directory(Paths.document, 'books'); directory.create();
  const source = new File(Paths.cache, 'source.epub'); const bytes = await makeEpub();
  await writeFile(new URL(source.uri), bytes);
  const copy = new File(directory, `${id}.epub`); await source.copy(copy);
  const db = await openDatabaseAsync('reader.db');
  await db.execAsync("CREATE TRIGGER prevent_delete BEFORE DELETE ON books WHEN OLD.id = '" + id + "' BEGIN SELECT RAISE(ABORT, 'delete blocked'); END;");
  await assert.rejects(removeEpub(id), /delete blocked/);
  assert.equal(copy.exists, true); assert.equal((await store.listBookmarks(id)).length, 1);
  assert.equal((await store.loadReadingPosition(id)).progress, 10);
  assert.equal((await store.loadChapter(id, chapter.id)).paragraphs[0].translation, '译文');
  await db.execAsync('DROP TRIGGER prevent_delete;');
  await removeEpub(id);
  assert.equal(await store.getBook(id), null); assert.equal(copy.exists, false);
  assert.deepEqual(await store.listChapters(id), []); assert.deepEqual(await store.listBookmarks(id), []);
  assert.equal(await store.loadReadingPosition(id), null);
  assert.ok(await store.getBook(other.id));
  assert.deepEqual(new Uint8Array(await readFile(new URL(source.uri))), bytes);
  for (const table of ['paragraph_translations', 'book_details']) assert.equal((await db.getFirstAsync(`SELECT COUNT(*) AS count FROM ${table} WHERE bookId = ?`, id)).count, 0);
  await assert.rejects(removeEpub('../source'), /标识/);
});

test('sharing sends the unchanged local EPUB and reports unavailable sharing', async () => {
  const id = 'b'.repeat(64); await book(id);
  const file = new File(Paths.document, 'books', `${id}.epub`); const bytes = await makeEpub();
  await writeFile(new URL(file.uri), bytes);
  await shareOriginal(id);
  assert.equal(shared.at(-1).uri, file.uri);
  assert.equal(shared.at(-1).options.mimeType, 'application/epub+zip');
  assert.deepEqual(new Uint8Array(await file.bytes()), bytes);
  setAvailable(false); await assert.rejects(shareOriginal(id), /不支持分享/); setAvailable(true);
});

test('reaching 100 percent automatically finishes the book and preserves reading data', async () => {
  await book('auto-finished');
  const position = { chapterId: 'chapter-0', paragraphId: 'chapter-0-p1', progress: 99.9 };
  await store.setBookFlag('auto-finished', 'readingList', true);
  await store.toggleBookmark('auto-finished', position.chapterId, position.paragraphId, 'saved');
  await store.saveReadingPosition('auto-finished', position);
  assert.equal((await store.getBook('auto-finished')).finished, 0);
  await store.saveReadingPosition('auto-finished', { ...position, progress: 100 });
  const finished = await store.getBook('auto-finished');
  assert.equal(finished.finished, 1); assert.equal(finished.readingList, 0);
  assert.equal((await store.loadReadingPosition('auto-finished')).progress, 100);
  assert.equal((await store.listBookmarks('auto-finished')).length, 1);
  await store.saveReadingPosition('auto-finished', { ...position, progress: 30 });
  assert.equal((await store.getBook('auto-finished')).finished, 1);
});

test('reading completion and progress roll back together on a failed write', async () => {
  await book('finish-failure');
  const position = { chapterId: 'chapter-0', paragraphId: 'chapter-0-p1', progress: 10 };
  await store.saveReadingPosition('finish-failure', position);
  const db = await openDatabaseAsync('reader.db');
  await db.execAsync("CREATE TRIGGER block_finish BEFORE INSERT ON book_details WHEN NEW.bookId = 'finish-failure' BEGIN SELECT RAISE(ABORT, 'finish blocked'); END;");
  await assert.rejects(store.saveReadingPosition('finish-failure', { ...position, progress: 100 }), /finish blocked/);
  assert.equal((await store.loadReadingPosition('finish-failure')).progress, 10);
  assert.equal((await store.getBook('finish-failure')).finished, 0);
  await db.execAsync('DROP TRIGGER block_finish');
});

test('library preferences, reading flags and completion survive database reopening', async () => {
  const preferences = { view: 'list', sort: 'author', filter: 'finished' };
  await store.saveLibrarySettings(preferences);
  await store.setBookFlag('metadata', 'finished', true);
  closeConnections();
  const reopened = await import('../src/storage/database.ts?library-reopened');
  assert.deepEqual(await reopened.loadLibrarySettings(), preferences);
  assert.equal((await reopened.getBook('metadata')).finished, 1);
  assert.equal((await reopened.getBook('auto-finished')).finished, 1);
  assert.equal((await reopened.getBook('metadata')).title, 'New name');
  assert.equal(await reopened.isBookTranslated('completion', APPLE_TRANSLATION_ENGINE), true);
});
