import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { BookSummary } from '../types/book';

type Props = { books: BookSummary[]; busy: boolean; onImport: () => void; onOpen: (book: BookSummary) => void };
export function LibraryScreen({ books, busy, onImport, onOpen }: Props) {
  return <View style={styles.container}>
    <View style={styles.header}>
      <Text accessibilityRole="header" style={styles.heading}>我的书架</Text>
      <Text style={styles.subtitle}>本地保存 · 原文阅读</Text>
      <Pressable accessibilityRole="button" disabled={busy} onPress={onImport} style={[styles.button, busy && styles.disabled]}>
        <Text style={styles.buttonText}>＋ 导入 EPUB</Text>
      </Pressable>
    </View>
    <FlatList data={books} keyExtractor={book => book.id} contentContainerStyle={styles.list}
      ListEmptyComponent={<Text style={styles.empty}>书架还是空的。点击上方按钮，从“文件”导入一本 EPUB。</Text>}
      renderItem={({ item }) => <Pressable accessibilityRole="button" disabled={busy} onPress={() => onOpen(item)} style={styles.card}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.subtitle}>{item.author}</Text>
        <Text style={styles.subtitle}>{item.chapterCount} 个章节 · {item.language}</Text>
      </Pressable>} />
  </View>;
}
const styles = StyleSheet.create({
  container: { flex: 1 }, header: { padding: 24, gap: 10 }, heading: { fontSize: 30, fontWeight: '700', color: '#263c35' },
  subtitle: { color: '#52645c', fontSize: 15, lineHeight: 23 }, button: { backgroundColor: '#285c49', padding: 16, borderRadius: 12, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '600' }, disabled: { opacity: 0.5 }, list: { paddingHorizontal: 24, paddingBottom: 24, gap: 12 },
  card: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#dce2da', padding: 18, gap: 6 }, title: { fontSize: 20, fontWeight: '600', color: '#263c35' },
  empty: { color: '#52645c', lineHeight: 26, fontSize: 17, paddingTop: 32 },
});
