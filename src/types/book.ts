export type Paragraph = {
  id: string;
  kind: 'heading' | 'paragraph';
  text: string;
  translation?: string;
  translationEngine?: string;
};

export type Chapter = {
  id: string;
  title: string;
  path: string;
  paragraphs: Paragraph[];
  titleTranslation?: string;
  titleTranslationEngine?: string;
};

export type ParsedBook = {
  title: string;
  author: string;
  language: string;
  chapters: Chapter[];
};

export type BookSummary = {
  id: string;
  title: string;
  author: string;
  language: string;
  chapterCount: number;
  progress?: number | null;
  lastReadAt?: number | null;
  importedAt?: number;
  finished?: number;
  readingList?: number;
};

export type ChapterSummary = Pick<Chapter, 'id' | 'title'>;
