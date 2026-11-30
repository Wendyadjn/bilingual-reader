import { StyleSheet, Text, View } from 'react-native';
import type { BookSummary } from '../types/book';

const covers = [
  { paper: '#c9d9d7', ink: '#254945' }, { paper: '#e4c9b2', ink: '#61402c' },
  { paper: '#d0cbdc', ink: '#403553' }, { paper: '#c8d0b8', ink: '#3e4934' },
  { paper: '#e5d6ad', ink: '#5e4b25' }, { paper: '#c5d3e0', ink: '#354c63' },
];
export function BookCover({ book, small = false }: { book: BookSummary; small?: boolean }) {
  const color = covers[book.id.charCodeAt(0) % covers.length];
  return <View accessible={false} style={[styles.cover, { backgroundColor: color.paper }, small && styles.small]}>
    <View style={styles.spine} />
    <View style={[styles.frame, small && styles.smallFrame]}>
      <Text numberOfLines={small ? 4 : 5} style={[styles.title, { color: color.ink }, small && styles.smallTitle]}>{book.title}</Text>
      <View style={[styles.rule, { backgroundColor: color.ink }]} />
      <Text numberOfLines={2} style={[styles.author, { color: color.ink }, small && styles.smallAuthor]}>{book.author}</Text>
    </View>
  </View>;
}
const styles = StyleSheet.create({
  cover: { aspectRatio: 0.68, borderRadius: 3, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 8, shadowOffset: { width: 1, height: 5 }, elevation: 3 },
  small: { width: 78 }, spine: { position: 'absolute', left: 3, top: 0, bottom: 0, width: 4, backgroundColor: '#0000000a', borderRightWidth: 1, borderColor: '#ffffff33' },
  frame: { margin: 13, marginLeft: 17, flex: 1, borderWidth: 1, borderColor: '#ffffff66', padding: 12, justifyContent: 'center' },
  smallFrame: { margin: 6, marginLeft: 10, padding: 4 },
  title: { fontFamily: 'Georgia', fontWeight: '600', fontSize: 21, textAlign: 'center', lineHeight: 28 }, rule: { width: 24, height: 1, marginVertical: 16, alignSelf: 'center', opacity: 0.5 },
  author: { fontSize: 11, textAlign: 'center', lineHeight: 17 }, smallTitle: { fontSize: 11, lineHeight: 15 }, smallAuthor: { display: 'none' },
});
