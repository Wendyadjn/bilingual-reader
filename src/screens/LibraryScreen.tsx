import { themes, type ReaderSettings } from '../reader/settings';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BookCover } from '../components/BookCover';
import type { BookSummary } from '../types/book';

type Props = { settings: ReaderSettings; colors: typeof themes.white; onSettings: (settings: ReaderSettings) => void; books: BookSummary[]; busy: boolean; onImport: () => void; onOpen: (book: BookSummary) => void };
export function LibraryScreen({ books, busy, onImport, onOpen, settings, colors, onSettings }: Props) {
  const styles = makeStyles(colors);
  const width = (useWindowDimensions().width - 66) / 2;
  const recent = books.filter(book => book.lastReadAt).sort((a, b) => b.lastReadAt! - a.lastReadAt!)[0];
  return <FlatList data={books} numColumns={2} keyExtractor={book => book.id} contentContainerStyle={styles.list} columnWrapperStyle={styles.columns}
    ListHeaderComponent={<View>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.heading}>书库</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="导入 EPUB" disabled={busy} onPress={onImport} style={[styles.add, busy && { opacity: 0.4 }]}><Text style={styles.plus}>＋</Text></Pressable>
      </View>
      <View style={{ marginBottom: 26, gap: 12 }}>
        <Text style={styles.sectionTitle}>外观</Text>
        <View style={{ flexDirection: 'row', backgroundColor: colors.surface, padding: 4, borderRadius: 14 }}>
          {([{ value: 'system', label: '跟随系统' }, { value: 'light', label: '浅色' }, { value: 'dark', label: '深色' }] as const).map(item => <Pressable key={item.value} accessibilityRole="radio" accessibilityState={{ checked: settings.appearance === item.value }} onPress={() => onSettings({ ...settings, appearance: item.value })} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: settings.appearance === item.value ? colors.highlight : 'transparent' }}><Text style={{ color: settings.appearance === item.value ? colors.accent : colors.text, fontSize: 15 }}>{item.label}</Text></Pressable>)}
        </View>
      </View>
      {recent ? <View style={styles.continueSection}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>继续阅读</Text>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => onOpen(recent)} style={styles.continueCard}>
          <BookCover book={recent} small />
          <View style={styles.continueText}>
            <Text numberOfLines={2} style={styles.continueTitle}>{recent.title}</Text>
            <Text numberOfLines={1} style={styles.author}>{recent.author}</Text>
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.round(recent.progress ?? 0)}%` }]} /></View>
            <Text style={styles.progressLabel}>已读 {Math.round(recent.progress ?? 0)}%　继续阅读 ›</Text>
          </View>
        </Pressable>
      </View> : null}
      <View style={styles.sectionHeader}><Text accessibilityRole="header" style={styles.sectionTitle}>所有图书</Text><Text style={styles.count}>{books.length} 本</Text></View>
    </View>}
    ListEmptyComponent={busy ? undefined : <View style={styles.empty}>
      <Text style={styles.emptyTitle}>暂无图书</Text>
      <Pressable accessibilityRole="button" disabled={busy} onPress={onImport} style={styles.importButton}><Text style={styles.importText}>导入 EPUB</Text></Pressable>
    </View>}
    renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={`${item.title}，${item.author}，${item.chapterCount}个章节`} disabled={busy} onPress={() => onOpen(item)} style={[styles.book, { width }]}>
      <BookCover book={item} />
      <Text numberOfLines={2} style={styles.title}>{item.title}</Text>
      <Text numberOfLines={1} style={styles.author}>{item.author}</Text>
      <Text style={styles.bookMeta}>{item.progress != null ? `已读 ${Math.round(item.progress)}%` : `${item.chapterCount} 个章节`}</Text>
    </Pressable>} />;
}
const makeStyles = (colors: typeof themes.white) => StyleSheet.create({
  list: { paddingHorizontal: 22, paddingBottom: 32, backgroundColor: colors.background }, columns: { gap: 22 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 22, paddingBottom: 29 },
  heading: { fontSize: 36, fontWeight: '700', color: colors.text, letterSpacing: -1 }, add: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }, plus: { fontSize: 27, color: colors.accent, marginTop: -2 },
  continueSection: { marginBottom: 31, gap: 16 }, continueCard: { flexDirection: 'row', alignItems: 'center', gap: 21, padding: 18, borderRadius: 18, backgroundColor: colors.surface },
  continueText: { flex: 1, gap: 7 }, continueTitle: { fontSize: 19, fontWeight: '600', color: colors.text, lineHeight: 26 }, progressTrack: { height: 3, backgroundColor: colors.border, borderRadius: 2, marginTop: 7, overflow: 'hidden' }, progressFill: { height: 3, backgroundColor: colors.accent }, progressLabel: { color: colors.secondary, fontSize: 11, marginTop: 2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 20, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingTop: 21 }, sectionTitle: { fontSize: 21, fontWeight: '600', color: colors.text }, count: { fontSize: 13, color: colors.secondary },
  book: { marginBottom: 27 }, title: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: colors.text, marginTop: 13 }, author: { fontSize: 13, color: colors.secondary, lineHeight: 20, marginTop: 2 }, bookMeta: { fontSize: 11, color: colors.secondary, marginTop: 7 },
  empty: { alignItems: 'center', paddingTop: 64, gap: 13 }, emptyTitle: { fontSize: 22, fontWeight: '600', color: colors.text }, importButton: { marginTop: 10, backgroundColor: colors.accent, paddingHorizontal: 27, paddingVertical: 14, borderRadius: 24 }, importText: { color: colors.background, fontSize: 16, fontWeight: '600' },
});
