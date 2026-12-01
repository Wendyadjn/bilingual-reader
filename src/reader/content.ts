import type { Chapter, ChapterSummary, Paragraph } from '../types/book';
import type { ReaderSettings } from './settings';

export type ReaderBlock = {
  key: string; chapterId: string; chapterTitle: string; chapterIndex: number;
  paragraph: Paragraph; paragraphIndex: number; paragraphCount: number; chapterStart: boolean;
};
export type PageUnit = { id: string; blockKey: string; role: 'label' | 'original' | 'translation' | 'space'; text: string; height: number };
export type MeasuredBlock = { block: ReaderBlock; units: PageUnit[] };
export type ReaderPage = { key: string; units: PageUnit[] };

export function readingBlocks(loaded: Chapter[], chapters: ChapterSummary[]): ReaderBlock[] {
  const order = new Map(chapters.map((chapter, index) => [chapter.id, index]));
  return [...loaded].sort((a, b) => order.get(a.id)! - order.get(b.id)!).flatMap(chapter => {
    const first = chapter.paragraphs[0];
    const hasTitle = first.kind === 'heading' && first.text === chapter.title;
    const title: Paragraph = hasTitle ? first : { id: `title:${chapter.id}`, kind: 'heading', text: chapter.title, translation: chapter.titleTranslation, translationEngine: chapter.titleTranslationEngine };
    const block = (paragraph: Paragraph, paragraphIndex: number, chapterStart: boolean): ReaderBlock => ({
      key: `${chapter.id}:${paragraph.id}`, chapterId: chapter.id, chapterTitle: chapter.title,
      chapterIndex: order.get(chapter.id)!, paragraph, paragraphIndex, paragraphCount: chapter.paragraphs.length, chapterStart,
    });
    return [block(title, 0, true), ...chapter.paragraphs.flatMap((paragraph, index) => hasTitle && index === 0 ? [] : [block(paragraph, index, false)])];
  });
}

export function blockTextStyle(block: ReaderBlock, settings: ReaderSettings, role: 'original' | 'translation' | 'label') {
  if (role === 'label') return { fontSize: 12, lineHeight: 18, fontWeight: '400' as const };
  const size = settings.fontSize + (block.chapterStart ? 12 : block.paragraph.kind === 'heading' ? 3 : 0);
  if (role === 'translation') return { fontSize: size, lineHeight: block.chapterStart ? size * 1.35 : settings.fontSize * settings.lineHeight, fontWeight: '400' as const };
  return {
    fontSize: size, lineHeight: block.chapterStart ? size * 1.35 : settings.fontSize * settings.lineHeight,
    fontWeight: block.paragraph.kind === 'heading' ? '600' as const : '400' as const,
    fontFamily: settings.font === 'serif' ? 'Georgia' : undefined,
  };
}

export function paginate(blocks: MeasuredBlock[], height: number): ReaderPage[] {
  if (!Number.isFinite(height) || height <= 0) throw new Error('阅读区域高度无效。');
  const pages: ReaderPage[] = [];
  let units: PageUnit[] = [];
  let used = 0;
  function finish() {
    while (units.at(-1)?.role === 'space') units.pop();
    if (units.length) pages.push({ key: units[0].id, units });
    units = []; used = 0;
  }
  for (const entry of blocks) {
    const total = entry.units.reduce((sum, unit) => sum + unit.height, 0);
    if (entry.block.chapterStart || (total <= height && used + total > height)) finish();
    for (const unit of entry.units) {
      if (unit.height <= 0 || !Number.isFinite(unit.height) || unit.height > height) throw new Error('当前文字过大，无法分页。请减小字号或使用连续滚动。');
      if (used + unit.height > height) finish();
      if (!units.length && unit.role === 'space') continue;
      units.push(unit); used += unit.height;
    }
  }
  finish();
  return pages;
}
