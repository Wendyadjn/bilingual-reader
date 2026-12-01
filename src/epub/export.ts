import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getBook, listChapters, loadChapter } from '../storage/database';
import type { Chapter } from '../types/book';
import { createBilingualEpub, exportFilename, validateExportChapter } from './package';

export async function exportBilingualBook(bookId: string, onProgress: (message: string) => void) {
  if (!await Sharing.isAvailableAsync()) throw new Error('当前设备不支持分享。');
  const book = await getBook(bookId);
  if (!book) throw new Error('本地图书不存在。');
  const entries = await listChapters(bookId);
  const chapters: Chapter[] = [];
  for (const [index, entry] of entries.entries()) {
    onProgress(`正在读取第 ${index + 1}/${entries.length} 章…`);
    const chapter = await loadChapter(bookId, entry.id);
    validateExportChapter(chapter, index);
    chapters.push(chapter);
  }
  onProgress('正在打包双语 EPUB…');
  const now = new Date();
  const bytes = await createBilingualEpub(book, chapters, now);
  const directory = new Directory(Paths.cache, 'exports');
  directory.create({ idempotent: true });
  const file = new File(directory, exportFilename(book.title, now.getTime()));
  try {
    file.create({ overwrite: true });
    file.write(bytes);
    onProgress('正在打开分享…');
    await Sharing.shareAsync(file.uri, { mimeType: 'application/epub+zip', UTI: 'org.idpf.epub-container', dialogTitle: '导出双语 EPUB' });
  } finally {
    if (file.exists) file.delete();
  }
}
