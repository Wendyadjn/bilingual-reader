import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { BookSummary, Chapter, ChapterSummary } from '../types/book';

type Props = {
  book: BookSummary; chapters: ChapterSummary[]; chapter: Chapter | null; busy: boolean;
  onBack: () => void; onSelect: (id: string) => void;
};
export function ReaderScreen({ book, chapters, chapter, busy, onBack, onSelect }: Props) {
  return <View style={styles.container}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" disabled={busy} onPress={onBack} style={styles.back}>
        <Text style={styles.link}>{chapter ? '‹ 章节目录' : '‹ 返回书架'}</Text>
      </Pressable>
      <Text accessibilityRole="header" style={styles.heading}>{chapter?.title ?? book.title}</Text>
      <Text style={styles.meta}>{chapter ? '原文预览' : `${book.author} · ${chapters.length} 个章节`}</Text>
    </View>
    {chapter ? <FlatList key={chapter.id} data={chapter.paragraphs} keyExtractor={p => p.id} contentContainerStyle={styles.list}
      renderItem={({ item }) => <Text selectable accessibilityRole={item.kind === 'heading' ? 'header' : undefined}
        style={item.kind === 'heading' ? styles.sectionHeading : styles.paragraph}>{item.text}</Text>} />
      : <FlatList key="contents" data={chapters} keyExtractor={item => item.id} contentContainerStyle={styles.list}
        renderItem={({ item, index }) => <Pressable accessibilityRole="button" disabled={busy} onPress={() => onSelect(item.id)} style={styles.row}>
          <Text style={styles.chapterTitle}>{index + 1}. {item.title}</Text>
        </Pressable>} />}
  </View>;
}
const styles = StyleSheet.create({
  container: { flex: 1 }, header: { paddingHorizontal: 24, paddingBottom: 16, gap: 8, borderBottomWidth: 1, borderColor: '#dce2da' },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }, link: { color: '#285c49', fontSize: 17 },
  heading: { fontSize: 25, lineHeight: 34, fontWeight: '700', color: '#263c35' }, meta: { fontSize: 14, color: '#52645c' },
  list: { padding: 24, paddingBottom: 48, gap: 18 }, row: { paddingVertical: 14, borderBottomWidth: 1, borderColor: '#dce2da' },
  chapterTitle: { fontSize: 18, lineHeight: 28, color: '#263c35' }, paragraph: { fontSize: 19, lineHeight: 32, color: '#27372f' },
  sectionHeading: { fontSize: 24, lineHeight: 34, fontWeight: '600', color: '#263c35' },
});
