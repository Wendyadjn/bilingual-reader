import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { registerHooks } from 'node:module';
import { cleanup, closeConnections } from './sqlite-adapter.mjs';
import { makeEpub } from './fixture.mjs';
import { parseEpub } from '../src/epub/parse.ts';

const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'expo-sqlite') return { url: new URL('./sqlite-adapter.mjs', import.meta.url).href, shortCircuit: true };
    if (specifier.startsWith('.') && context.parentURL.startsWith(new URL('../src/', import.meta.url).href)) return next(`${specifier}.ts`, context);
    return next(specifier, context);
  },
});
after(() => { hooks.deregister(); cleanup(); });

test('book persistence, chapter order, rollback and reopen', async () => {
  const storage = await import('../src/storage/database.ts');
  assert.deepEqual(await storage.listBooks(), []);
  const parsed = await parseEpub(await makeEpub());
  const summary = await storage.saveBook('sample', parsed);
  assert.equal(summary.chapterCount, 2);
  assert.equal((await storage.getBook('sample')).title, parsed.title);
  assert.deepEqual((await storage.listChapters('sample')).map(c => c.title), ['Chapter One', 'Chapter Two']);
  assert.deepEqual(await storage.loadChapter('sample', 'chapter-0'), parsed.chapters[0]);
  await assert.rejects(storage.loadChapter('sample', 'missing'), /不存在/);

  const broken = { ...parsed, chapters: [parsed.chapters[0], parsed.chapters[0]] };
  await assert.rejects(storage.saveBook('broken', broken), /UNIQUE/);
  assert.equal(await storage.getBook('broken'), null);
  assert.deepEqual(await storage.listChapters('broken'), []);
  assert.equal((await storage.listBooks()).length, 1);

  assert.equal((await storage.loadReaderSettings()).theme, 'sepia');
  assert.equal(await storage.loadReadingPosition('sample'), null);
  const position = { chapterId: 'chapter-1', paragraphId: 'chapter-1-p1', progress: 75 };
  const settings = { appearance: 'dark', theme: 'dark', fontSize: 26, lineHeight: 2, bilingual: false, font: 'sans', pageTurn: 'slide' };
  await Promise.all([
    storage.saveReaderSettings({ ...settings, fontSize: 22 }),
    storage.saveReaderSettings(settings),
    storage.saveReadingPosition('sample', position),
    storage.toggleBookmark('sample', 'chapter-1', 'chapter-1-p1', 'A standalone div.'),
  ]);
  assert.deepEqual(await storage.loadReaderSettings(), settings);
  assert.deepEqual({ ...await storage.loadReadingPosition('sample') }, position);
  assert.equal((await storage.listBooks())[0].progress, 75);
  assert.ok((await storage.listBooks())[0].lastReadAt > 0);
  const marks = await storage.listBookmarks('sample');
  assert.equal(marks.length, 1);
  assert.equal(marks[0].chapterTitle, 'Chapter Two');
  assert.equal(marks[0].paragraphId, 'chapter-1-p1');
  await storage.toggleBookmark('sample', 'chapter-1', 'chapter-1-p1', 'A standalone div.');
  assert.deepEqual(await storage.listBookmarks('sample'), []);
  await assert.rejects(storage.saveReadingPosition('sample', { ...position, progress: NaN }), /进度无效/);
  await storage.toggleBookmark('sample', 'chapter-1', 'chapter-1-p1', 'A standalone div.');

  closeConnections();
  const reopened = await import('../src/storage/database.ts?reopened');
  assert.equal((await reopened.listBooks())[0].id, 'sample');
  assert.deepEqual(await reopened.loadChapter('sample', 'chapter-1'), parsed.chapters[1]);
  assert.deepEqual(await reopened.loadReaderSettings(), settings);
  assert.deepEqual({ ...await reopened.loadReadingPosition('sample') }, position);
  assert.equal((await reopened.listBookmarks('sample'))[0].excerpt, 'A standalone div.');
});
