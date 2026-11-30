import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BookCover } from '../components/BookCover';
import type { BookSummary } from '../types/book';

type Props = { books: BookSummary[]; busy: boolean; onImport: () => void; onOpen: (book: BookSummary) => void };
export function LibraryScreen({ books, busy, onImport, onOpen }: Props) {
  const width = (useWindowDimensions().width - 66) / 2;
  const recent = books.filter(book => book.lastReadAt).sort((a, b) => b.lastReadAt! - a.lastReadAt!)[0];
  return <FlatList data={books} numColumns={2} keyExtractor={book => book.id} contentContainerStyle={styles.list} columnWrapperStyle={styles.columns}
    ListHeaderComponent={<View>
      <View style={styles.topline}><Text style={styles.eyebrow}>你的私人图书馆</Text><Text style={styles.local}>本地藏书</Text></View>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.heading}>书库</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="导入 EPUB" disabled={busy} onPress={onImport} style={[styles.add, busy && { opacity: 0.4 }]}><Text style={styles.plus}>＋</Text></Pressable>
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
    ListEmptyComponent={<View style={styles.empty}>
      <Text style={styles.emptyTitle}>导入你的第一本书</Text>
      <Text style={styles.emptyText}>从“文件”添加 EPUB，随时回到阅读。</Text>
      <Pressable accessibilityRole="button" disabled={busy} onPress={onImport} style={styles.importButton}><Text style={styles.importText}>导入 EPUB</Text></Pressable>
    </View>}
    renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={`${item.title}，${item.author}，${item.chapterCount}个章节`} disabled={busy} onPress={() => onOpen(item)} style={[styles.book, { width }]}>
      <BookCover book={item} />
      <Text numberOfLines={2} style={styles.title}>{item.title}</Text>
      <Text numberOfLines={1} style={styles.author}>{item.author}</Text>
      <Text style={styles.bookMeta}>{item.progress != null ? `已读 ${Math.round(item.progress)}%` : `${item.chapterCount} 个章节`}</Text>
    </Pressable>} />;
}
const styles = StyleSheet.create({
  list: { paddingHorizontal: 22, paddingBottom: 32, backgroundColor: '#fff' }, columns: { gap: 22 }, topline: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 22, alignItems: 'center' },
  eyebrow: { fontSize: 12, color: '#817c77', letterSpacing: 1 }, local: { color: '#8c8580', fontSize: 11 }, header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, paddingBottom: 29 },
  heading: { fontSize: 36, fontWeight: '700', color: '#1c1c1e', letterSpacing: -1 }, add: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f7eee6' }, plus: { fontSize: 27, color: '#a54c1b', marginTop: -2 },
  continueSection: { marginBottom: 31, gap: 16 }, continueCard: { flexDirection: 'row', alignItems: 'center', gap: 21, padding: 18, borderRadius: 18, backgroundColor: '#f7f5f2' },
  continueText: { flex: 1, gap: 7 }, continueTitle: { fontSize: 19, fontWeight: '600', color: '#24201d', lineHeight: 26 }, progressTrack: { height: 3, backgroundColor: '#e2ddd7', borderRadius: 2, marginTop: 7, overflow: 'hidden' }, progressFill: { height: 3, backgroundColor: '#b76a38' }, progressLabel: { color: '#8a6650', fontSize: 11, marginTop: 2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 20, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#e5e1dc', paddingTop: 21 }, sectionTitle: { fontSize: 21, fontWeight: '600', color: '#24201d' }, count: { fontSize: 13, color: '#8d8781' },
  book: { marginBottom: 27 }, title: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: '#252321', marginTop: 13 }, author: { fontSize: 13, color: '#88817b', lineHeight: 20, marginTop: 2 }, bookMeta: { fontSize: 11, color: '#9b8d80', marginTop: 7 },
  empty: { alignItems: 'center', paddingTop: 64, gap: 13 }, emptyTitle: { fontSize: 22, fontWeight: '600', color: '#38322c' }, emptyText: { color: '#82796f', fontSize: 14 }, importButton: { marginTop: 10, backgroundColor: '#a65327', paddingHorizontal: 27, paddingVertical: 14, borderRadius: 24 }, importText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
