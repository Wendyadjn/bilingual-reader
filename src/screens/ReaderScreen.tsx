import * as Haptics from 'expo-haptics';
import { MotionSheet } from '../components/MotionSheet';
import { BookmarkFill, ReadingChrome, SheetBackground, TactilePressable as Pressable } from '../components/Tactile';
import { TranslationComparison } from '../components/TranslationComparison';
import { SwipeBack } from '../components/Motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, FlatList, ScrollView, StyleSheet, Text, View, type FlatListProps } from 'react-native';
import { BilingualParagraph } from '../components/BilingualParagraph';
import { PagedReader, type PageInfo } from '../components/PagedReader';
import { ReaderSettings } from '../components/ReaderSettings';
import { readingBlocks, type ReaderBlock } from '../reader/content';
import { readingProgress, themes, type Bookmark, type ReaderSettings as Settings, type ReadingPosition } from '../reader/settings';
import { GoogleAttribution } from '../components/GoogleAttribution';
import { TranslationPanel } from '../components/TranslationPanel';
import type { TranslationController } from '../translation/useOfflineTranslation';
import { TRANSLATION_ENGINE } from '../translation/text';
import type { BookSummary, Chapter, ChapterSummary, Paragraph } from '../types/book';

type Props = {
  book: BookSummary; chapters: ChapterSummary[]; chapter: Chapter; initialParagraphId?: string;
  settings: Settings; bookmarks: Bookmark[]; translation: TranslationController; busy: boolean; onBack: () => void; onExport: () => void;
  onSelect: (chapterId: string, paragraphId?: string) => void; onSettings: (settings: Settings) => void;
  onPosition: (position: ReadingPosition) => Promise<void>;
  onBookmark: (chapterId: string, paragraph: Paragraph) => Promise<void>;
  onLoadChapter: (id: string) => Promise<Chapter>; onError: (error: unknown) => void;
};

