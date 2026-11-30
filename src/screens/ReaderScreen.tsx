import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View, type FlatListProps } from 'react-native';
import { BilingualParagraph } from '../components/BilingualParagraph';
import { ReaderSettings } from '../components/ReaderSettings';
import { readingProgress, themes, type Bookmark, type ReaderSettings as Settings, type ReadingPosition } from '../reader/settings';
import { isSampleBook, sampleTranslation } from '../translation/sample';
import type { BookSummary, Chapter, ChapterSummary, Paragraph } from '../types/book';

type Props = {
  book: BookSummary; chapters: ChapterSummary[]; chapter: Chapter; initialParagraphId?: string;
  settings: Settings; bookmarks: Bookmark[]; busy: boolean; onBack: () => void;
  onSelect: (chapterId: string, paragraphId?: string) => void;
  onSettings: (settings: Settings) => void;
  onPosition: (position: ReadingPosition) => Promise<void>;
  onBookmark: (paragraph: Paragraph) => Promise<void>;
  onError: (error: unknown) => void;
};

export function ReaderScreen({ book, chapters, chapter, initialParagraphId, settings, bookmarks, busy, onBack, onSelect, onSettings, onPosition, onBookmark, onError }: Props) {
  const colors = themes[settings.theme];
  const data = useMemo(() => chapter.paragraphs.filter((p, i) => !(i === 0 && p.kind === 'heading' && p.text === chapter.title && chapter.paragraphs.length > 1)), [chapter]);
  const initialIndex = Math.max(0, data.findIndex(p => p.id === initialParagraphId));
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'settings' | 'contents' | 'bookmarks' | null>(null);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const list = useRef<FlatList<Paragraph>>(null);
  const current = useRef(initialIndex);
  const pendingIndex = useRef<number | null>(initialIndex);
  const attempts = useRef(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const restoreTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const chapterIndex = chapters.findIndex(c => c.id === chapter.id);
  const viewability = useRef({ viewAreaCoveragePercentThreshold: 10, minimumViewTime: 100 }).current;
  const makePosition = (index: number, lastVisible = index): ReadingPosition => ({
    chapterId: chapter.id, paragraphId: data[index].id,
    progress: readingProgress(chapterIndex, chapters.length, chapter.paragraphs.findIndex(p => p.id === data[lastVisible].id), chapter.paragraphs.length),
  });
  const [progress, setProgress] = useState(() => makePosition(initialIndex).progress);
  const position = useRef(makePosition(initialIndex));
  const callbacks = useRef({ onPosition, onError });
  callbacks.current = { onPosition, onError };

  async function flush() {
    clearTimeout(saveTimer.current);
    await callbacks.current.onPosition(position.current);
  }
  function restore() {
    if (pendingIndex.current === null) return;
    list.current?.scrollToIndex({ index: pendingIndex.current, animated: false, viewPosition: 0.05 });
  }
  useEffect(() => {
    pendingIndex.current = current.current;
    attempts.current = 0;
    restoreTimer.current = setTimeout(restore, 100);
    return () => clearTimeout(restoreTimer.current);
  }, [settings.fontSize, settings.lineHeight, settings.bilingual]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state !== 'active') void flush().catch(error => callbacks.current.onError(error));
    });
    return () => {
      listener.remove();
      clearTimeout(restoreTimer.current);
      void flush().catch(error => callbacks.current.onError(error));
    };
  }, []);

  const onViewableItemsChanged = useRef<NonNullable<FlatListProps<Paragraph>['onViewableItemsChanged']>>(({ viewableItems }) => {
    const visible = viewableItems.filter(item => item.isViewable && item.index != null);
    let index = visible[0]?.index;
    if (pendingIndex.current !== null) {
      if (!viewableItems.some(item => item.index === pendingIndex.current && item.isViewable)) return;
      index = pendingIndex.current;
      pendingIndex.current = null;
      clearTimeout(restoreTimer.current);
    }
    if (index == null) return;
    current.current = index;
    position.current = makePosition(index, Math.max(index, visible[visible.length - 1]?.index ?? index));
    setCurrentIndex(index);
    setProgress(position.current.progress);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { void flush().catch(error => callbacks.current.onError(error)); }, 350);
  }).current;

  async function navigate(chapterId?: string, paragraphId?: string) {
    try {
      await flush();
      setSheet(null);
      if (chapterId) onSelect(chapterId, paragraphId); else onBack();
    } catch (error) { onError(error); }
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy) void navigate();
      return true;
    });
    return () => listener.remove();
  }, [busy]);
  const activeParagraph = data.find(p => p.id === selectedId) ?? data[currentIndex];
  const marked = bookmarks.some(mark => mark.chapterId === chapter.id && mark.paragraphId === activeParagraph.id);
  async function bookmark() {
    if (bookmarkBusy) return;
    setBookmarkBusy(true);
    try { await onBookmark(activeParagraph); }
    catch (error) { onError(error); }
    finally { setBookmarkBusy(false); }
  }

  return <View style={[styles.container, { backgroundColor: colors.background }]}>
    <View style={styles.topbar}>
      <Pressable accessibilityRole="button" accessibilityLabel="返回书库" disabled={busy} onPress={() => void navigate()} style={[styles.roundButton, { backgroundColor: colors.surface }]}><Text style={{ color: colors.text, fontSize: 28, marginTop: -3 }}>‹</Text></Pressable>
      <Text numberOfLines={1} style={[styles.bookTitle, { color: colors.secondary }]}>{book.title}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={marked ? '移除此段书签' : '为当前段落添加书签'} accessibilityState={{ selected: marked }} disabled={busy || bookmarkBusy} onPress={() => void bookmark()} style={[styles.bookmarkButton, { backgroundColor: marked ? colors.highlight : colors.surface }]}><Text style={{ fontSize: 12, color: marked ? colors.accent : colors.text }}>{marked ? '已标记' : '＋书签'}</Text></Pressable>
    </View>
    <FlatList ref={list} data={data} keyExtractor={p => p.id} contentContainerStyle={styles.readingPage}
      extraData={{ settings, selectedId, bookmarks }}
      viewabilityConfig={viewability}
      onViewableItemsChanged={onViewableItemsChanged}
      onLayout={restore}
      onScrollBeginDrag={() => { pendingIndex.current = null; clearTimeout(restoreTimer.current); setSelectedId(null); }}
      onScrollToIndexFailed={({ averageItemLength, index }) => {
        if (pendingIndex.current === null) return;
        if (++attempts.current > 8) {
          pendingIndex.current = null;
          onError(new Error('已打开章节，但无法精确定位到段落，请手动滚动到阅读位置。'));
          return;
        }
        list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
        clearTimeout(restoreTimer.current);
        restoreTimer.current = setTimeout(restore, 150);
      }}
      ListHeaderComponent={<View style={styles.chapterHeader}>
        <Text style={[styles.chapterNumber, { color: colors.secondary }]}>第 {chapterIndex + 1} 章</Text>
        <Text accessibilityRole="header" style={[styles.chapterTitle, { color: colors.text, fontSize: settings.fontSize + 12, lineHeight: (settings.fontSize + 12) * 1.35 }]}>{chapter.title}</Text>
        {settings.bilingual && sampleTranslation(book, chapter.title) ? <Text style={[styles.chapterTranslation, { color: colors.secondary }]}>{sampleTranslation(book, chapter.title)}</Text> : null}
        {settings.bilingual ? <Text style={[styles.translationLabel, { color: colors.secondary }]}>{isSampleBook(book) ? '样例译文' : '译文待生成'}</Text> : null}
      </View>}
      renderItem={({ item }) => <BilingualParagraph paragraph={item} translation={sampleTranslation(book, item.text)} settings={settings}
        selected={selectedId === item.id} bookmarked={bookmarks.some(mark => mark.chapterId === chapter.id && mark.paragraphId === item.id)}
        onPress={() => setSelectedId(selectedId === item.id ? null : item.id)} />} />
    <View style={[styles.footer, { borderColor: colors.border }]}>
      <View style={styles.progressRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="上一章" disabled={busy || chapterIndex <= 0} onPress={() => void navigate(chapters[chapterIndex - 1].id)} style={[styles.arrow, (chapterIndex <= 0 || busy) && { opacity: 0.25 }]}><Text style={{ color: colors.text, fontSize: 20 }}>‹</Text></Pressable>
        <Text style={[styles.progressText, { color: colors.secondary }]}>{chapterIndex + 1} / {chapters.length} 章 · 已读 {Math.round(progress)}%</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="下一章" disabled={busy || chapterIndex >= chapters.length - 1} onPress={() => void navigate(chapters[chapterIndex + 1].id)} style={[styles.arrow, (chapterIndex >= chapters.length - 1 || busy) && { opacity: 0.25 }]}><Text style={{ color: colors.text, fontSize: 20 }}>›</Text></Pressable>
      </View>
      <View style={[styles.toolbar, { backgroundColor: colors.surface }]}>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => setSheet('contents')} style={styles.tool}><Text style={[styles.toolText, { color: colors.text }]}>目录</Text></Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable accessibilityRole="button" accessibilityLabel="阅读外观设置" disabled={busy} onPress={() => setSheet('settings')} style={styles.tool}><Text style={{ color: colors.text, fontSize: 21, fontFamily: 'Georgia' }}>Aa</Text></Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable accessibilityRole="button" accessibilityLabel={settings.bilingual ? '切换为仅原文' : '切换为双语对照'} disabled={busy} onPress={() => onSettings({ ...settings, bilingual: !settings.bilingual })} style={styles.tool}><Text style={[styles.toolText, { color: colors.accent }]}>{settings.bilingual ? '双语' : '原文'}</Text></Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => setSheet('bookmarks')} style={styles.tool}><Text style={[styles.toolText, { color: colors.text }]}>书签</Text></Pressable>
      </View>
    </View>
    <Modal visible={sheet !== null} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
      <View style={styles.modal}>
        <Pressable accessibilityRole="button" accessibilityLabel="关闭阅读菜单" style={styles.backdrop} onPress={() => setSheet(null)} />
        <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.background }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.sheetHeader}>
            <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 21, fontWeight: '600' }}>{sheet === 'settings' ? '主题与设置' : sheet === 'contents' ? '目录' : '我的书签'}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="关闭阅读菜单" onPress={() => setSheet(null)} style={[styles.roundButton, { backgroundColor: colors.surface }]}><Text style={{ color: colors.secondary, fontSize: 22 }}>×</Text></Pressable>
          </View>
          {sheet === 'settings' ? <ScrollView contentContainerStyle={styles.sheetContent}><ReaderSettings settings={settings} onChange={onSettings} /></ScrollView>
            : sheet === 'contents' ? <FlatList data={chapters} keyExtractor={item => item.id} contentContainerStyle={styles.sheetContent}
              renderItem={({ item, index }) => <Pressable accessibilityRole="button" accessibilityState={{ selected: item.id === chapter.id }} disabled={busy} onPress={() => void navigate(item.id)} style={[styles.sheetRow, { borderColor: colors.border }]}>
                <Text style={{ color: colors.secondary, fontSize: 12, marginBottom: 6 }}>第 {index + 1} 章</Text><Text style={{ color: item.id === chapter.id ? colors.accent : colors.text, fontSize: 17, lineHeight: 25 }}>{item.title}</Text>
              </Pressable>} />
              : <FlatList data={bookmarks} keyExtractor={item => `${item.chapterId}:${item.paragraphId}`} contentContainerStyle={styles.sheetContent}
                ListEmptyComponent={<Text style={{ color: colors.secondary, fontSize: 15, lineHeight: 25 }}>还没有书签。阅读时点击右上角“＋书签”，即可标记当前段落。</Text>}
                renderItem={({ item }) => <Pressable accessibilityRole="button" disabled={busy} onPress={() => void navigate(item.chapterId, item.paragraphId)} style={[styles.sheetRow, { borderColor: colors.border }]}>
                  <Text numberOfLines={1} style={{ color: colors.accent, fontSize: 13, marginBottom: 8 }}>{item.chapterTitle}</Text><Text numberOfLines={3} style={{ color: colors.text, fontSize: 16, lineHeight: 25 }}>{item.excerpt}</Text>
                </Pressable>} />}
        </View>
      </View>
    </Modal>
  </View>;
}
const styles = StyleSheet.create({
  container: { flex: 1 }, topbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, paddingTop: 10, paddingBottom: 5, gap: 14 },
  roundButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, bookTitle: { flex: 1, textAlign: 'center', fontSize: 12 }, bookmarkButton: { minWidth: 64, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9 },
  readingPage: { paddingHorizontal: 22, paddingBottom: 32 }, chapterHeader: { paddingHorizontal: 10, paddingTop: 36, paddingBottom: 27 }, chapterNumber: { fontSize: 12, letterSpacing: 2, marginBottom: 18 }, chapterTitle: { fontFamily: 'Georgia', fontWeight: '600', letterSpacing: -0.6 }, chapterTranslation: { fontSize: 20, marginTop: 12 }, translationLabel: { fontSize: 11, marginTop: 19, letterSpacing: 1 },
  footer: { paddingHorizontal: 22, paddingBottom: 12, borderTopWidth: StyleSheet.hairlineWidth }, progressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, progressText: { fontSize: 11, letterSpacing: 0.3 }, arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  toolbar: { flexDirection: 'row', alignItems: 'center', borderRadius: 28, paddingHorizontal: 9, minHeight: 52 }, tool: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' }, toolText: { fontSize: 14, fontWeight: '500' }, divider: { width: StyleSheet.hairlineWidth, height: 17 },
  modal: { flex: 1, justifyContent: 'flex-end' }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#00000055' }, sheet: { height: '75%', paddingTop: 9, paddingBottom: 36, borderTopLeftRadius: 28, borderTopRightRadius: 28 }, handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginBottom: 12 }, sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 15 }, sheetContent: { paddingHorizontal: 24, paddingBottom: 24 }, sheetRow: { paddingVertical: 17, borderBottomWidth: StyleSheet.hairlineWidth },
});
