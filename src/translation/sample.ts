import type { BookSummary } from '../types/book';

const translations: Record<string, string> = {
  'Chapter One': '第一章', 'Chapter Two': '第二章',
  'Hello world & friends.': '你好，世界和朋友们。',
  'First line.\nSecond line.': '第一行。\n第二行。',
  '中文段落与 English。 123': '中文段落与英语。123',
  'A space <here> 📚': '这里有一个空格 <这里> 📚',
  'line one\nline two': '第一行\n第二行',
  'A standalone div.': '一个独立的文本块。',
  'First item': '第一项', 'Second item': '第二项',
};

export function isSampleBook(book: BookSummary) {
  return book.title === 'Offline Reader Sample' && book.author === 'Reader Test';
}
export function sampleTranslation(book: BookSummary, text: string) {
  return isSampleBook(book) ? translations[text] : undefined;
}
