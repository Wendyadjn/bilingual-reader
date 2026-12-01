import { TactilePressable as Pressable } from './Tactile';
import { useEffect, useState } from 'react';
import { isBookTranslated } from '../storage/database';
import { APPLE_TRANSLATION_ENGINE } from '../translation/text';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { themes, type ReaderSettings } from '../reader/settings';
import type { TranslationController } from '../translation/useOfflineTranslation';
import type { BookSummary, ChapterSummary } from '../types/book';

export function TranslationPanel({ book, chapters, settings, translation, onCompare, onStart }: {
  book: BookSummary; chapters: ChapterSummary[]; settings: ReaderSettings; translation: TranslationController; onCompare: () => void; onStart: () => void;
}) {
  const colors = themes[settings.theme];
  const job = translation.job;
  const running = job?.status === 'running' || job?.status === 'pausing';
  const progress = job?.progress;
  const [complete, setComplete] = useState<boolean | null>(null);
  const [completionError, setCompletionError] = useState('');
  useEffect(() => {
    let alive = true; setComplete(null); setCompletionError('');
    void isBookTranslated(book.id, APPLE_TRANSLATION_ENGINE).then(value => { if (alive) setComplete(value); }).catch(error => { if (alive) setCompletionError(error instanceof Error ? error.message : '无法读取翻译状态。'); });
    return () => { alive = false; };
  }, [book.id, job?.status]);
  const error = completionError || translation.error || (job?.status === 'error' ? job.error : '');
  const status = !translation.available ? '未安装' : translation.preparing ? '下载中' : translation.modelReady ? '已就绪' : '未就绪';
  return <View style={styles.container}>
    <Pressable accessibilityRole="button" onPress={onCompare} style={[styles.button, { backgroundColor: colors.surface }]}><Text style={{ color: colors.accent, fontSize: 17 }}>样段对比</Text></Pressable>
    <View style={styles.row}><Text style={[styles.label, { color: colors.text }]}>英语</Text><Text style={{ fontSize: 18, color: colors.secondary }}>→</Text><Text style={[styles.label, { color: colors.text }]}>简体中文</Text></View>
    <View style={styles.row}><Text style={[styles.label, { color: colors.text }]}>Apple 基础</Text><Text style={{ fontSize: 16, color: colors.secondary }}>{status}</Text></View>
    {translation.preparing ? <ActivityIndicator color={colors.accent} accessibilityLabel="下载语言包" /> : null}
    {job ? <View style={styles.job}>
      <Text numberOfLines={2} style={{ color: colors.text, fontSize: 17, lineHeight: 25 }}>{job.title}</Text>
      <View style={styles.row}><Text style={{ color: colors.secondary, fontSize: 15 }}>第 {progress!.chapterIndex + 1}/{progress!.chapterCount} 章</Text><Text style={{ color: colors.secondary, fontSize: 15 }}>{progress!.completed}/{progress!.total} 段</Text></View>
      <View style={[styles.track, { backgroundColor: colors.border }]}><View style={{ height: 3, backgroundColor: colors.accent, width: `${progress!.total ? progress!.completed / progress!.total * 100 : 0}%` }} /></View>
      {job.status === 'done' || job.status === 'paused' ? <Text style={{ fontSize: 16, color: colors.secondary }}>{job.status === 'done' ? '已完成' : '已暂停'}</Text> : null}
    </View> : null}
    {error ? <Text accessibilityRole="alert" style={{ color: settings.theme === 'dark' ? '#ffb4ab' : '#992d23', fontSize: 16, lineHeight: 25 }}>{error}</Text> : null}
    {running ? <Pressable accessibilityRole="button" disabled={job.status === 'pausing'} onPress={translation.pause} style={[styles.button, { backgroundColor: colors.surface }]}><Text style={{ color: colors.text, fontSize: 17 }}>{job.status === 'pausing' ? '暂停中' : '暂停'}</Text></Pressable>
      : complete === null ? <ActivityIndicator accessibilityLabel="检查译文" color={colors.accent} />
      : complete ? <View style={[styles.button, { backgroundColor: colors.surface }]}><Text style={{ color: colors.secondary, fontSize: 17 }}>已完成翻译</Text></View>
      : !translation.modelReady ? <Pressable accessibilityRole="button" disabled={translation.preparing} onPress={() => void translation.prepare()} style={[styles.button, { backgroundColor: colors.accent, opacity: translation.preparing ? 0.5 : 1 }]}><Text style={{ color: settings.theme === 'dark' ? '#24180e' : '#fff', fontSize: 17 }}>准备 Apple 语言包</Text></Pressable>
        : <Pressable accessibilityRole="button" onPress={() => { onStart(); void translation.start(book, chapters); }} style={[styles.button, { backgroundColor: colors.accent }]}><Text style={{ color: settings.theme === 'dark' ? '#24180e' : '#fff', fontSize: 17 }}>{job?.bookId === book.id && job.status === 'paused' ? '继续翻译全书' : '翻译全书'}</Text></Pressable>}
  </View>;
}
const styles = StyleSheet.create({
  container: { gap: 26 }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, label: { fontSize: 17 },
  button: { minHeight: 50, borderRadius: 15, justifyContent: 'center', alignItems: 'center' }, job: { gap: 17 }, track: { height: 3, borderRadius: 2, overflow: 'hidden' },
});
