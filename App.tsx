import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { importEpub } from './src/epub/import';
import { listBooks, listChapters, loadChapter } from './src/storage/database';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { ReaderScreen } from './src/screens/ReaderScreen';
import type { BookSummary, Chapter, ChapterSummary } from './src/types/book';

export default function App() {
  const [books, setBooks] = useState<BookSummary[]>([]);
  const [book, setBook] = useState<BookSummary | null>(null);
  const [chapters, setChapters] = useState<ChapterSummary[]>([]);
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [status, setStatus] = useState('正在打开书架…');
  const [error, setError] = useState('');
  const locked = useRef(false);

  async function run(message: string, task: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setError(''); setStatus(message);
    try { await task(); }
    catch (e) { setError(e instanceof Error ? e.message : '操作失败，请重试。'); }
    finally { locked.current = false; setStatus(''); }
  }
  const refresh = () => run('正在打开书架…', async () => setBooks(await listBooks()));
  useEffect(() => { void refresh(); }, []);

  function back() {
    if (locked.current) return;
    if (chapter) setChapter(null); else setBook(null);
    setError('');
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (locked.current) return true;
      if (!book) return false;
      back(); return true;
    });
    return () => listener.remove();
  }, [book, chapter]);

  return <SafeAreaView style={styles.container}>
    <StatusBar style="dark" />
    {status ? <View accessibilityLiveRegion="polite" style={styles.notice}><ActivityIndicator color="#285c49" /><Text style={styles.message}>{status}</Text></View> : null}
    {error ? <View accessibilityRole="alert" style={styles.error}>
      <Text style={styles.errorText}>{error}</Text>
      <Pressable accessibilityRole="button" onPress={() => { setBook(null); setChapter(null); void refresh(); }} disabled={!!status} style={styles.retry}><Text style={styles.errorText}>返回书架并重试</Text></Pressable>
    </View> : null}
    {book ? <ReaderScreen book={book} chapters={chapters} chapter={chapter} busy={!!status} onBack={back}
      onSelect={id => void run('正在打开章节…', async () => setChapter(await loadChapter(book.id, id)))} />
      : <LibraryScreen books={books} busy={!!status}
        onOpen={selected => void run('正在打开图书…', async () => {
          const contents = await listChapters(selected.id);
          setChapters(contents); setChapter(null); setBook(selected);
        })}
        onImport={() => void run('请选择 EPUB 文件…', async () => {
          const result = await importEpub(setStatus);
          if (!result) return;
          setBooks(await listBooks());
          if (result.duplicate) Alert.alert('已在书架中', '这本书已经导入，无需重复添加。');
        })} />}
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f3eb' }, notice: { padding: 14, flexDirection: 'row', gap: 10, alignItems: 'center' },
  message: { fontSize: 15, color: '#285c49', flex: 1 }, error: { padding: 16, backgroundColor: '#fce9e5', gap: 6 },
  errorText: { color: '#8a2921', fontSize: 15, lineHeight: 23 }, retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
