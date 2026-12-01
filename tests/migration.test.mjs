import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { registerHooks } from 'node:module';
import { cleanup, closeConnections, openDatabaseAsync } from './sqlite-adapter.mjs';

const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'expo-sqlite') return { url: new URL('./sqlite-adapter.mjs', import.meta.url).href, shortCircuit: true };
    if (specifier.startsWith('.') && context.parentURL.startsWith(new URL('../src/', import.meta.url).href)) return next(`${specifier}.ts`, context);
    return next(specifier, context);
  },
});
after(() => { hooks.deregister(); cleanup(); });

test('Step 2 books survive the addition of reading settings, positions and bookmarks', async () => {
  const legacy = await openDatabaseAsync('reader.db');
  await legacy.execAsync(`
    CREATE TABLE books (id TEXT PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL, language TEXT NOT NULL, chapterCount INTEGER NOT NULL, importedAt INTEGER NOT NULL);
    CREATE TABLE chapters (bookId TEXT NOT NULL REFERENCES books(id), id TEXT NOT NULL, position INTEGER NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, PRIMARY KEY (bookId, id));
    CREATE TABLE reading_progress (bookId TEXT PRIMARY KEY REFERENCES books(id), chapterId TEXT NOT NULL, paragraphId TEXT NOT NULL, progress REAL NOT NULL, updatedAt INTEGER NOT NULL);
    CREATE TABLE reader_preferences (id INTEGER PRIMARY KEY CHECK (id = 1), content TEXT NOT NULL);
  `);
  await legacy.runAsync('INSERT INTO reader_preferences VALUES (1, ?)', JSON.stringify({ theme: 'sepia', fontSize: 24, lineHeight: 1.8, bilingual: false }));
  const chapter = { id: 'chapter-0', title: 'Existing chapter', path: 'text.xhtml', paragraphs: [{ id: 'p0', kind: 'paragraph', text: 'Existing text' }] };
  await legacy.runAsync('INSERT INTO books VALUES (?, ?, ?, ?, ?, ?)', 'existing', 'Existing book', 'Author', 'en', 1, 1);
  await legacy.runAsync('INSERT INTO chapters VALUES (?, ?, ?, ?, ?)', 'existing', chapter.id, 0, chapter.title, JSON.stringify(chapter));
  await legacy.runAsync('INSERT INTO reading_progress VALUES (?, ?, ?, ?, ?)', 'existing', chapter.id, 'p0', 100, 1);
  const storage = await import('../src/storage/database.ts');
  assert.equal((await storage.listBooks())[0].title, 'Existing book');
  assert.deepEqual(await storage.loadChapter('existing', chapter.id), chapter);
  assert.equal((await storage.loadReaderSettings()).theme, 'sepia');
  assert.equal((await storage.loadReaderSettings()).fontSize, 24);
  assert.equal((await storage.loadReaderSettings()).pageTurn, 'scroll');
  assert.equal((await storage.loadReaderSettings()).font, 'serif');
  const retired = { theme: 'dark', fontSize: 26, lineHeight: 2, bilingual: false, font: 'sans', pageTurn: 'curl' };
  await legacy.runAsync('UPDATE reader_preferences SET content = ? WHERE id = 1', JSON.stringify(retired));
  assert.deepEqual(await storage.loadReaderSettings(), { ...retired, appearance: 'system', pageTurn: 'scroll' });
  assert.deepEqual(await storage.listBookmarks('existing'), []);
  assert.equal((await storage.getBook('existing')).finished, 1);
  await storage.setBookFlag('existing', 'finished', false);
  closeConnections();
  const reopened = await import('../src/storage/database.ts?finished-migration');
  assert.equal((await reopened.getBook('existing')).finished, 0);
  assert.equal((await reopened.loadReadingPosition('existing')).progress, 100);
});
