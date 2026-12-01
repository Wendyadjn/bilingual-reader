import { translationRequests } from './requests';
import { useEffect, useRef, useState } from 'react';
import type { BookSummary, Chapter, ChapterSummary } from '../types/book';
import { appleEngine, appleTranslation } from './engine';
import { translateBook, type TranslationProgress } from './job';

type Job = {
  bookId: string; title: string; status: 'running' | 'pausing' | 'paused' | 'done' | 'error';
  progress: TranslationProgress; error: string;
};

export function useOfflineTranslation() {
  const [job, setJob] = useState<Job | null>(null);
  const [update, setUpdate] = useState<{ bookId: string; chapters: Map<string, Chapter> } | null>(null);
  const controller = useRef<AbortController | null>(null);
  const requests = useRef(translationRequests(() => controller.current?.abort())).current;
  useEffect(() => () => requests.cancel(), []);

  async function perform(book: BookSummary, chapters: ChapterSummary[]) {
    const abort = new AbortController();
    controller.current = abort;
    setJob({ bookId: book.id, title: book.title, status: 'running', progress: { chapterIndex: 0, chapterCount: chapters.length, completed: 0, total: 0 }, error: '' });
    try {
      const status = await translateBook(book, chapters, appleEngine, {
        signal: abort.signal,
        prepareModel: () => appleTranslation.prepare(),
        onProgress: progress => setJob(previous => ({ ...previous!, progress })),
        onChapter: chapter => setUpdate(previous => ({ bookId: book.id, chapters: new Map(previous?.bookId === book.id ? previous.chapters : []).set(chapter.id, chapter) })),
      });
      setJob(previous => ({ ...previous!, status }));
    } catch (error) {
      setJob(previous => ({ ...previous!, status: abort.signal.aborted ? 'paused' : 'error', error: abort.signal.aborted ? '' : error instanceof Error ? error.message : '翻译失败，请重试。' }));
    } finally { controller.current = null; }
  }
  function start(book: BookSummary, chapters: ChapterSummary[]) {
    return requests.start(() => perform(book, chapters));
  }
  function forgetBook(bookId: string) {
    setJob(previous => previous?.bookId === bookId ? null : previous);
    setUpdate(previous => previous?.bookId === bookId ? null : previous);
  }
  function pause() {
    const active = controller.current !== null;
    requests.cancel();
    if (!active) return;
    setJob(previous => previous ? { ...previous, status: 'pausing' } : previous);
  }
  return { job, update, start, pause, forgetBook };
}
export type TranslationController = ReturnType<typeof useOfflineTranslation>;
