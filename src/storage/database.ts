import { defaultLibrarySettings, validateLibrarySettings, type LibrarySettings } from '../library/settings';
import { chapterTranslationComplete } from '../translation/completion';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import type { BookSummary, Chapter, ChapterSummary, ParsedBook } from '../types/book';
import { defaultSettings, validateSettings, type Bookmark, type ReaderSettings, type ReadingPosition } from '../reader/settings';

let connection: Promise<SQLiteDatabase> | undefined;
let writeQueue: Promise<unknown> = Promise.resolve();
function write<T>(task: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(task);
  // Keep later writes running after an error; the caller still receives the rejection.
  writeQueue = result.catch(() => {});
  return result;
}
async function database() {
  if (!connection) connection = (async () => {
    const db = await openDatabaseAsync('reader.db');
    await db.execAsync(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS books (
        id TEXT PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL,
        language TEXT NOT NULL, chapterCount INTEGER NOT NULL, importedAt INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS chapters (
        bookId TEXT NOT NULL REFERENCES books(id), id TEXT NOT NULL,
        position INTEGER NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL,
        PRIMARY KEY (bookId, id)
      );
      CREATE TABLE IF NOT EXISTS book_details (
        bookId TEXT PRIMARY KEY REFERENCES books(id) ON DELETE CASCADE,
        finished INTEGER NOT NULL DEFAULT 0, readingList INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS library_preferences (id INTEGER PRIMARY KEY CHECK (id = 1), content TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS reader_preferences (id INTEGER PRIMARY KEY CHECK (id = 1), content TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS reading_progress (
        bookId TEXT PRIMARY KEY REFERENCES books(id), chapterId TEXT NOT NULL,
        paragraphId TEXT NOT NULL, progress REAL NOT NULL, updatedAt INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS bookmarks (
        bookId TEXT NOT NULL REFERENCES books(id), chapterId TEXT NOT NULL,
        paragraphId TEXT NOT NULL, excerpt TEXT NOT NULL, createdAt INTEGER NOT NULL,
        PRIMARY KEY (bookId, chapterId, paragraphId)
      );
      CREATE TABLE IF NOT EXISTS paragraph_translations (
        bookId TEXT NOT NULL, chapterId TEXT NOT NULL, paragraphId TEXT NOT NULL,
        sourceText TEXT NOT NULL, translatedText TEXT NOT NULL, engine TEXT NOT NULL,
        PRIMARY KEY (bookId, chapterId, paragraphId),
        FOREIGN KEY (bookId, chapterId) REFERENCES chapters(bookId, id) ON DELETE CASCADE
      );
    `);
    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if (version!.user_version < 1) await db.withExclusiveTransactionAsync(async txn => {
      await txn.runAsync(`INSERT INTO book_details (bookId, finished, readingList)
        SELECT bookId, 1, 0 FROM reading_progress WHERE progress >= 100
        ON CONFLICT(bookId) DO UPDATE SET finished = 1, readingList = 0`);
      await txn.execAsync('PRAGMA user_version = 1');
    });
    return db;
  })().catch(error => { connection = undefined; throw error; });
  return connection;
}

const bookQuery = `SELECT b.id, b.title, b.author, b.language, b.chapterCount,
  b.importedAt, p.progress, p.updatedAt AS lastReadAt, COALESCE(d.finished, 0) AS finished, COALESCE(d.readingList, 0) AS readingList FROM books b LEFT JOIN reading_progress p ON p.bookId = b.id LEFT JOIN book_details d ON d.bookId = b.id`;

export async function listBooks(): Promise<BookSummary[]> {
  return (await database()).getAllAsync<BookSummary>(`${bookQuery} ORDER BY b.importedAt DESC`);
}

export async function getBook(id: string) {
  return (await database()).getFirstAsync<BookSummary>(`${bookQuery} WHERE b.id = ?`, id);
}

export async function saveBook(id: string, book: ParsedBook): Promise<BookSummary> {
  const db = await database();
  await write(() => db.withExclusiveTransactionAsync(async txn => {
    await txn.runAsync('INSERT INTO books (id, title, author, language, chapterCount, importedAt) VALUES (?, ?, ?, ?, ?, ?)',
      id, book.title, book.author, book.language, book.chapters.length, Date.now());
    for (const [position, chapter] of book.chapters.entries()) {
      await txn.runAsync('INSERT INTO chapters (bookId, id, position, title, content) VALUES (?, ?, ?, ?, ?)',
        id, chapter.id, position, chapter.title, JSON.stringify(chapter));
    }
  }));
  return { id, title: book.title, author: book.author, language: book.language, chapterCount: book.chapters.length };
}

export async function listChapters(bookId: string): Promise<ChapterSummary[]> {
  return (await database()).getAllAsync<ChapterSummary>('SELECT id, title FROM chapters WHERE bookId = ? ORDER BY position', bookId);
}

export async function loadChapter(bookId: string, id: string): Promise<Chapter> {
  const row = await (await database()).getFirstAsync<{ content: string }>('SELECT content FROM chapters WHERE bookId = ? AND id = ?', bookId, id);
  if (!row) throw new Error('本地章节不存在，请返回书架重新打开。');
  const chapter = JSON.parse(row.content) as Chapter;
  const translations = await (await database()).getAllAsync<{ paragraphId: string; sourceText: string; translatedText: string; engine: string }>(
    'SELECT paragraphId, sourceText, translatedText, engine FROM paragraph_translations WHERE bookId = ? AND chapterId = ?', bookId, id);
  const byId = new Map(translations.map(entry => [entry.paragraphId, entry]));
  const title = byId.get(`title:${id}`);
  return {
    ...chapter,
    ...(title?.sourceText === chapter.title ? { titleTranslation: title.translatedText, titleTranslationEngine: title.engine } : {}),
    paragraphs: chapter.paragraphs.map(paragraph => {
      const cached = byId.get(paragraph.id);
      return cached?.sourceText === paragraph.text ? { ...paragraph, translation: cached.translatedText, translationEngine: cached.engine } : paragraph;
    }),
  };
}

export async function saveParagraphTranslation(bookId: string, chapterId: string, paragraphId: string, sourceText: string, translatedText: string, engine: string) {
  if (!translatedText.trim()) throw new Error('译文为空，未保存。');
  await write(async () => (await database()).runAsync(`INSERT INTO paragraph_translations (bookId, chapterId, paragraphId, sourceText, translatedText, engine)
    VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(bookId, chapterId, paragraphId) DO UPDATE SET
    sourceText = excluded.sourceText, translatedText = excluded.translatedText, engine = excluded.engine`,
  bookId, chapterId, paragraphId, sourceText, translatedText, engine));
}

export async function loadReaderSettings(): Promise<ReaderSettings> {
  const row = await (await database()).getFirstAsync<{ content: string }>('SELECT content FROM reader_preferences WHERE id = 1');
  if (!row) return defaultSettings;
  try { return validateSettings(JSON.parse(row.content)); }
  catch { throw new Error('阅读设置无法读取，请重新选择外观以保存设置。'); }
}

export async function saveReaderSettings(settings: ReaderSettings) {
  await write(async () => (await database()).runAsync('INSERT INTO reader_preferences (id, content) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET content = excluded.content', JSON.stringify(validateSettings(settings))));
}

export async function loadReadingPosition(bookId: string): Promise<ReadingPosition | null> {
  return (await database()).getFirstAsync<ReadingPosition>('SELECT chapterId, paragraphId, progress FROM reading_progress WHERE bookId = ?', bookId);
}

export async function saveReadingPosition(bookId: string, position: ReadingPosition) {
  if (!Number.isFinite(position.progress) || position.progress < 0 || position.progress > 100) throw new Error('阅读进度无效。');
  await write(async () => (await database()).withExclusiveTransactionAsync(async txn => {
    await txn.runAsync(`INSERT INTO reading_progress (bookId, chapterId, paragraphId, progress, updatedAt) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(bookId) DO UPDATE SET chapterId = excluded.chapterId, paragraphId = excluded.paragraphId, progress = excluded.progress, updatedAt = excluded.updatedAt`,
    bookId, position.chapterId, position.paragraphId, position.progress, Date.now());
    if (position.progress === 100) await txn.runAsync(`INSERT INTO book_details (bookId, finished, readingList) VALUES (?, 1, 0)
      ON CONFLICT(bookId) DO UPDATE SET finished = 1, readingList = 0`, bookId);
  }));
}

export async function listBookmarks(bookId: string): Promise<Bookmark[]> {
  return (await database()).getAllAsync<Bookmark>(`SELECT m.chapterId, m.paragraphId, m.excerpt, m.createdAt, c.title AS chapterTitle
    FROM bookmarks m JOIN chapters c ON c.bookId = m.bookId AND c.id = m.chapterId
    WHERE m.bookId = ? ORDER BY m.createdAt DESC`, bookId);
}

export async function toggleBookmark(bookId: string, chapterId: string, paragraphId: string, excerpt: string) {
  await write(async () => (await database()).withExclusiveTransactionAsync(async txn => {
    const existing = await txn.getFirstAsync('SELECT 1 FROM bookmarks WHERE bookId = ? AND chapterId = ? AND paragraphId = ?', bookId, chapterId, paragraphId);
    if (existing) await txn.runAsync('DELETE FROM bookmarks WHERE bookId = ? AND chapterId = ? AND paragraphId = ?', bookId, chapterId, paragraphId);
    else await txn.runAsync('INSERT INTO bookmarks (bookId, chapterId, paragraphId, excerpt, createdAt) VALUES (?, ?, ?, ?, ?)', bookId, chapterId, paragraphId, excerpt.slice(0, 160), Date.now());
  }));
}


export async function isBookTranslated(bookId: string, engine: string) {
  const chapters = await listChapters(bookId);
  if (!chapters.length) return false;
  for (const chapter of chapters) {
    if (!chapterTranslationComplete(await loadChapter(bookId, chapter.id), engine)) return false;
  }
  return true;
}
export async function renameBook(bookId: string, title: string) {
  const value = title.trim();
  if (!value || value.length > 200) throw new Error('书名须为 1–200 个字符。');
  await write(async () => (await database()).runAsync('UPDATE books SET title = ? WHERE id = ?', value, bookId));
}
export async function setBookFlag(bookId: string, flag: 'finished' | 'readingList', enabled: boolean) {
  if (flag !== 'finished' && flag !== 'readingList') throw new Error('无效的图书状态。');
  await write(async () => (await database()).runAsync(`INSERT INTO book_details (bookId, finished, readingList) VALUES (?, ?, ?)
    ON CONFLICT(bookId) DO UPDATE SET ${flag} = excluded.${flag}${enabled ? (flag === 'finished' ? ', readingList = 0' : ', finished = 0') : ''}`,
  bookId, flag === 'finished' && enabled ? 1 : 0, flag === 'readingList' && enabled ? 1 : 0));
}
export async function deleteBook(bookId: string) {
  await write(async () => (await database()).withExclusiveTransactionAsync(async txn => {
    await txn.runAsync('DELETE FROM bookmarks WHERE bookId = ?', bookId);
    await txn.runAsync('DELETE FROM reading_progress WHERE bookId = ?', bookId);
    await txn.runAsync('DELETE FROM chapters WHERE bookId = ?', bookId);
    await txn.runAsync('DELETE FROM books WHERE id = ?', bookId);
  }));
}
export async function loadLibrarySettings(): Promise<LibrarySettings> {
  const row = await (await database()).getFirstAsync<{ content: string }>('SELECT content FROM library_preferences WHERE id = 1');
  return row ? validateLibrarySettings(JSON.parse(row.content)) : defaultLibrarySettings;
}
export async function saveLibrarySettings(settings: LibrarySettings) {
  await write(async () => (await database()).runAsync('INSERT INTO library_preferences (id, content) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET content = excluded.content', JSON.stringify(validateLibrarySettings(settings))));
}
