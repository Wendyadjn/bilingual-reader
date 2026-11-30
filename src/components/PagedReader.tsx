import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, FlatList, PanResponder, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { blockTextStyle, paginate, type MeasuredBlock, type PageUnit, type ReaderBlock, type ReaderPage } from '../reader/content';
import { themes, type Bookmark, type ReaderSettings } from '../reader/settings';
import { sampleTranslation } from '../translation/sample';
import type { BookSummary } from '../types/book';

type Line = { text: string; height: number };
export type PageInfo = { index: number; count: number; turn: (direction: number) => void };
type Props = {
  blocks: ReaderBlock[]; book: BookSummary; settings: ReaderSettings; bookmarks: Bookmark[]; width: number; height: number;
  targetKey: string; selectedKey: string | null; onSelect: (key: string) => void;
  onVisible: (firstKey: string, lastKey: string) => void; onPageInfo: (info: PageInfo) => void;
  onError: (error: unknown) => void;
};

export function PagedReader({ blocks, book, settings, bookmarks, width, height, targetKey, selectedKey, onSelect, onVisible, onPageInfo, onError }: Props) {
  const colors = themes[settings.theme];
  const fontScale = useWindowDimensions().fontScale;
  const contentWidth = Math.max(1, width - 64);
  const contentHeight = Math.max(1, height - 40);
  const signature = `${contentWidth}:${contentHeight}:${fontScale}:${settings.font}:${settings.fontSize}:${settings.lineHeight}:${settings.bilingual}`;
  const cache = useRef({ signature, measured: new Map<string, MeasuredBlock>() });
  const pendingLines = useRef(new Map<string, { original?: Line[]; translation?: Line[] }>());
  const [revision, setRevision] = useState(0);
  const [index, setIndex] = useState(0);
  const currentPageKey = useRef<string | null>(null);
  const currentAnchor = useRef(targetKey);
  const pendingTarget = useRef<string | null>(targetKey);
  const frame = useRef<number | undefined>(undefined);
  const alive = useRef(true);
  const list = useRef<FlatList<ReaderPage>>(null);
  const indexRef = useRef(0);
  const callbacks = useRef({ onVisible, onPageInfo });
  callbacks.current = { onVisible, onPageInfo };
  if (cache.current.signature !== signature) {
    cache.current = { signature, measured: new Map() };
    pendingLines.current.clear(); currentPageKey.current = null; pendingTarget.current = targetKey;
  }
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; if (frame.current !== undefined) cancelAnimationFrame(frame.current); };
  }, []);
  const byKey = useMemo(() => new Map(blocks.map(block => [block.key, block])), [blocks]);
  const batch = blocks.filter(block => !cache.current.measured.has(block.key)).slice(0, 8);

  function measured(block: ReaderBlock, role: 'original' | 'translation', lines: Line[]) {
    if (!alive.current || cache.current.signature !== signature || cache.current.measured.has(block.key)) return;
    const partial = pendingLines.current.get(block.key) ?? {};
    partial[role] = lines;
    pendingLines.current.set(block.key, partial);
    if (!partial.original || (settings.bilingual && !partial.translation)) return;
    const units: PageUnit[] = [];
    const add = (role: PageUnit['role'], text: string, height: number) => units.push({ id: `${block.key}:${units.length}`, blockKey: block.key, role, text, height });
    if (block.chapterStart) {
      add('label', `第 ${block.chapterIndex + 1} 章`, 18 * fontScale);
      add('space', '', 14);
    }
    for (const role of ['original', 'translation'] as const) {
      if (role === 'translation' && !settings.bilingual) continue;
      if (role === 'translation') add('space', '', 10);
      const style = blockTextStyle(block, settings, role);
      for (const line of partial[role]!) add(role, line.text.replace(/\n$/, ''), Math.ceil(Math.max(line.height, style.lineHeight * fontScale)));
    }
    add('space', '', block.chapterStart ? 30 : 25);
    cache.current.measured.set(block.key, { block, units });
    pendingLines.current.delete(block.key);
    if (frame.current === undefined) frame.current = requestAnimationFrame(() => {
      frame.current = undefined; setRevision(value => value + 1);
    });
  }
  const pages = useMemo(() => {
    const complete = new Map<string, boolean>();
    for (const block of blocks) complete.set(block.chapterId, (complete.get(block.chapterId) ?? true) && cache.current.measured.has(block.key));
    const entries = blocks.filter(block => complete.get(block.chapterId)).map(block => cache.current.measured.get(block.key)!);
    try { return paginate(entries, contentHeight); }
    catch (error) { return error instanceof Error ? error : new Error('分页失败。'); }
  }, [blocks, signature, revision]);
  useEffect(() => { if (pages instanceof Error) onError(pages); }, [pages]);
  const readyPages = pages instanceof Error ? [] : pages;
  const pagesRef = useRef(readyPages);
  pagesRef.current = readyPages;
  function commit(next: number, anchorKey?: string) {
    const page = pagesRef.current[next];
    if (!page) return;
    indexRef.current = next; currentPageKey.current = page.key; setIndex(next);
    const first = anchorKey && page.units.some(unit => unit.blockKey === anchorKey) ? anchorKey : page.units[0].blockKey;
    currentAnchor.current = first;
    const last = page.units[page.units.length - 1].blockKey;
    callbacks.current.onVisible(first, last);
    const chapterId = byKey.get(first)!.chapterId;
    const chapterPages = pagesRef.current.filter(item => byKey.get(item.units[0].blockKey)?.chapterId === chapterId);
    callbacks.current.onPageInfo({ index: chapterPages.findIndex(item => item.key === page.key), count: chapterPages.length, turn });
  }
  function turn(direction: number) {
    const next = indexRef.current + direction;
    if (!pagesRef.current[next]) return;
    if (settings.pageTurn === 'slide') list.current?.scrollToOffset({ offset: width * next, animated: true });
    commit(next);
  }
  useEffect(() => {
    if (!readyPages.length) return;
    let next: number;
    let shouldScroll = false;
    if (pendingTarget.current) {
      next = readyPages.findIndex(page => page.units.some(unit => unit.blockKey === pendingTarget.current));
      if (next < 0) return;
      currentAnchor.current = pendingTarget.current;
      pendingTarget.current = null;
      shouldScroll = true;
      setRevision(value => value + 1);
    } else next = Math.max(0, readyPages.findIndex(page => page.key === currentPageKey.current));
    if (shouldScroll || next !== indexRef.current) list.current?.scrollToOffset({ offset: next * width, animated: false });
    commit(next, currentAnchor.current);
  }, [pages, width, settings.pageTurn]);

  function renderPage(page: ReaderPage) {
    const groups: { key: string; units: PageUnit[] }[] = [];
    for (const unit of page.units) {
      if (groups.at(-1)?.key !== unit.blockKey) groups.push({ key: unit.blockKey, units: [] });
      groups[groups.length - 1].units.push(unit);
    }
    return <View style={{ width, height, paddingHorizontal: 32, paddingVertical: 20, backgroundColor: colors.background }}>
      {groups.map(group => {
        const block = byKey.get(group.key)!;
        const selected = selectedKey === group.key;
        const bookmarked = bookmarks.some(mark => mark.chapterId === block.chapterId && mark.paragraphId === block.paragraph.id);
        return <Pressable key={group.key} accessibilityRole="button" accessibilityState={{ selected }}
          accessibilityLabel={`${bookmarked ? '已标记。' : ''}${group.units.filter(unit => unit.role !== 'space' && !(selected && unit.role === 'translation')).map(unit => unit.text).join('\n')}`}
          accessibilityHint="轻点只看这段原文，再点恢复对照" onPress={() => onSelect(group.key)} style={{ backgroundColor: selected ? colors.highlight : 'transparent' }}>
          {bookmarked ? <View style={{ position: 'absolute', left: -13, top: 4, width: 4, height: 16, borderRadius: 2, backgroundColor: colors.accent }} /> : null}
          {group.units.map(unit => unit.role === 'space' ? <View key={unit.id} style={{ height: unit.height }} />
            : selected && unit.role === 'translation' ? <View key={unit.id} style={{ height: unit.height }} />
              : <Text key={unit.id} numberOfLines={1} style={{ ...blockTextStyle(block, settings, unit.role), includeFontPadding: false, color: unit.role === 'original' ? colors.text : colors.secondary, height: unit.height, lineHeight: unit.height / fontScale }}>{unit.text}</Text>)}
        </Pressable>;
      })}
    </View>;
  }
  const ready = readyPages.length > 0 && pendingTarget.current === null;
  return <View style={{ flex: 1 }}>
    {ready ? settings.pageTurn === 'curl' ? <CurlPager index={index} pages={readyPages} width={width} height={height} renderPage={renderPage} onTurn={turn} onError={onError} color={colors.background} />
      : <FlatList ref={list} data={readyPages} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={page => page.key}
        getItemLayout={(_, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
        initialScrollIndex={indexRef.current}
        onMomentumScrollEnd={event => commit(Math.max(0, Math.min(readyPages.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))))}
        renderItem={({ item }) => renderPage(item)} />
      : <View style={styles.loading}><ActivityIndicator color={colors.accent} /><Text style={{ color: colors.secondary, marginTop: 12 }}>{pages instanceof Error ? pages.message : '正在按当前字号排版…'}</Text></View>}
    {/* Unbounded scroll content lets native text measurement include every line of long paragraphs. */}
    {batch.length ? <ScrollView pointerEvents="none" scrollEnabled={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, left: 32, width: contentWidth, height: 1, opacity: 0 }} contentContainerStyle={{ width: contentWidth }}>
      {batch.map(block => <View key={`${signature}:${block.key}`}>
        <Text style={[blockTextStyle(block, settings, 'original'), { includeFontPadding: false }]} onTextLayout={event => measured(block, 'original', event.nativeEvent.lines)}>{block.paragraph.text}</Text>
        {settings.bilingual ? <Text style={[blockTextStyle(block, settings, 'translation'), { includeFontPadding: false }]} onTextLayout={event => measured(block, 'translation', event.nativeEvent.lines)}>{sampleTranslation(book, block.paragraph.text) ?? '待翻译'}</Text> : null}
      </View>)}
    </ScrollView> : null}
    {ready && batch.length ? <View pointerEvents="none" style={styles.preparing}><Text style={{ color: colors.secondary, fontSize: 11 }}>正在排版相邻章节…</Text></View> : null}
  </View>;
}

