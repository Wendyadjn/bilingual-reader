import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { themes, type ReaderSettings } from '../reader/settings';
import { libraryBooks, type LibrarySettings } from '../library/settings';
import { BookCover } from '../components/BookCover';
import { SwipeBack } from '../components/Motion';
import type { BookSummary } from '../types/book';

type Props = {
  settings: ReaderSettings; colors: typeof themes.white; onSettings: (settings: ReaderSettings) => void;
  librarySettings: LibrarySettings; onLibrarySettings: (settings: LibrarySettings) => void;
  books: BookSummary[]; busy: boolean; onImport: () => void; onOpen: (book: BookSummary) => void;
  onRename: (book: BookSummary, title: string) => Promise<void>; onFlag: (book: BookSummary, flag: 'finished' | 'readingList', enabled: boolean) => Promise<void>;
  onExport: (book: BookSummary) => Promise<void>; onRemove: (book: BookSummary) => Promise<void>; onShare: (book: BookSummary) => Promise<void>;
};
export function LibraryScreen({ books, busy, onImport, onOpen, settings, colors, onSettings, librarySettings, onLibrarySettings, onRename, onFlag, onRemove, onShare, onExport }: Props) {
  const styles = makeStyles(colors);
  const width = (useWindowDimensions().width - 66) / 2;
  const [menu, setMenu] = useState<'book' | 'display' | 'rename' | 'remove' | null>(null);
  const [selected, setSelected] = useState<BookSummary | null>(null);
  const [name, setName] = useState('');
  const grid = librarySettings.view === 'grid';
  const visible = libraryBooks(books, librarySettings);
  const recent = books.filter(book => book.lastReadAt && !book.finished).sort((a, b) => b.lastReadAt! - a.lastReadAt!)[0];
  const openMenu = (book: BookSummary) => { setSelected(book); setMenu('book'); };
  const close = () => { if (!busy) setMenu(null); };
  async function action(operation: () => Promise<void>) { await operation(); setMenu(null); }
  const metadata = (book: BookSummary) => book.finished ? '已读完' : book.progress != null ? `已读 ${Math.floor(book.progress)}%` : book.readingList ? '欲读' : `${book.chapterCount} 个章节`;
  function row(label: string, onPress: () => void, selected = false, destructive = false) {
    return <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected }} disabled={busy} onPress={onPress} style={[styles.menuRow, { borderColor: colors.border, backgroundColor: selected ? colors.highlight : 'transparent' }]}><Text style={{ color: destructive ? (colors.background === themes.dark.background ? '#ff8b82' : '#d43b36') : colors.text, fontSize: 18 }}>{label}</Text></Pressable>;
  }
  return <View style={{ flex: 1 }}>
    <FlatList key={librarySettings.view} data={visible} numColumns={grid ? 2 : 1} keyExtractor={book => book.id} contentContainerStyle={styles.list} columnWrapperStyle={grid ? styles.columns : undefined}
      ListHeaderComponent={<View>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.heading}>书库</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="导入 EPUB" disabled={busy} onPress={onImport} style={[styles.add, busy && { opacity: 0.4 }]}><Text style={styles.plus}>＋</Text></Pressable>
        </View>
        <View style={{ marginBottom: 26, gap: 12 }}>
          <Text style={styles.sectionTitle}>外观</Text>
          <View style={styles.segment}>
            {([{ value: 'system', label: '跟随系统' }, { value: 'light', label: '浅色' }, { value: 'dark', label: '深色' }] as const).map(item => <Pressable key={item.value} accessibilityRole="radio" accessibilityState={{ checked: settings.appearance === item.value }} onPress={() => onSettings({ ...settings, appearance: item.value })} style={[styles.segmentItem, { backgroundColor: settings.appearance === item.value ? colors.highlight : 'transparent' }]}><Text style={{ color: settings.appearance === item.value ? colors.accent : colors.text, fontSize: 15 }}>{item.label}</Text></Pressable>)}
          </View>
        </View>
        {recent ? <View style={styles.continueSection}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>继续阅读</Text>
          <Pressable accessibilityRole="button" disabled={busy} onLongPress={() => openMenu(recent)} onPress={() => onOpen(recent)} style={styles.continueCard}>
            <BookCover book={recent} small />
            <View style={styles.continueText}>
              <Text numberOfLines={2} style={styles.continueTitle}>{recent.title}</Text><Text numberOfLines={1} style={styles.author}>{recent.author}</Text>
              <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.floor(recent.progress ?? 0)}%` }]} /></View>
              <Text style={styles.bookMeta}>{metadata(recent)}</Text>
            </View>
          </Pressable>
        </View> : null}
        <View style={styles.segment}>
          {([{ value: 'all', label: '全部' }, { value: 'readingList', label: '欲读' }, { value: 'finished', label: '已读完' }] as const).map(item => <Pressable key={item.value} accessibilityRole="radio" accessibilityState={{ checked: librarySettings.filter === item.value }} onPress={() => onLibrarySettings({ ...librarySettings, filter: item.value })} style={[styles.segmentItem, { backgroundColor: librarySettings.filter === item.value ? colors.highlight : 'transparent' }]}><Text style={{ color: colors.text, fontSize: 15 }}>{item.label}</Text></Pressable>)}
        </View>
        <View style={styles.sectionHeader}><View><Text style={styles.sectionTitle}>{librarySettings.filter === 'readingList' ? '欲读清单' : librarySettings.filter === 'finished' ? '已读完' : '所有图书'}</Text><Text style={styles.count}>{visible.length} 本</Text></View><Pressable accessibilityRole="button" onPress={() => setMenu('display')} style={styles.more}><Text style={{ color: colors.accent, fontSize: 16 }}>排序与显示</Text></Pressable></View>
      </View>}
      ListEmptyComponent={busy ? undefined : <View style={styles.empty}><Text style={styles.emptyTitle}>{books.length ? '暂无匹配图书' : '暂无图书'}</Text>{!books.length ? <Pressable accessibilityRole="button" disabled={busy} onPress={onImport} style={styles.importButton}><Text style={styles.importText}>导入 EPUB</Text></Pressable> : null}</View>}
      renderItem={({ item }) => <View style={[styles.book, !grid && styles.listBook, grid && { width }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${item.title}，${item.author}`} disabled={busy} onLongPress={() => openMenu(item)} onPress={() => onOpen(item)} style={!grid && { flexDirection: 'row', gap: 18, flex: 1 }}>
          <BookCover book={item} small={!grid} />
          <View style={!grid && { flex: 1, justifyContent: 'center' }}><Text numberOfLines={2} style={styles.title}>{item.title}</Text><Text numberOfLines={1} style={styles.author}>{item.author}</Text>{!grid ? <Text style={styles.bookMeta}>{metadata(item)}</Text> : null}</View>
        </Pressable>
        <View style={[styles.bookActions, !grid && { alignSelf: 'center' }]}>{grid ? <Text style={[styles.bookMeta, { flex: 1 }]}>{metadata(item)}</Text> : null}<Pressable accessibilityRole="button" accessibilityLabel={`${item.title}，更多操作`} disabled={busy} onPress={() => openMenu(item)} style={styles.more}><Text style={{ fontSize: 24, color: colors.secondary }}>…</Text></Pressable></View>
      </View>} />
    <Modal visible={menu !== null} transparent animationType="fade" onRequestClose={close}>
      <SwipeBack disabled={busy} onBack={() => { if (menu === 'rename' || menu === 'remove') setMenu('book'); else close(); }}><KeyboardAvoidingView behavior="padding" style={styles.modal}>
        <Pressable accessibilityRole="button" accessibilityLabel="关闭书库菜单" onPress={close} style={styles.backdrop} />
        <View accessibilityViewIsModal style={styles.sheet}>
          <View style={styles.sheetHeader}><Text numberOfLines={2} style={[styles.sectionTitle, { flex: 1 }]}>{menu === 'display' ? '排序与显示' : menu === 'rename' ? '重新命名' : menu === 'remove' ? '移除此书？' : selected?.title}</Text><Pressable accessibilityRole="button" accessibilityLabel="关闭书库菜单" disabled={busy} onPress={close} style={styles.more}><Text style={{ fontSize: 24, color: colors.secondary }}>×</Text></Pressable></View>
          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: 24 }}>
            {menu === 'display' ? <>
              <Text style={styles.groupTitle}>显示方式</Text>
              {row('网格', () => onLibrarySettings({ ...librarySettings, view: 'grid' }), grid)}
              {row('列表', () => onLibrarySettings({ ...librarySettings, view: 'list' }), !grid)}
              <Text style={styles.groupTitle}>排序方式</Text>
              {([{ value: 'recent', label: '最近阅读' }, { value: 'title', label: '书名' }, { value: 'author', label: '作者' }, { value: 'added', label: '添加时间' }] as const).map(item => row(item.label, () => onLibrarySettings({ ...librarySettings, sort: item.value }), librarySettings.sort === item.value))}
            </> : selected && menu === 'rename' ? <>
              <TextInput accessibilityLabel="新书名" autoFocus value={name} maxLength={200} onChangeText={setName} style={styles.nameInput} />
              {row('保存', () => { if (name.trim()) void action(() => onRename(selected, name)); })}
            </> : selected && menu === 'remove' ? <>
              <Text style={{ color: colors.text, fontSize: 17, lineHeight: 26, marginBottom: 18 }}>将移除《{selected.title}》的本地副本、译文、书签和阅读进度。导入前的原文件保留。</Text>
              {row('移除', () => void action(() => onRemove(selected)), false, true)}
              {row('取消', () => setMenu('book'))}
            </> : selected ? <>
              <View style={styles.quickActions}>
                <Pressable accessibilityRole="button" disabled={busy} onPress={() => void action(() => onShare(selected))} style={styles.quickAction}><Text style={{ color: colors.text, fontSize: 17 }}>分享原书</Text></Pressable>
                <Pressable accessibilityRole="button" disabled={busy} onPress={() => void action(() => onFlag(selected, 'readingList', !selected.readingList))} style={styles.quickAction}><Text style={{ color: colors.text, fontSize: 17 }}>{selected.readingList ? '移出欲读清单' : '加入欲读清单'}</Text></Pressable>
              </View>
              {row('导出双语 EPUB', () => void action(() => onExport(selected)))}
              {row(selected.finished ? '标记为未读完' : '标记为已读完', () => void action(() => onFlag(selected, 'finished', !selected.finished)))}
              {row('重新命名', () => { setName(selected.title); setMenu('rename'); })}
              {row('移除', () => setMenu('remove'), false, true)}
            </> : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView></SwipeBack>
    </Modal>
  </View>;
}
const makeStyles = (colors: typeof themes.white) => StyleSheet.create({
  list: { paddingHorizontal: 22, paddingBottom: 32, backgroundColor: colors.background }, columns: { gap: 22 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 22, paddingBottom: 29 },
  heading: { fontSize: 36, fontWeight: '700', color: colors.text, letterSpacing: -1 }, add: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }, plus: { fontSize: 27, color: colors.accent, marginTop: -2 },
  continueSection: { marginBottom: 31, gap: 16 }, continueCard: { flexDirection: 'row', alignItems: 'center', gap: 21, padding: 18, borderRadius: 18, backgroundColor: colors.surface },
  continueText: { flex: 1, gap: 7 }, continueTitle: { fontSize: 19, fontWeight: '600', color: colors.text, lineHeight: 26 }, progressTrack: { height: 3, backgroundColor: colors.border, borderRadius: 2, marginTop: 7, overflow: 'hidden' }, progressFill: { height: 3, backgroundColor: colors.accent },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 20, paddingTop: 21 }, sectionTitle: { fontSize: 21, fontWeight: '600', color: colors.text }, count: { fontSize: 14, color: colors.secondary, marginTop: 5 },
  book: { marginBottom: 22 }, listBook: { flexDirection: 'row', gap: 12, paddingBottom: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border }, title: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: colors.text, marginTop: 13 }, author: { fontSize: 14, color: colors.secondary, lineHeight: 20, marginTop: 2 }, bookMeta: { fontSize: 13, color: colors.secondary, marginTop: 7 },
  bookActions: { flexDirection: 'row', alignItems: 'center' }, more: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingTop: 48, gap: 13 }, emptyTitle: { fontSize: 22, fontWeight: '600', color: colors.text }, importButton: { marginTop: 10, backgroundColor: colors.accent, paddingHorizontal: 27, paddingVertical: 14, borderRadius: 24 }, importText: { color: colors.background, fontSize: 16, fontWeight: '600' },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, padding: 4, borderRadius: 14 }, segmentItem: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  modal: { flex: 1, justifyContent: 'flex-end' }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#00000055' }, sheet: { maxHeight: '82%', backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 28 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 }, menuRow: { minHeight: 58, justifyContent: 'center', paddingHorizontal: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderRadius: 8 }, groupTitle: { color: colors.secondary, fontSize: 16, marginTop: 18, marginBottom: 8 }, quickActions: { flexDirection: 'row', gap: 12, marginBottom: 18 }, quickAction: { flex: 1, minHeight: 66, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: colors.surface },
  nameInput: { borderRadius: 12, padding: 16, color: colors.text, backgroundColor: colors.surface, fontSize: 18, marginBottom: 16 },
});
