import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import type { ReactNode } from 'react';
import { FadeIn, LoadingOverlay } from './Motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { blockTextStyle, paginate, type MeasuredBlock, type PageUnit, type ReaderBlock, type ReaderPage } from '../reader/content';
import { themes, type Bookmark, type ReaderSettings } from '../reader/settings';

type Line = { text: string; height: number };
export type PageInfo = { index: number; count: number; turn: (direction: number) => void };
type Props = {
  blocks: ReaderBlock[]; settings: ReaderSettings; bookmarks: Bookmark[]; width: number; height: number;
  targetKey: string; selectedKey: string | null; onSelect: (key: string) => void; onToggleChrome: () => void;
  onVisible: (firstKey: string, lastKey: string) => void; onPageInfo: (info: PageInfo) => void;
  onError: (error: unknown) => void;
};

export function PagedReader({ blocks, settings, bookmarks, width, height, targetKey, selectedKey, onSelect, onToggleChrome, onVisible, onPageInfo, onError }: Props) {
  const colors = themes[settings.theme];
  const scrollX = useSharedValue(0);
  const scroll = useAnimatedScrollHandler(event => { scrollX.value = event.contentOffset.x; });
  const fontScale = useWindowDimensions().fontScale;
  const contentWidth = Math.max(1, width - 64);
  const contentHeight = Math.max(1, height - 40);
  const signature = `${contentWidth}:${contentHeight}:${fontScale}:${settings.font}:${settings.fontSize}:${settings.lineHeight}:${settings.bilingual}`;
  const cache = useRef({ signature, version: 0, measured: new Map<string, MeasuredBlock>() });
  const pendingLines = useRef(new Map<string, { original?: Line[]; translation?: Line[] }>());
  const [revision, setRevision] = useState(0);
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
    cache.current = { signature, version: 0, measured: new Map() };
    pendingLines.current.clear(); currentPageKey.current = null; pendingTarget.current = targetKey;
  }
  let textChanged = false;
  for (const block of blocks) {
    const cached = cache.current.measured.get(block.key);
    if (cached && cached.block.paragraph.translation !== block.paragraph.translation) {
      cache.current.measured.delete(block.key); textChanged = true;
    }
  }
  if (textChanged) {
    cache.current.version++; pendingLines.current.clear(); currentPageKey.current = null; pendingTarget.current = targetKey;
  }
  const contentVersion = cache.current.version;
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; if (frame.current !== undefined) cancelAnimationFrame(frame.current); };
  }, []);
  const byKey = useMemo(() => new Map(blocks.map(block => [block.key, block])), [blocks]);
  const batch = blocks.filter(block => !cache.current.measured.has(block.key)).slice(0, 8);

  function measured(block: ReaderBlock, role: 'original' | 'translation', lines: Line[]) {
    if (!alive.current || cache.current.signature !== signature || cache.current.version !== contentVersion || cache.current.measured.has(block.key)) return;
    const partial = pendingLines.current.get(block.key) ?? {};
    partial[role] = lines;
    pendingLines.current.set(block.key, partial);
    const translation = block.paragraph.translation;
    if (!partial.original || (settings.bilingual && translation && !partial.translation)) return;
    const units: PageUnit[] = [];
    const add = (role: PageUnit['role'], text: string, height: number) => units.push({ id: `${block.key}:${units.length}`, blockKey: block.key, role, text, height });
    if (block.chapterStart) {
      add('label', `第 ${block.chapterIndex + 1} 章`, 18 * fontScale);
      add('space', '', 14);
    }
    for (const role of ['original', 'translation'] as const) {
      if (role === 'translation' && (!settings.bilingual || !translation)) continue;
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
    indexRef.current = next; currentPageKey.current = page.key;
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
    list.current?.scrollToOffset({ offset: width * next, animated: true });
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
  }, [pages, width]);

  function renderPage(page: ReaderPage, index: number) {
    const groups: { key: string; units: PageUnit[] }[] = [];
    for (const unit of page.units) {
      if (groups.at(-1)?.key !== unit.blockKey) groups.push({ key: unit.blockKey, units: [] });
      groups[groups.length - 1].units.push(unit);
    }
    return <PageDepth index={index} width={width} scrollX={scrollX}><View style={{ width, height, paddingHorizontal: 32, paddingVertical: 20, backgroundColor: colors.background }}>
      {groups.map(group => {
        const block = byKey.get(group.key)!;
        const selected = selectedKey === group.key;
        const bookmarked = bookmarks.some(mark => mark.chapterId === block.chapterId && mark.paragraphId === block.paragraph.id);
        return <Pressable key={group.key} accessibilityRole="button" accessibilityState={{ selected }}
          accessibilityLabel={`${bookmarked ? '已标记。' : ''}${group.units.filter(unit => unit.role !== 'space' && !(selected && unit.role === 'translation')).map(unit => unit.text).join('\n')}`}
          accessibilityHint="轻点显示或隐藏阅读工具，长按切换此段原文对照" onPress={onToggleChrome} onLongPress={() => onSelect(group.key)} style={{ backgroundColor: selected ? colors.highlight : 'transparent' }}>
          {bookmarked ? <View style={{ position: 'absolute', left: -13, top: 4, width: 4, height: 16, borderRadius: 2, backgroundColor: colors.accent }} /> : null}
          {group.units.map(unit => unit.role === 'space' ? <View key={unit.id} style={{ height: unit.height }} />
            : selected && unit.role === 'translation' ? <View key={unit.id} style={{ height: unit.height }} />
              : <Text key={unit.id} numberOfLines={1} style={{ ...blockTextStyle(block, settings, unit.role), includeFontPadding: false, color: unit.role === 'original' ? colors.text : colors.secondary, height: unit.height, lineHeight: unit.height / fontScale }}>{unit.text}</Text>)}
        </Pressable>;
      })}
    </View></PageDepth>;
  }
  const ready = readyPages.length > 0 && pendingTarget.current === null;
  return <View style={{ flex: 1 }}>
    {ready ? <FadeIn><Animated.FlatList ref={list} data={readyPages} horizontal pagingEnabled decelerationRate="fast" onScroll={scroll} scrollEventThrottle={16} showsHorizontalScrollIndicator={false} keyExtractor={page => page.key}
        getItemLayout={(_, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
        initialScrollIndex={indexRef.current}
        onMomentumScrollEnd={event => commit(Math.max(0, Math.min(readyPages.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))))}
        renderItem={({ item, index }) => renderPage(item, index)} /></FadeIn>
      : <View style={styles.loading}><LoadingOverlay active color={colors.accent} surface={colors.surface} label="正在排版" />{pages instanceof Error ? <Text style={{ color: colors.secondary, fontSize: 16, marginTop: 12 }}>{pages.message}</Text> : null}</View>}
    {/* Unbounded scroll content lets native text measurement include every line of long paragraphs. */}
    {batch.length ? <ScrollView pointerEvents="none" scrollEnabled={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, left: 32, width: contentWidth, height: 1, opacity: 0 }} contentContainerStyle={{ width: contentWidth }}>
      {batch.map(block => <View key={`${signature}:${contentVersion}:${block.key}`}>
        <Text style={[blockTextStyle(block, settings, 'original'), { includeFontPadding: false }]} onTextLayout={event => measured(block, 'original', event.nativeEvent.lines)}>{block.paragraph.text}</Text>
        {settings.bilingual && block.paragraph.translation ? <Text style={[blockTextStyle(block, settings, 'translation'), { includeFontPadding: false }]} onTextLayout={event => measured(block, 'translation', event.nativeEvent.lines)}>{block.paragraph.translation}</Text> : null}
      </View>)}
    </ScrollView> : null}
    {ready && batch.length ? <View pointerEvents="none" style={styles.preparing}><ActivityIndicator accessibilityLabel="正在排版" color={colors.accent} /></View> : null}
  </View>;
}

function PageDepth({ index, width, scrollX, children }: { index: number; width: number; scrollX: SharedValue<number>; children: ReactNode }) {
  const reduced = useReducedMotion();
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: reduced ? 0 : Math.max(-8, Math.min(8, (scrollX.value / width - index) * 8)) }] }));
  return <View style={{ width, overflow: 'hidden' }}><Animated.View style={motion}>{children}</Animated.View></View>;
}

const styles = StyleSheet.create({ loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }, preparing: { position: 'absolute', bottom: 5, alignSelf: 'center' } });
