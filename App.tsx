import { exportBilingualBook } from './src/epub/export';
import { removeEpub, shareOriginal } from './src/epub/manage';
import { defaultLibrarySettings, type LibrarySettings } from './src/library/settings';
import { loadLibrarySettings, saveLibrarySettings, renameBook, setBookFlag } from './src/storage/database';
import { FadeIn, LoadingOverlay } from './src/components/Motion';
import { useEffect, useRef, useState } from 'react';
import { Alert, Appearance, Pressable, SafeAreaView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { importEpub } from './src/epub/import';
import { listBooks, listChapters, loadChapter, listBookmarks, loadReaderSettings, loadReadingPosition, saveReaderSettings, saveReadingPosition, toggleBookmark } from './src/storage/database';
import { defaultSettings, themes, type Bookmark, type ReaderSettings as Settings } from './src/reader/settings';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { ReaderScreen } from './src/screens/ReaderScreen';
import type { BookSummary, Chapter, ChapterSummary } from './src/types/book';
import { useOfflineTranslation } from './src/translation/useOfflineTranslation';

export default function App() {
  const translation = useOfflineTranslation();
  const [librarySettings, setLibrarySettings] = useState<LibrarySettings>(defaultLibrarySettings);
  const [books, setBooks] = useState<BookSummary[]>([]);
  const [book, setBook] = useState<BookSummary | null>(null);
  const [chapters, setChapters] = useState<ChapterSummary[]>([]);
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [target, setTarget] = useState<{ paragraphId?: string; revision: number }>({ revision: 0 });
  const [status, setStatus] = useState('正在打开书库…');
  const [error, setError] = useState('');
  const locked = useRef(false);
  const systemScheme = useColorScheme();
  const appDark = settings.appearance === 'dark' || (settings.appearance === 'system' && systemScheme === 'dark');
  const colors = book ? themes[settings.theme] : appDark ? themes.dark : themes.white;

  useEffect(() => { Appearance.setColorScheme(settings.appearance === 'system' ? 'auto' : settings.appearance); }, [settings.appearance]);

  function reportError(error: unknown) { setError(error instanceof Error ? error.message : '操作失败，请重试。'); }
  async function run(message: string, task: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setError(''); setStatus(message);
    try { await task(); }
    catch (error) { reportError(error); }
    finally { locked.current = false; setStatus(''); }
  }
  useEffect(() => {
    void run('正在打开书库…', async () => {
      const [library, savedSettings, libraryPreferences] = await Promise.all([listBooks(), loadReaderSettings(), loadLibrarySettings()]);
      setBooks(library); setSettings(savedSettings); setLibrarySettings(libraryPreferences);
    });
  }, []);

  function closeBook() {
    void run('正在打开书库…', async () => {
      setBooks(await listBooks()); setBook(null); setChapter(null);
    });
  }
  function openBook(selected: BookSummary) {
    void run('正在打开图书…', async () => {
      const [contents, savedPosition, marks] = await Promise.all([listChapters(selected.id), loadReadingPosition(selected.id), listBookmarks(selected.id)]);
      const entry = contents.find(c => c.id === savedPosition?.chapterId) ?? contents[0];
      if (!entry) throw new Error('图书没有本地章节，请重新导入。');
      const content = await loadChapter(selected.id, entry.id);
      setChapters(contents); setBookmarks(marks); setChapter(content); setBook(selected);
      setTarget(previous => ({ paragraphId: savedPosition?.chapterId === entry.id ? savedPosition.paragraphId : undefined, revision: previous.revision + 1 }));
    });
  }
  function exportBook(selected: BookSummary) {
    return run('正在生成双语 EPUB…', async () => {
      if (translation.job?.bookId === selected.id && (translation.job.status === 'running' || translation.job.status === 'pausing')) throw new Error('请先暂停翻译，再导出。');
      await exportBilingualBook(selected.id, setStatus);
    });
  }
  function changeSettings(next: Settings) {
    setSettings(next);
    void saveReaderSettings(next).catch(reportError);
  }

  return <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
    <StatusBar style={(book ? settings.theme === 'dark' : appDark) ? 'light' : 'dark'} />
    {error ? <View accessibilityRole="alert" style={[styles.error, { backgroundColor: colors.surface }]}>
      <Text style={[styles.errorText, { color: colors.text }]}>{error}</Text>
      <Pressable accessibilityRole="button" onPress={closeBook} disabled={!!status} style={styles.retry}><Text style={[styles.errorText, { color: colors.text }]}>重新打开书库</Text></Pressable>
    </View> : null}
    <FadeIn key={book?.id ?? 'library'}>{book && chapter ? <ReaderScreen key={`${book.id}:${chapter.id}:${target.revision}`} book={book} chapters={chapters} chapter={chapter} initialParagraphId={target.paragraphId}
      settings={settings} bookmarks={bookmarks} translation={translation} busy={!!status} onExport={() => void exportBook(book)} onBack={closeBook} onSettings={changeSettings} onError={reportError}
      onPosition={position => saveReadingPosition(book.id, position)}
      onBookmark={async (chapterId, paragraph) => {
        await toggleBookmark(book.id, chapterId, paragraph.id, paragraph.text);
        setBookmarks(await listBookmarks(book.id));
      }}
      onLoadChapter={id => loadChapter(book.id, id)}
      onSelect={(chapterId, paragraphId) => void run('正在打开章节…', async () => {
        const content = await loadChapter(book.id, chapterId);
        setChapter(content); setTarget(previous => ({ paragraphId, revision: previous.revision + 1 }));
      })} />
      : <LibraryScreen librarySettings={librarySettings} onLibrarySettings={next => { setLibrarySettings(next); void saveLibrarySettings(next).catch(reportError); }}
        onExport={exportBook}
        onRename={(selected, title) => run('正在保存书名…', async () => { await renameBook(selected.id, title); setBooks(await listBooks()); })}
        onFlag={(selected, flag, enabled) => run('正在保存阅读状态…', async () => { await setBookFlag(selected.id, flag, enabled); setBooks(await listBooks()); })}
        onShare={selected => run('正在分享原书…', () => shareOriginal(selected.id))}
        onRemove={selected => run('正在移除图书…', async () => {
          if (translation.job?.bookId === selected.id && (translation.job.status === 'running' || translation.job.status === 'pausing')) throw new Error('请先暂停这本书的翻译，再移除。');
          try { await removeEpub(selected.id); }
          finally {
            const next = await listBooks();
            if (!next.some(item => item.id === selected.id)) translation.forgetBook(selected.id);
            setBooks(next);
          }
        })}
        settings={settings} colors={appDark ? themes.dark : themes.white} onSettings={changeSettings} books={books} busy={!!status} onOpen={openBook}
        onImport={() => void run('请选择 EPUB 文件…', async () => {
          const result = await importEpub(setStatus);
          if (!result) return;
          setBooks(await listBooks());
          if (result.duplicate) Alert.alert('已在书库中', '这本书已经导入，无需重复添加。');
        })} />}</FadeIn>
    <LoadingOverlay active={!!status} color={colors.accent} surface={colors.surface} label={status} />
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  container: { flex: 1 }, error: { padding: 16, backgroundColor: '#fce9e5', gap: 6 },
  errorText: { color: '#8a2921', fontSize: 14, lineHeight: 22 }, retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
