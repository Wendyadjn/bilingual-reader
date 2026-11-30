import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { defaultSettings, themes, validateSettings, type ReaderSettings as Settings } from '../reader/settings';

export function ReaderSettings({ settings, onChange }: { settings: Settings; onChange: (value: Settings) => void }) {
  const colors = themes[settings.theme];
  function change(update: Partial<Settings>) { onChange(validateSettings({ ...settings, ...update })); }
  return <View style={styles.container}>
    <View style={styles.section}>
      <Text style={[styles.label, { color: colors.text }]}>翻页方式</Text>
      <View style={styles.themes}>
        {([
          { value: 'scroll', title: '滚动', hint: '上下连续', symbol: '↕' },
          { value: 'slide', title: '滑动', hint: '左右分页', symbol: '⇆' },
          { value: 'curl', title: '卷页', hint: '翻转模拟', symbol: '↶' },
        ] as const).map(option => <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={`${option.title}，${option.hint}`} accessibilityState={{ checked: settings.pageTurn === option.value }}
          onPress={() => change({ pageTurn: option.value })} style={[styles.mode, { backgroundColor: colors.surface, borderColor: settings.pageTurn === option.value ? colors.accent : colors.border, borderWidth: settings.pageTurn === option.value ? 2 : 1 }]}>
          <Text style={{ fontSize: 28, color: colors.text, marginBottom: 8 }}>{option.symbol}</Text>
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: '500' }}>{option.title}</Text>
          <Text style={{ color: colors.secondary, fontSize: 10, marginTop: 5 }}>{option.hint}</Text>
        </Pressable>)}
      </View>
      {settings.pageTurn === 'curl' ? <Text style={[styles.note, { color: colors.secondary }]}>卷页为纸张翻转模拟动画。</Text> : null}
    </View>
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
      <Text style={[styles.label, { color: colors.text }]}>字体</Text>
      <View style={styles.controls}>
        {([{ value: 'serif', title: '衬线' }, { value: 'sans', title: '简洁' }] as const).map(font => <Pressable key={font.value} accessibilityRole="radio" accessibilityState={{ checked: settings.font === font.value }}
          onPress={() => change({ font: font.value })} style={[styles.font, { backgroundColor: settings.font === font.value ? colors.highlight : colors.surface }]}>
          <Text style={{ color: colors.text, fontSize: 15, fontFamily: font.value === 'serif' ? 'Georgia' : undefined }}>{font.title}</Text>
        </Pressable>)}
      </View>
    </View>
    <View style={styles.row}>
      <Text style={[styles.label, { color: colors.text }]}>双语对照</Text>
      <Switch accessibilityLabel="双语对照" value={settings.bilingual} onValueChange={value => change({ bilingual: value })} trackColor={{ true: '#be632b', false: colors.border }} />
    </View>
    <Text style={[styles.note, { color: colors.secondary }]}>样例图书使用预置译文，其他图书的译文将在翻译功能接入后显示。</Text>
    <Pressable accessibilityRole="button" onPress={() => onChange({ ...defaultSettings })} style={styles.reset}><Text style={{ color: colors.accent, fontSize: 15 }}>恢复默认阅读设置</Text></Pressable>
  </View>;
}
const styles = StyleSheet.create({
  container: { gap: 22 }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  section: { gap: 13 }, mode: { flex: 1, alignItems: 'center', paddingVertical: 15, borderRadius: 16 }, font: { minHeight: 44, minWidth: 66, alignItems: 'center', justifyContent: 'center', borderRadius: 12 }, reset: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  label: { fontSize: 16 }, controls: { flexDirection: 'row', alignItems: 'center', gap: 10 }, control: { minWidth: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  themes: { flexDirection: 'row', gap: 12 }, theme: { flex: 1, alignItems: 'center', paddingVertical: 20, borderRadius: 16 }, note: { fontSize: 13, lineHeight: 21 },
});