export function ReaderScreen({ book, chapters, chapter, initialParagraphId, settings, bookmarks, translation, busy, onBack, onExport, onSelect, onSettings, onPosition, onBookmark, onLoadChapter, onError }: Props) {
  const colors = themes[settings.theme];
  // shortcut: visited chapters stay cached within the existing book-size limit; window this cache before increasing that limit.
  const [loaded, setLoaded] = useState([chapter]);
  const blocks = useMemo(() => readingBlocks(loaded, chapters), [loaded, chapters]);
  const initialKey = blocks.find(block => block.chapterId === chapter.id && block.paragraph.id === initialParagraphId)?.key ?? blocks.find(block => block.chapterId === chapter.id)!.key;
  const [activeKey, setActiveKey] = useState(initialKey);
  const [tailKey, setTailKey] = useState(initialKey);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'settings' | 'contents' | 'bookmarks' | 'translation' | 'comparison' | null>(null);
  useEffect(() => {
    if (sheet === 'translation') void translation.refreshModel().catch(onError);
  }, [sheet]);
  const [chromeShown, setChromeShown] = useState(true);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [loadingCount, setLoadingCount] = useState(0);
  const [footerHeight, setFooterHeight] = useState(109);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [pageInfo, setPageInfo] = useState({ index: 0, count: 0 });
  const pageTurn = useRef<(direction: number) => void>(() => {});
  const list = useRef<FlatList<ReaderBlock>>(null);
  const currentKey = useRef(initialKey);
  const pendingKey = useRef<string | null>(settings.pageTurn === 'scroll' ? initialKey : null);
  const attempts = useRef(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const restoreTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const loading = useRef(new Set<string>());
  const alive = useRef(true);
  const latest = useRef({ blocks, loaded, selectedKey, onPosition, onError, onLoadChapter });
  latest.current = { blocks, loaded, selectedKey, onPosition, onError, onLoadChapter };
  useEffect(() => {
    const update = translation.update;
    if (update?.bookId !== book.id) return;
    setLoaded(previous => {
      const next = previous.map(content => update.chapters.get(content.id) ?? content);
      return next.some((content, index) => content !== previous[index]) ? next : previous;
    });
  }, [translation.update, book.id]);
  function makePosition(first: ReaderBlock, last = first): ReadingPosition {
    return { chapterId: first.chapterId, paragraphId: first.paragraph.id,
      progress: readingProgress(last.chapterIndex, chapters.length, last.paragraphIndex, last.paragraphCount) };
  }
  const position = useRef(makePosition(blocks.find(block => block.key === initialKey)!));
  const [progress, setProgress] = useState(position.current.progress);
  const viewability = useRef({ viewAreaCoveragePercentThreshold: 10, minimumViewTime: 100 }).current;

  async function flush() {
    clearTimeout(saveTimer.current);
    await latest.current.onPosition(position.current);
  }
  async function load(id?: string) {
    if (!id || loading.current.has(id) || latest.current.loaded.some(item => item.id === id)) return;
    loading.current.add(id); setLoadingCount(loading.current.size);
    try {
      const content = await latest.current.onLoadChapter(id);
      if (alive.current) setLoaded(previous => previous.some(item => item.id === id) ? previous : [...previous, content]);
    } catch (error) { if (alive.current) latest.current.onError(error); }
    finally { loading.current.delete(id); if (alive.current) setLoadingCount(loading.current.size); }
  }
  function loadEdge(direction: number) {
    if (pendingKey.current) return;
    const content = latest.current.blocks;
    const edge = direction < 0 ? content[0] : content[content.length - 1];
    void load(chapters[edge.chapterIndex + direction]?.id);
  }
  useEffect(() => {
    const first = blocks.find(block => block.key === activeKey);
    const last = blocks.find(block => block.key === tailKey);
    if (first) void load(chapters[first.chapterIndex - 1]?.id);
    if (last) void load(chapters[last.chapterIndex + 1]?.id);
  }, [activeKey, tailKey]);

  function restore() {
    if (!pendingKey.current) return;
    const index = latest.current.blocks.findIndex(block => block.key === pendingKey.current);
    if (index >= 0) list.current?.scrollToIndex({ index, animated: false, viewPosition: 0.03 });
  }
  useEffect(() => {
    pendingKey.current = settings.pageTurn === 'scroll' ? currentKey.current : null;
    attempts.current = 0;
    if (pendingKey.current) restoreTimer.current = setTimeout(restore, 100);
    return () => clearTimeout(restoreTimer.current);
  }, [settings.font, settings.fontSize, settings.lineHeight, settings.bilingual, settings.pageTurn]);
  useEffect(() => {
    alive.current = true;
    const listener = AppState.addEventListener('change', state => { if (state !== 'active') void flush().catch(error => latest.current.onError(error)); });
    return () => {
      alive.current = false; listener.remove(); clearTimeout(restoreTimer.current);
      void flush().catch(error => latest.current.onError(error));
    };
  }, []);

  function visible(firstKey: string, lastKey: string) {
    const first = latest.current.blocks.find(block => block.key === firstKey);
    const last = latest.current.blocks.find(block => block.key === lastKey);
    if (!first || !last) return;
    const selectedIndex = latest.current.blocks.findIndex(block => block.key === latest.current.selectedKey);
    if (selectedIndex >= 0 && (selectedIndex < latest.current.blocks.indexOf(first) || selectedIndex > latest.current.blocks.indexOf(last))) setSelectedKey(null);
    currentKey.current = firstKey;
    position.current = makePosition(first, last);
    setActiveKey(firstKey); setTailKey(lastKey); setProgress(position.current.progress);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { void flush().catch(error => latest.current.onError(error)); }, 350);
  }
  const onViewableItemsChanged = useRef<NonNullable<FlatListProps<ReaderBlock>['onViewableItemsChanged']>>(({ viewableItems }) => {
    const shown = viewableItems.filter(item => item.isViewable);
    let first = shown[0]?.item.key;
    const last = shown[shown.length - 1]?.item.key;
    if (pendingKey.current) {
      if (!shown.some(item => item.item.key === pendingKey.current)) return;
      first = pendingKey.current; pendingKey.current = null; clearTimeout(restoreTimer.current);
    }
    if (first && last) visible(first, last);
  }).current;
  async function navigate(chapterId?: string, paragraphId?: string) {
    try { await flush(); setSheet(null); if (chapterId) onSelect(chapterId, paragraphId); else onBack(); }
    catch (error) { onError(error); }
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { if (!busy) void navigate(); return true; });
    return () => listener.remove();
  }, [busy]);
  const active = blocks.find(block => block.key === activeKey) ?? blocks[0];
  const selected = blocks.find(block => block.key === selectedKey) ?? active;
  const marked = bookmarks.some(mark => mark.chapterId === selected.chapterId && mark.paragraphId === selected.paragraph.id);
  async function bookmark() {
    if (bookmarkBusy) return;
    setBookmarkBusy(true);
    try { await onBookmark(selected.chapterId, selected.paragraph); void Haptics.selectionAsync().catch(() => {}); }
    catch (error) { onError(error); }
    finally { setBookmarkBusy(false); }
  }
  function select(key: string) { setSelectedKey(previous => previous === key ? null : key); }

  return <SwipeBack disabled={busy || sheet !== null} onBack={() => void navigate()}><View style={[styles.container, { backgroundColor: colors.background }]}>
    <SheetBackground active={sheet !== null}><ReadingChrome shown={chromeShown} edge="top"><View style={[styles.topbar, { backgroundColor: colors.background }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="返回书库" disabled={busy} onPress={() => void navigate()} style={[styles.roundButton, { backgroundColor: colors.surface }]}><Text style={{ color: colors.text, fontSize: 28, marginTop: -3 }}>‹</Text></Pressable>
      <Text numberOfLines={1} style={[styles.bookTitle, { color: colors.secondary }]}>{book.title}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={marked ? '移除此段书签' : '为当前段落添加书签'} accessibilityState={{ selected: marked }} disabled={busy || bookmarkBusy} onPress={() => void bookmark()} style={[styles.bookmarkButton, { backgroundColor: colors.surface }]}><BookmarkFill active={marked} color={colors.highlight} /><Text style={{ fontSize: 12, color: marked ? colors.accent : colors.text }}>{marked ? '已标记' : '＋书签'}</Text></Pressable>
    </View></ReadingChrome>
    <View style={[styles.readArea, { marginBottom: footerHeight }]} onLayout={event => {
      const { width, height } = event.nativeEvent.layout;
      setViewport(previous => previous.width === width && previous.height === height ? previous : { width, height });
      if (settings.pageTurn === 'scroll') restore();
    }}>
      {settings.pageTurn === 'scroll' ? <FlatList ref={list} data={blocks} keyExtractor={block => block.key} contentContainerStyle={styles.readingPage} showsVerticalScrollIndicator={false}
        extraData={{ settings, selectedKey, bookmarks }} maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        viewabilityConfig={viewability} onViewableItemsChanged={onViewableItemsChanged}
        onStartReached={() => loadEdge(-1)} onStartReachedThreshold={0.25} onEndReached={() => loadEdge(1)} onEndReachedThreshold={0.5}
        onScrollBeginDrag={() => { pendingKey.current = null; clearTimeout(restoreTimer.current); setSelectedKey(null); }}
        onScrollToIndexFailed={({ averageItemLength, index }) => {
          if (!pendingKey.current) return;
          if (++attempts.current > 8) { pendingKey.current = null; onError(new Error('已打开章节，但无法精确定位到段落，请手动滚动到阅读位置。')); return; }
          list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
          clearTimeout(restoreTimer.current); restoreTimer.current = setTimeout(restore, 150);
        }}
        ListFooterComponent={loadingCount ? <View style={styles.loading}><ActivityIndicator accessibilityLabel="正在加载" color={colors.accent} /></View> : undefined}
        renderItem={({ item }) => item.chapterStart ? <Pressable accessibilityRole="button" onPress={() => setChromeShown(shown => !shown)} onLongPress={() => select(item.key)} style={[styles.chapterHeader, selectedKey === item.key && { backgroundColor: colors.highlight }]}>
          <Text style={[styles.chapterNumber, { color: colors.secondary }]}>第 {item.chapterIndex + 1} 章</Text>
          <Text accessibilityRole="header" style={[styles.chapterTitle, { color: colors.text, fontFamily: settings.font === 'serif' ? 'Georgia' : undefined, fontSize: settings.fontSize + 12, lineHeight: (settings.fontSize + 12) * 1.35 }]}>{item.chapterTitle}</Text>
          {settings.bilingual && selectedKey !== item.key && item.paragraph.translation ? <Text style={[styles.chapterTranslation, { color: colors.secondary, fontSize: settings.fontSize + 12, lineHeight: (settings.fontSize + 12) * 1.35 }]}>{item.paragraph.translation}</Text> : null}
        </Pressable> : <BilingualParagraph paragraph={item.paragraph} translation={item.paragraph.translation} settings={settings} selected={selectedKey === item.key}
          bookmarked={bookmarks.some(mark => mark.chapterId === item.chapterId && mark.paragraphId === item.paragraph.id)} onPress={() => setChromeShown(shown => !shown)} onLongPress={() => select(item.key)} />} />
        : viewport.width > 0 && viewport.height > 40 ? <PagedReader blocks={blocks} settings={settings} bookmarks={bookmarks} width={viewport.width} height={viewport.height}
          targetKey={currentKey.current} selectedKey={selectedKey} onSelect={select} onToggleChrome={() => setChromeShown(shown => !shown)} onVisible={visible} onError={onError}
          onPageInfo={(info: PageInfo) => { pageTurn.current = info.turn; setPageInfo(previous => previous.index === info.index && previous.count === info.count ? previous : { index: info.index, count: info.count }); }} /> : null}
    </View>
    <ReadingChrome shown={chromeShown} edge="bottom"><View onLayout={event => setFooterHeight(event.nativeEvent.layout.height)} style={[styles.footer, { borderColor: colors.border, backgroundColor: colors.background }]}>
      <View style={styles.progressRow}>
        <Text accessibilityRole={settings.pageTurn === 'scroll' ? 'text' : 'adjustable'}
          accessibilityActions={settings.pageTurn === 'scroll' ? [] : [{ name: 'increment', label: '下一页' }, { name: 'decrement', label: '上一页' }]}
          onAccessibilityAction={event => pageTurn.current(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
          style={[styles.progressText, { color: colors.secondary }]}>
          {settings.pageTurn === 'slide' ? `${pageInfo.index + 1}/${pageInfo.count || 1} 页 · ` : ''}
          {`第 ${active.chapterIndex + 1}/${chapters.length} 章 · ${Math.floor(progress)}%`}
        </Text>
      </View>
      {settings.bilingual && loaded.some(content => content.titleTranslationEngine === TRANSLATION_ENGINE || content.paragraphs.some(paragraph => paragraph.translationEngine === TRANSLATION_ENGINE)) ? <View style={{ alignItems: 'center' }}><GoogleAttribution dark={settings.theme === 'dark'} /></View> : null}
      <View style={[styles.toolbar, { backgroundColor: colors.surface }]}>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => setSheet('contents')} style={styles.tool}><Text style={[styles.toolText, { color: colors.text }]}>目录</Text></Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable accessibilityRole="button" accessibilityLabel="阅读外观设置" disabled={busy} onPress={() => setSheet('settings')} style={styles.tool}><Text style={{ color: colors.text, fontSize: 21, fontFamily: 'Georgia' }}>Aa</Text></Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable accessibilityRole="button" accessibilityLabel={settings.bilingual ? '切换为仅原文' : '切换为双语对照'} disabled={busy} onPress={() => onSettings({ ...settings, bilingual: !settings.bilingual })} style={styles.tool}><Text style={[styles.toolText, { color: colors.accent }]}>{settings.bilingual ? '双语' : '原文'}</Text></Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => setSheet('translation')} style={styles.tool}><Text style={[styles.toolText, { color: colors.text }]}>翻译</Text></Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => setSheet('bookmarks')} style={styles.tool}><Text style={[styles.toolText, { color: colors.text }]}>书签</Text></Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable accessibilityRole="button" accessibilityLabel="导出双语 EPUB" disabled={busy} onPress={onExport} style={styles.tool}><Text style={[styles.toolText, { color: colors.text }]}>导出</Text></Pressable>
      </View>
    </View></ReadingChrome>
    </SheetBackground>
    <MotionSheet visible={sheet !== null} onClose={() => setSheet(null)} handleColor={colors.border} style={[styles.sheet, { backgroundColor: colors.background }]} header={<View style={styles.sheetHeader}>
            <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 21, fontWeight: '600' }}>{sheet === 'settings' ? '主题与设置' : sheet === 'contents' ? '目录' : sheet === 'comparison' ? '样段对比' : sheet === 'translation' ? '离线翻译' : '我的书签'}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="关闭阅读菜单" onPress={() => setSheet(null)} style={[styles.roundButton, { backgroundColor: colors.surface }]}><Text style={{ color: colors.secondary, fontSize: 22 }}>×</Text></Pressable>
          </View>}>
          {sheet === 'settings' ? <ScrollView contentContainerStyle={styles.sheetContent}><ReaderSettings settings={settings} onChange={onSettings} /></ScrollView>
            : sheet === 'comparison' ? <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetContent}><TranslationComparison source={selected.paragraph.kind === 'heading' ? blocks.slice(blocks.indexOf(selected) + 1).find(item => item.paragraph.kind !== 'heading')?.paragraph.text ?? selected.paragraph.text : selected.paragraph.text} settings={settings} translationBusy={translation.preparing || translation.job?.status === 'running' || translation.job?.status === 'pausing'} /></ScrollView>
            : sheet === 'translation' ? <ScrollView contentContainerStyle={styles.sheetContent}><TranslationPanel onStart={() => { setSelectedKey(null); onSettings({ ...settings, bilingual: true }); }} onCompare={() => setSheet('comparison')} book={book} chapters={chapters} settings={settings} translation={translation} /></ScrollView>
            : sheet === 'contents' ? <FlatList data={chapters} keyExtractor={item => item.id} contentContainerStyle={styles.sheetContent}
              renderItem={({ item, index }) => <Pressable accessibilityRole="button" accessibilityState={{ selected: item.id === active.chapterId }} disabled={busy} onPress={() => void navigate(item.id)} style={[styles.sheetRow, { borderColor: colors.border }]}>
                <Text style={{ color: colors.secondary, fontSize: 12, marginBottom: 6 }}>第 {index + 1} 章</Text><Text style={{ color: item.id === active.chapterId ? colors.accent : colors.text, fontSize: 17, lineHeight: 25 }}>{item.title}</Text>
              </Pressable>} />
              : <FlatList data={bookmarks} keyExtractor={item => `${item.chapterId}:${item.paragraphId}`} contentContainerStyle={styles.sheetContent}
                ListEmptyComponent={<Text style={{ color: colors.secondary, fontSize: 17 }}>暂无书签</Text>}
                renderItem={({ item }) => <Pressable accessibilityRole="button" disabled={busy} onPress={() => void navigate(item.chapterId, item.paragraphId)} style={[styles.sheetRow, { borderColor: colors.border }]}>
                  <Text numberOfLines={1} style={{ color: colors.accent, fontSize: 13, marginBottom: 8 }}>{item.chapterTitle}</Text><Text numberOfLines={3} style={{ color: colors.text, fontSize: 16, lineHeight: 25 }}>{item.excerpt}</Text>
                </Pressable>} />}
    </MotionSheet>
  </View></SwipeBack>;
}
const styles = StyleSheet.create({
  container: { flex: 1 }, readArea: { flex: 1, marginTop: 59 }, loading: { padding: 20, alignItems: 'center', gap: 8 }, topbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, paddingTop: 10, paddingBottom: 5, gap: 14 },
  roundButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, bookTitle: { flex: 1, textAlign: 'center', fontSize: 12 }, bookmarkButton: { minWidth: 64, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9 },
  readingPage: { paddingHorizontal: 22, paddingBottom: 32 }, chapterHeader: { paddingHorizontal: 10, paddingTop: 36, paddingBottom: 27 }, chapterNumber: { fontSize: 12, letterSpacing: 2, marginBottom: 18 }, chapterTitle: { fontFamily: 'Georgia', fontWeight: '600', letterSpacing: -0.6 }, chapterTranslation: { fontSize: 20, marginTop: 12 },
  footer: { paddingHorizontal: 22, paddingBottom: 12, borderTopWidth: StyleSheet.hairlineWidth }, progressRow: { minHeight: 44, alignItems: 'center', justifyContent: 'center' }, progressText: { fontSize: 11, letterSpacing: 0.3 },
  toolbar: { flexDirection: 'row', alignItems: 'center', borderRadius: 28, paddingHorizontal: 9, minHeight: 52 }, tool: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' }, toolText: { fontSize: 14, fontWeight: '500' }, divider: { width: StyleSheet.hairlineWidth, height: 17 },
  sheet: { height: '75%', paddingBottom: 36, borderTopLeftRadius: 28, borderTopRightRadius: 28 }, sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 15 }, sheetContent: { paddingHorizontal: 24, paddingBottom: 24 }, sheetRow: { paddingVertical: 17, borderBottomWidth: StyleSheet.hairlineWidth },
});
