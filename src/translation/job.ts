import { loadChapter, saveParagraphTranslation } from '../storage/database';
import type { BookSummary, Chapter, ChapterSummary, Paragraph } from '../types/book';
import type { TranslationEngine } from './engine';
import { isEnglishBook, needsTranslation, splitTranslationText } from './text';

export type TranslationProgress = { chapterIndex: number; chapterCount: number; completed: number; total: number };
type Options = {
  signal: AbortSignal;
  prepareModel?: () => Promise<void>;
  onProgress: (progress: TranslationProgress) => void;
  onChapter: (chapter: Chapter) => void;
};

export async function translateBook(book: BookSummary, chapters: ChapterSummary[], engine: TranslationEngine, options: Options): Promise<'done' | 'paused'> {
  if (!isEnglishBook(book.language)) throw new Error('当前仅支持英语到简体中文。');
  let modelChecked = false;
  for (const [chapterIndex, entry] of chapters.entries()) {
    if (options.signal.aborted) return 'paused';
    const chapter = await loadChapter(book.id, entry.id);
    const updated: Chapter = { ...chapter, paragraphs: [...chapter.paragraphs] };
    const hasTitle = chapter.paragraphs[0]?.kind === 'heading' && chapter.paragraphs[0].text === chapter.title;
    const title: Paragraph = { id: `title:${chapter.id}`, kind: 'heading', text: chapter.title, translation: chapter.titleTranslation, translationEngine: chapter.titleTranslationEngine };
    const work = hasTitle ? chapter.paragraphs : [title, ...chapter.paragraphs];
    let completed = 0;
    const report = () => options.onProgress({ chapterIndex, chapterCount: chapters.length, completed, total: work.length });
    report();
    const publish = () => options.onChapter({ ...updated, paragraphs: [...updated.paragraphs] });
    let lastPublished = 0;
    try {
      for (const paragraph of work) {
        if (options.signal.aborted) return 'paused';
        if (!needsTranslation(paragraph.text) || (paragraph.translation && paragraph.translationEngine === engine.id)) { completed++; report(); continue; }
        if (!modelChecked) {
          let ready = await engine.isReady();
          if (!ready && options.prepareModel) {
            await options.prepareModel();
            if (options.signal.aborted) return 'paused';
            ready = await engine.isReady();
          }
          if (!ready) throw new Error('请先下载语言包。');
          modelChecked = true;
        }
        const translatedLines: string[] = [];
        for (const line of paragraph.text.split('\n')) {
          const translated: string[] = [];
          for (const piece of splitTranslationText(line)) {
            if (options.signal.aborted) return 'paused';
            const result = needsTranslation(piece) ? await engine.translateText(piece) : piece;
            if (!result.trim()) throw new Error('本地翻译未生成有效译文，请重试。');
            translated.push(result.trim());
          }
          translatedLines.push(translated.join(' '));
        }
        if (options.signal.aborted) return 'paused';
        const translation = translatedLines.join('\n');
        await saveParagraphTranslation(book.id, chapter.id, paragraph.id, paragraph.text, translation, engine.id);
        if (paragraph.id === title.id) {
          updated.titleTranslation = translation; updated.titleTranslationEngine = engine.id;
        } else {
          const index = updated.paragraphs.findIndex(item => item.id === paragraph.id);
          updated.paragraphs[index] = { ...paragraph, translation, translationEngine: engine.id };
        }
        completed++; report();
        if (Date.now() - lastPublished >= 500) { publish(); lastPublished = Date.now(); }
      }
    } finally { publish(); }
  }
  return 'done';
}
