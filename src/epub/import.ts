import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { getBook, saveBook } from '../storage/database';
import { MAX_EPUB_BYTES, parseEpub } from './parse';

export async function importEpub(onProgress: (message: string) => void) {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/epub+zip', 'application/octet-stream'], copyToCacheDirectory: true, multiple: false,
  });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  const source = new File(asset.uri);
  try {
    if (!/\.epub$/i.test(asset.name)) throw new Error('请选择扩展名为 .epub 的电子书。');
    if (source.size > MAX_EPUB_BYTES) throw new Error('图书超过 20 MB，当前版本暂不支持。');
    onProgress('正在读取本地图书…');
    const id = await source.digest('SHA-256');
    const existing = await getBook(id);
    if (existing) return { book: existing, duplicate: true };
    const parsed = await parseEpub(await source.bytes(), asset.name.replace(/\.epub$/i, ''), onProgress);
    onProgress('正在保存图书…');
    const directory = new Directory(Paths.document, 'books');
    directory.create({ idempotent: true });
    const original = new File(directory, `${id}.epub`);
    try {
      // No database record exists here; replace any partial copy from an interrupted import.
      if (original.exists) original.delete();
      await source.copy(original);
      return { book: await saveBook(id, parsed), duplicate: false };
    } catch (error) {
      if (original.exists) original.delete();
      throw error;
    }
  } finally {
    // Only delete the picker-created cache copy, never the user's source document.
    if (source.uri.startsWith(`${Paths.cache.uri.replace(/\/$/, '')}/`) && source.exists) {
      try { source.delete(); } catch (error) { console.warn('未能清理导入缓存', error); }
    }
  }
}
