export const TRANSLATION_ENGINE = 'mlkit-en-zh-v1';
export const APPLE_TRANSLATION_ENGINE = 'apple-basic-en-zh-v1';
export const MAX_TRANSLATION_CHARS = 1000;

export function needsTranslation(text: string) { return /[a-z]/i.test(text); }

export function splitTranslationText(text: string): string[] {
  const result: string[] = [];
  let rest = text.trim();
  if (rest.length <= MAX_TRANSLATION_CHARS) return rest ? [rest] : [];
  const sentences = typeof Intl.Segmenter === 'function'
    ? [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(rest)].map(part => part.segment)
    : [rest];
  for (const sentence of sentences) {
    rest = sentence.trim();
    while (rest.length > MAX_TRANSLATION_CHARS) {
      let end = rest.lastIndexOf(' ', MAX_TRANSLATION_CHARS);
      if (end <= 0) end = MAX_TRANSLATION_CHARS;
      const code = rest.charCodeAt(end - 1);
      if (code >= 0xd800 && code <= 0xdbff) end--;
      result.push(rest.slice(0, end));
      rest = rest.slice(end).trimStart();
    }
    if (rest) result.push(rest);
  }
  return result;
}

export function isEnglishBook(language: string) {
  return !language || ['en', 'und', '未标注'].includes(language.toLowerCase().split(/[-_]/)[0]);
}
