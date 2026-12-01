import { useEffect, useRef, useState } from 'react';
import type { BookSummary, Chapter, ChapterSummary } from '../types/book';
import { offlineEngine, prepareTranslationModel, translationAvailable } from './engine';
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
    if (translationAvailable) void offlineEngine.isReady().then(setModelReady).catch(error => setError(message(error)));
    return () => controller.current?.abort();
  }, []);

  async function refreshModel() { setModelReady(await offlineEngine.isReady()); }

  async function prepare() {
    if (locked.current) return;
    locked.current = true; setPreparing(true); setError('');
    try { await prepareTranslationModel(); setModelReady(true); }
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
      const status = await translateBook(book, chapters, offlineEngine, {
        signal: abort.signal,
        onProgress: progress => setJob(previous => ({ ...previous!, progress })),
        onChapter: chapter => setUpdate(previous => ({ bookId: book.id, chapters: new Map(previous?.bookId === book.id ? previous.chapters : []).set(chapter.id, chapter) })),
      });
      setJob(previous => ({ ...previous!, status }));
    } catch (error) {
      const text = message(error);
      setJob(previous => ({ ...previous!, status: 'error', error: text }));
      // Readiness can change if a model is deleted outside this reading session.
      if (translationAvailable) void offlineEngine.isReady().then(setModelReady).catch(error => setError(message(error)));
    } finally { locked.current = false; controller.current = null; }
  }
  function pause() {
    if (!controller.current) return;
    controller.current.abort();
    setJob(previous => previous ? { ...previous, status: 'pausing' } : previous);
  }
  return { available: translationAvailable, modelReady, preparing, error, job, update, prepare, start, pause, refreshModel };
}
export type TranslationController = ReturnType<typeof useOfflineTranslation>;