function CurlPager({ index, pages, width, height, renderPage, onTurn, onError, color }: {
  index: number; pages: ReaderPage[]; width: number; height: number; color: string;
  renderPage: (page: ReaderPage) => React.ReactNode; onTurn: (direction: number) => void; onError: (error: unknown) => void;
}) {
  const progress = useRef(new Animated.Value(0)).current;
  const [direction, setDirection] = useState(1);
  const [reduceMotion, setReduceMotion] = useState(false);
  const moving = useRef(false);
  const state = useRef({ index, pages, width, direction, reduceMotion, onTurn });
  state.current = { index, pages, width, direction, reduceMotion, onTurn };
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(onError);
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { listener.remove(); progress.stopAnimation(); };
  }, []);
  useEffect(() => { progress.stopAnimation(); progress.setValue(0); moving.current = false; }, [index, width]);
  const responder = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.3,
    onPanResponderGrant: () => { moving.current = false; progress.stopAnimation(); },
    onPanResponderMove: (_, gesture) => {
      if (moving.current) return;
      const nextDirection = gesture.dx < 0 ? 1 : -1;
      state.current.direction = nextDirection; setDirection(nextDirection);
      if (!state.current.pages[state.current.index + nextDirection]) return;
      progress.setValue(Math.min(1, Math.abs(gesture.dx) / state.current.width));
    },
    onPanResponderRelease: (_, gesture) => {
      const current = state.current;
      const advance = Boolean(current.pages[current.index + current.direction]) && (Math.abs(gesture.dx) > current.width * 0.2 || Math.abs(gesture.vx) > 0.7);
      moving.current = true;
      // shortcut: a rotating paper plane simulates curling; use a native iOS page-curl view for curved paper.
      Animated.timing(progress, { toValue: advance ? 1 : 0, duration: current.reduceMotion ? 0 : 220, useNativeDriver: true }).start(({ finished }) => {
        if (finished && advance) current.onTurn(current.direction);
        progress.setValue(0); moving.current = false;
      });
    },
    onPanResponderTerminate: () => { progress.setValue(0); moving.current = false; },
  })).current;
  const adjacent = pages[index + direction];
  const top = direction === 1 ? pages[index] : adjacent;
  const bottom = direction === 1 ? adjacent : pages[index];
  if (reduceMotion) return <View {...responder.panHandlers} style={{ width, height }}>{renderPage(pages[index])}</View>;
  return <View {...responder.panHandlers} style={{ width, height, overflow: 'hidden', backgroundColor: color }}>
    {bottom ? <View style={StyleSheet.absoluteFill}>{renderPage(bottom)}</View> : null}
    {top ? <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color, backfaceVisibility: 'hidden', transform: state.current.reduceMotion ? [] : [
      { perspective: width * 3 }, { translateX: -width / 2 },
      { rotateY: progress.interpolate({ inputRange: [0, 1], outputRange: direction === 1 ? ['0deg', '-170deg'] : ['-170deg', '0deg'] }) },
      { translateX: width / 2 },
    ] }]}>
      {renderPage(top)}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.16, 0] }) }]} />
    </Animated.View> : null}
  </View>;
}
const styles = StyleSheet.create({ loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }, preparing: { position: 'absolute', bottom: 5, alignSelf: 'center' } });
