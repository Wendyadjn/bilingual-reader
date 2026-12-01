import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { deleteBook } from '../storage/database';

function originalBook(id: string) {
  if (!/^[a-f0-9]{64}$/.test(id)) throw new Error('无效的本地图书标识。');
  return new File(Paths.document, 'books', `${id}.epub`);
}
export async function removeEpub(id: string) {
  const file = originalBook(id);
  // Delete records first so a database error cannot remove an active book's file.
  await deleteBook(id);
  if (file.exists) file.delete();
}
export async function shareOriginal(id: string) {
  const file = originalBook(id);
  if (!file.exists) throw new Error('本地原书文件不存在。');
  if (!await Sharing.isAvailableAsync()) throw new Error('当前设备不支持分享。');
  await Sharing.shareAsync(file.uri, { mimeType: 'application/epub+zip', UTI: 'org.idpf.epub-container', dialogTitle: '分享原书' });
}
