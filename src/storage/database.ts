import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import type { BookSummary, Chapter, ChapterSummary, ParsedBook } from '../types/book';

let connection: Promise<SQLiteDatabase> | undefined;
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
    `);
    return db;
  })().catch(error => { connection = undefined; throw error; });
  return connection;
}

export async function listBooks(): Promise<BookSummary[]> {
  return (await database()).getAllAsync<BookSummary>('SELECT id, title, author, language, chapterCount FROM books ORDER BY importedAt DESC');
}

export async function getBook(id: string) {
  return (await database()).getFirstAsync<BookSummary>('SELECT id, title, author, language, chapterCount FROM books WHERE id = ?', id);
}

export async function saveBook(id: string, book: ParsedBook): Promise<BookSummary> {
  const db = await database();
  await db.withExclusiveTransactionAsync(async txn => {
    await txn.runAsync('INSERT INTO books (id, title, author, language, chapterCount, importedAt) VALUES (?, ?, ?, ?, ?, ?)',
      id, book.title, book.author, book.language, book.chapters.length, Date.now());
    for (const [position, chapter] of book.chapters.entries()) {
      await txn.runAsync('INSERT INTO chapters (bookId, id, position, title, content) VALUES (?, ?, ?, ?, ?)',
        id, chapter.id, position, chapter.title, JSON.stringify(chapter));
    }
  });
  return { id, title: book.title, author: book.author, language: book.language, chapterCount: book.chapters.length };
}

export async function listChapters(bookId: string): Promise<ChapterSummary[]> {
  return (await database()).getAllAsync<ChapterSummary>('SELECT id, title FROM chapters WHERE bookId = ? ORDER BY position', bookId);
}

export async function loadChapter(bookId: string, id: string): Promise<Chapter> {
  const row = await (await database()).getFirstAsync<{ content: string }>('SELECT content FROM chapters WHERE bookId = ? AND id = ?', bookId, id);
  if (!row) throw new Error('本地章节不存在，请返回书架重新打开。');
  return JSON.parse(row.content) as Chapter;
}
