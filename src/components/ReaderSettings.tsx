import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { themes, validateSettings, type ReaderSettings as Settings } from '../reader/settings';

export function ReaderSettings({ settings, onChange }: { settings: Settings; onChange: (value: Settings) => void }) {
  const colors = themes[settings.theme];
  function change(update: Partial<Settings>) { onChange(validateSettings({ ...settings, ...update })); }
  return <View style={styles.container}>
    <View style={styles.row}>
      <Text style={[styles.label, { color: colors.text }]}>文字大小</Text>
      <View style={styles.controls}>
        <Pressable accessibilityRole="button" accessibilityLabel="减小字号" disabled={settings.fontSize <= 16} onPress={() => change({ fontSize: settings.fontSize - 2 })} style={[styles.control, { backgroundColor: colors.surface }]}><Text style={{ fontSize: 17, color: colors.text }}>A−</Text></Pressable>
        <Text style={{ color: colors.secondary, minWidth: 24, textAlign: 'center' }}>{settings.fontSize}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="增大字号" disabled={settings.fontSize >= 32} onPress={() => change({ fontSize: settings.fontSize + 2 })} style={[styles.control, { backgroundColor: colors.surface }]}><Text style={{ fontSize: 23, color: colors.text }}>A＋</Text></Pressable>
      </View>
    </View>
    <View style={styles.row}>
      <Text style={[styles.label, { color: colors.text }]}>行间距</Text>
      <View style={styles.controls}>
        <Pressable accessibilityRole="button" accessibilityLabel="缩小行间距" disabled={settings.lineHeight <= 1.4} onPress={() => change({ lineHeight: Number((settings.lineHeight - 0.1).toFixed(1)) })} style={[styles.control, { backgroundColor: colors.surface }]}><Text style={{ fontSize: 23, color: colors.text }}>−</Text></Pressable>
        <Text style={{ color: colors.secondary, minWidth: 24 }}>{settings.lineHeight.toFixed(1)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="增大行间距" disabled={settings.lineHeight >= 2.2} onPress={() => change({ lineHeight: Number((settings.lineHeight + 0.1).toFixed(1)) })} style={[styles.control, { backgroundColor: colors.surface }]}><Text style={{ fontSize: 23, color: colors.text }}>＋</Text></Pressable>
      </View>
    </View>
    <View style={styles.themes}>
      {(Object.keys(themes) as Settings['theme'][]).map(theme => <Pressable key={theme} accessibilityRole="radio" accessibilityState={{ checked: settings.theme === theme }} accessibilityLabel={`${themes[theme].name}主题`}
        onPress={() => change({ theme })} style={[styles.theme, { backgroundColor: themes[theme].background, borderColor: settings.theme === theme ? colors.accent : colors.border, borderWidth: settings.theme === theme ? 2 : 1 }]}>
        <Text style={{ color: themes[theme].text, fontSize: 22, fontFamily: 'Georgia', marginBottom: 9 }}>Aa</Text>
        <Text style={{ color: themes[theme].text, fontSize: 13 }}>{themes[theme].name}</Text>
      </Pressable>)}
    </View>
    <View style={styles.row}>
      <Text style={[styles.label, { color: colors.text }]}>双语对照</Text>
      <Switch accessibilityLabel="双语对照" value={settings.bilingual} onValueChange={value => change({ bilingual: value })} trackColor={{ true: '#be632b', false: colors.border }} />
    </View>
    <Text style={[styles.note, { color: colors.secondary }]}>样例图书使用预置译文，其他图书的译文将在翻译功能接入后显示。</Text>
  </View>;
}
const styles = StyleSheet.create({
  container: { gap: 22 }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  label: { fontSize: 16 }, controls: { flexDirection: 'row', alignItems: 'center', gap: 10 }, control: { minWidth: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  themes: { flexDirection: 'row', gap: 12 }, theme: { flex: 1, alignItems: 'center', paddingVertical: 20, borderRadius: 16 }, note: { fontSize: 13, lineHeight: 21 },
});
