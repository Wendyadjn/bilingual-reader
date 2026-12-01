import { Pressable, StyleSheet, Text } from 'react-native';
import type { Paragraph } from '../types/book';
import { themes, type ReaderSettings } from '../reader/settings';

type Props = { paragraph: Paragraph; translation?: string; settings: ReaderSettings; selected: boolean; bookmarked: boolean; onPress: () => void; onLongPress: () => void };
export function BilingualParagraph({ paragraph, translation, settings, selected, bookmarked, onPress, onLongPress }: Props) {
  const colors = themes[settings.theme];
  const heading = paragraph.kind === 'heading';
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }}
    accessibilityLabel={`${bookmarked ? '已加书签。' : ''}${paragraph.text}${settings.bilingual && !selected && translation ? `。${translation}` : ''}`}
    accessibilityHint="轻点显示或隐藏阅读工具，长按高亮并切换原文对照" onPress={onPress} onLongPress={onLongPress}
    style={[styles.block, { backgroundColor: selected ? colors.highlight : 'transparent' }]}>
    {bookmarked ? <Text style={[styles.mark, { color: colors.accent }]}>已标记</Text> : null}
    <Text style={{ color: colors.text, fontFamily: settings.font === 'serif' ? 'Georgia' : undefined, fontSize: settings.fontSize + (heading ? 3 : 0), lineHeight: settings.fontSize * settings.lineHeight, fontWeight: heading ? '600' : '400' }}>{paragraph.text}</Text>
    {settings.bilingual && !selected && translation ? <Text style={[styles.translation, {
      color: colors.secondary, fontSize: settings.fontSize + (heading ? 3 : 0), lineHeight: settings.fontSize * settings.lineHeight,
    }]}>{translation}</Text> : null}
  </Pressable>;
}
const styles = StyleSheet.create({
  block: { paddingHorizontal: 10, paddingVertical: 9, borderRadius: 8, marginBottom: 15 },
  translation: { marginTop: 10 }, mark: { fontSize: 11, marginBottom: 5, fontWeight: '600' },
});
