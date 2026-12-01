import type { BookSummary } from '../types/book';
export type LibrarySettings = { view: 'grid' | 'list'; sort: 'recent' | 'title' | 'author' | 'added'; filter: 'all' | 'readingList' | 'finished' };
export const defaultLibrarySettings: LibrarySettings = { view: 'grid', sort: 'added', filter: 'all' };
export function validateLibrarySettings(value: unknown): LibrarySettings {
  const input = value as Partial<LibrarySettings> | null;
  return { view: input?.view === 'list' ? 'list' : 'grid', sort: input && ['recent', 'title', 'author', 'added'].includes(input.sort ?? '') ? input.sort! : 'added', filter: input?.filter === 'readingList' || input?.filter === 'finished' ? input.filter : 'all' };
}
export function libraryBooks(books: BookSummary[], settings: LibrarySettings) {
  return books.filter(book => settings.filter === 'all' || (settings.filter === 'readingList' ? book.readingList : book.finished)).sort((a, b) => {
    const added = (b.importedAt ?? 0) - (a.importedAt ?? 0) || a.id.localeCompare(b.id);
    if (settings.sort === 'recent') return (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0) || added;
    if (settings.sort === 'title' || settings.sort === 'author') return a[settings.sort].localeCompare(b[settings.sort], 'zh-Hans', { numeric: true, sensitivity: 'base' }) || added;
    return added;
  });
}
