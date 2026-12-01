import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { themes, type ReaderSettings } from '../reader/settings';
import { appleTranslation, offlineEngine, prepareTranslationModel, type AppleStatus } from '../translation/engine';
import { compareTranslations, comparisonText, type ComparisonEngine, type ComparisonResult } from '../translation/comparison';
import { GoogleAttribution } from './GoogleAttribution';

export function TranslationComparison({ source, settings, translationBusy, onGooglePrepared }: { source: string; settings: ReaderSettings; translationBusy: boolean; onGooglePrepared: () => Promise<void> }) {
  const colors = themes[settings.theme];
  const [text, setText] = useState(source);
  const [apple, setApple] = useState<AppleStatus | null>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [results, setResults] = useState<ComparisonResult[]>([]);
  const lock = useRef(false);
  const lifetime = useRef(new AbortController());
  async function refresh() {
    const [status, ready] = await Promise.all([appleTranslation.status(), offlineEngine.isReady()]);
    if (!lifetime.current.signal.aborted) { setApple(status); setGoogleReady(ready); }
  }
  useEffect(() => {
    lifetime.current = new AbortController();
    void refresh().catch(failure => setError(failure instanceof Error ? failure.message : '无法读取翻译状态。'));
    return () => lifetime.current.abort();
  }, []);
  async function run(label: string, operation: () => Promise<void>) {
    if (lock.current || translationBusy) return;
    lock.current = true; setBusy(label); setError('');
    try { await operation(); }
    catch (failure) { if (!lifetime.current.signal.aborted) setError(failure instanceof Error ? failure.message : '操作失败，请重试。'); }
    finally { lock.current = false; if (!lifetime.current.signal.aborted) setBusy(''); }
  }
  const engines: ComparisonEngine[] = [
    ...(googleReady ? [{ id: 'google', label: 'Google', translate: (value: string) => offlineEngine.translateText(value) }] : []),
    ...(apple?.basicReady ? [{ id: 'apple-basic', label: 'Apple 基础', translate: (value: string) => appleTranslation.translate(value, false) }] : []),
    ...(apple?.smartReady ? [{ id: 'apple-smart', label: 'Apple 智能优先', translate: (value: string) => appleTranslation.translate(value, true) }] : []),
  ];
  const disabled = !!busy || translationBusy;
  function button(label: string, onPress: () => void, unavailable = false) {
    return <Pressable accessibilityRole="button" disabled={disabled || unavailable} onPress={onPress} style={[styles.button, { backgroundColor: colors.surface, opacity: disabled || unavailable ? 0.45 : 1 }]}><Text style={{ color: colors.accent, fontSize: 17 }}>{label}</Text></Pressable>;
  }
  return <View style={styles.container}>
    <View style={styles.row}><Text style={{ color: colors.text, fontSize: 17 }}>原文</Text><Text style={{ color: colors.secondary, fontSize: 15 }}>{text.length}/1000</Text></View>
    <TextInput accessibilityLabel="对比测试英语原文" multiline editable={!disabled} value={text} onChangeText={value => { setText(value); setResults([]); }} style={{ color: colors.text, backgroundColor: colors.surface, fontSize: settings.fontSize, lineHeight: settings.fontSize * 1.5, minHeight: 140, padding: 16, borderRadius: 14, textAlignVertical: 'top' }} />
    <View style={styles.row}><Text style={{ color: colors.text, fontSize: 17 }}>Google 语言包</Text><Text style={{ color: colors.secondary, fontSize: 16 }}>{googleReady ? '已就绪' : '未就绪'}</Text></View>
    {!googleReady ? button('准备 Google 语言包', () => void run('准备 Google 语言包', async () => { await prepareTranslationModel(); await onGooglePrepared(); await refresh(); })) : null}
    <View style={styles.row}><Text style={{ color: colors.text, fontSize: 17 }}>Apple 基础</Text><Text style={{ color: colors.secondary, fontSize: 16 }}>{apple?.basicReady ? '已就绪' : apple?.basicSupported ? '需准备语言包' : apple ? '当前系统不支持' : '检查中'}</Text></View>
    {apple?.basicSupported && !apple.basicReady ? button('准备 Apple 语言包', () => void run('准备 Apple 语言包', async () => { await appleTranslation.prepare(); await refresh(); })) : null}
    <View style={{ gap: 8 }}><Text style={{ color: colors.text, fontSize: 17 }}>Apple 智能优先</Text><Text style={{ color: colors.secondary, fontSize: 16 }}>{apple?.smartReady ? '可请求' : apple?.smartAvailable ? '需准备语言包' : apple?.smartStatus ?? '检查中'}</Text></View>
    {translationBusy ? <Text style={{ color: colors.secondary, fontSize: 16 }}>请先暂停图书翻译</Text> : null}
    {error ? <Text accessibilityRole="alert" style={{ color: colors.text, fontSize: 16, lineHeight: 24 }}>{error}</Text> : null}
    {busy ? <View accessibilityLiveRegion="polite" style={styles.row}><ActivityIndicator color={colors.accent} /><Text style={{ color: colors.secondary, fontSize: 16 }}>{busy}</Text></View> : null}
    {button('开始对比', () => void run('对比中', async () => {
      comparisonText(text); setResults([]);
      await compareTranslations(text, engines, lifetime.current.signal, result => setResults(previous => [...previous, result]));
      await refresh();
    }), !googleReady || !apple?.basicReady)}
    {results.map(result => <View key={result.id} style={{ gap: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingTop: 22 }}>
      <View style={styles.row}><Text style={{ color: colors.text, fontSize: 18, fontWeight: '600' }}>{result.label}</Text><Text style={{ color: colors.secondary, fontSize: 15 }}>{(result.milliseconds / 1000).toFixed(1)} 秒</Text></View>
      <Text selectable style={{ color: colors.text, fontSize: settings.fontSize, lineHeight: settings.fontSize * settings.lineHeight }}>{result.error || result.text}</Text>
      {result.id === 'google' && !result.error ? <GoogleAttribution dark={settings.theme === 'dark'} /> : null}
    </View>)}
  </View>;
}
const styles = StyleSheet.create({ container: { gap: 22 }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, button: { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 15 } });
