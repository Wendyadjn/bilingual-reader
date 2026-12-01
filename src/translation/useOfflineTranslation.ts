import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { BookSummary, Chapter, ChapterSummary } from '../types/book';
import { appleEngine, appleTranslation, translationAvailable } from './engine';
import { translateBook, type TranslationProgress } from './job';

type Job = {
  bookId: string; title: string; status: 'running' | 'pausing' | 'paused' | 'done' | 'error';
  progress: TranslationProgress; error: string;
};
const message = (error: unknown) => error instanceof Error ? error.message : '翻译失败，请重试。';

export function useOfflineTranslation() {
  const [modelReady, setModelReady] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState('');
  const [job, setJob] = useState<Job | null>(null);
  const [update, setUpdate] = useState<{ bookId: string; chapters: Map<string, Chapter> } | null>(null);
  const locked = useRef(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    if (translationAvailable) void appleEngine.isReady().then(setModelReady).catch(error => setError(message(error)));
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active' && translationAvailable) void refreshModel().catch(error => setError(message(error)));
    });
    return () => { listener.remove(); controller.current?.abort(); };
  }, []);

  async function refreshModel() { setModelReady(await appleEngine.isReady()); }

  async function prepare() {
    if (locked.current) return;
    locked.current = true; setPreparing(true); setError('');
    try { await appleTranslation.prepare();
      const ready = await appleEngine.isReady(); setModelReady(ready);
      if (!ready) throw new Error('Apple 语言包尚未就绪。'); }
    catch (error) { setError(message(error)); }
    finally { locked.current = false; setPreparing(false); }
  }
  async function start(book: BookSummary, chapters: ChapterSummary[]) {
    if (locked.current) return;
    locked.current = true;
    const abort = new AbortController();
    controller.current = abort;
    const initial: Job = { bookId: book.id, title: book.title, status: 'running', progress: { chapterIndex: 0, chapterCount: chapters.length, completed: 0, total: 0 }, error: '' };
    setJob(initial); setError('');
    try {
      const status = await translateBook(book, chapters, appleEngine, {
        signal: abort.signal,
        onProgress: progress => setJob(previous => ({ ...previous!, progress })),
        onChapter: chapter => setUpdate(previous => ({ bookId: book.id, chapters: new Map(previous?.bookId === book.id ? previous.chapters : []).set(chapter.id, chapter) })),
      });
      setJob(previous => ({ ...previous!, status }));
    } catch (error) {
      const text = message(error);
      setJob(previous => ({ ...previous!, status: 'error', error: text }));
      // Readiness can change if a model is deleted outside this reading session.
      if (translationAvailable) void appleEngine.isReady().then(setModelReady).catch(error => setError(message(error)));
    } finally { locked.current = false; controller.current = null; }
  }
  function forgetBook(bookId: string) {
    setJob(previous => previous?.bookId === bookId ? null : previous);
    setUpdate(previous => previous?.bookId === bookId ? null : previous);
  }
  function pause() {
    if (!controller.current) return;
    controller.current.abort();
    setJob(previous => previous ? { ...previous, status: 'pausing' } : previous);
  }
  return { available: translationAvailable, modelReady, preparing, error, job, update, prepare, start, pause, refreshModel, forgetBook };
}
export type TranslationController = ReturnType<typeof useOfflineTranslation>;
