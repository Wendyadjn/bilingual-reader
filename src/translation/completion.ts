import type { Chapter } from '../types/book';
import { needsTranslation } from './text';
export function chapterTranslationComplete(chapter: Chapter, engine: string) {
  const first = chapter.paragraphs[0];
  const hasTitle = first?.kind === 'heading' && first.text === chapter.title;
  if (!hasTitle && needsTranslation(chapter.title) && (!chapter.titleTranslation || chapter.titleTranslationEngine !== engine)) return false;
  return chapter.paragraphs.every(paragraph => !needsTranslation(paragraph.text) || (!!paragraph.translation && paragraph.translationEngine === engine));
}
