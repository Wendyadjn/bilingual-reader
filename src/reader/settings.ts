export type ReaderSettings = {
  appearance: 'system' | 'light' | 'dark';
  theme: 'white' | 'sepia' | 'dark';
  fontSize: number;
  lineHeight: number;
  bilingual: boolean;
  font: 'serif' | 'sans';
  pageTurn: 'scroll' | 'slide';
};

export const defaultSettings: ReaderSettings = { appearance: 'system', theme: 'sepia', fontSize: 20, lineHeight: 1.7, bilingual: false, font: 'serif', pageTurn: 'scroll' };
export const themes = {
  white: { name: '原色', background: '#ffffff', text: '#242424', secondary: '#676767', surface: '#f3f3f5', border: '#e5e5e7', highlight: '#fff1d4', accent: '#a94b19' },
  sepia: { name: '纸页', background: '#f7f1e5', text: '#342d24', secondary: '#766b5d', surface: '#eee5d5', border: '#e0d6c6', highlight: '#efdbaf', accent: '#93471e' },
  dark: { name: '静夜', background: '#191918', text: '#e8e2d8', secondary: '#b0a89d', surface: '#2a2926', border: '#45413b', highlight: '#51412b', accent: '#efaf78' },
};

export type ReadingPosition = { chapterId: string; paragraphId: string; progress: number };
export type Bookmark = { chapterId: string; paragraphId: string; excerpt: string; chapterTitle: string; createdAt: number };

export function validateSettings(value: unknown): ReaderSettings {
  const input = value as Partial<ReaderSettings> | null;
  return {
    appearance: input?.appearance === 'light' || input?.appearance === 'dark' ? input.appearance : 'system',
    theme: input && ['white', 'sepia', 'dark'].includes(input.theme ?? '') ? input.theme! : defaultSettings.theme,
    fontSize: typeof input?.fontSize === 'number' && Number.isFinite(input.fontSize) ? Math.max(16, Math.min(32, input.fontSize)) : defaultSettings.fontSize,
    lineHeight: typeof input?.lineHeight === 'number' && Number.isFinite(input.lineHeight) ? Math.max(1.4, Math.min(2.2, input.lineHeight)) : defaultSettings.lineHeight,
    bilingual: typeof input?.bilingual === 'boolean' ? input.bilingual : defaultSettings.bilingual,
    font: input?.font === 'sans' ? 'sans' : 'serif',
    pageTurn: input?.pageTurn === 'slide' ? 'slide' : 'scroll',
  };
}

export function readingProgress(chapterIndex: number, chapterCount: number, paragraphIndex: number, paragraphCount: number) {
  if (chapterCount < 1 || paragraphCount < 1) return 0;
  return Math.max(0, Math.min(100, ((chapterIndex + (paragraphIndex + 1) / paragraphCount) / chapterCount) * 100));
}
