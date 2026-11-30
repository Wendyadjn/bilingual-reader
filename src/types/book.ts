export type Paragraph = {
  id: string;
  kind: 'heading' | 'paragraph';
  text: string;
};

export type Chapter = {
  id: string;
  title: string;
  path: string;
  paragraphs: Paragraph[];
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
};

export type ChapterSummary = Pick<Chapter, 'id' | 'title'>;
