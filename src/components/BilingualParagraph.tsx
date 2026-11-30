import { Pressable, StyleSheet, Text } from 'react-native';
import type { Paragraph } from '../types/book';
import { themes, type ReaderSettings } from '../reader/settings';

type Props = { paragraph: Paragraph; translation?: string; settings: ReaderSettings; selected: boolean; bookmarked: boolean; onPress: () => void };
export function BilingualParagraph({ paragraph, translation, settings, selected, bookmarked, onPress }: Props) {
  const colors = themes[settings.theme];
  const heading = paragraph.kind === 'heading';
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }}
    accessibilityLabel={`${bookmarked ? '已加书签。' : ''}${paragraph.text}${settings.bilingual && !selected ? `。${translation ?? '待翻译'}` : ''}`}
    accessibilityHint="轻点高亮并只看原文，再点恢复对照" onPress={onPress}
    style={[styles.block, { backgroundColor: selected ? colors.highlight : 'transparent' }]}>
    {bookmarked ? <Text style={[styles.mark, { color: colors.accent }]}>已标记</Text> : null}
    <Text style={{ color: colors.text, fontFamily: settings.font === 'serif' ? 'Georgia' : undefined, fontSize: settings.fontSize + (heading ? 3 : 0), lineHeight: settings.fontSize * settings.lineHeight, fontWeight: heading ? '600' : '400' }}>{paragraph.text}</Text>
    {settings.bilingual && !selected ? <Text style={[styles.translation, {
      color: colors.secondary, fontSize: settings.fontSize * 0.85, lineHeight: settings.fontSize * settings.lineHeight * 0.9,
      fontStyle: translation ? 'normal' : 'italic',
    }]}>{translation ?? '待翻译'}</Text> : null}
  </Pressable>;
}
const styles = StyleSheet.create({
  block: { paddingHorizontal: 10, paddingVertical: 9, borderRadius: 8, marginBottom: 15 },
  translation: { marginTop: 10 }, mark: { fontSize: 11, marginBottom: 5, fontWeight: '600' },
});
