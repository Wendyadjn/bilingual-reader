export type ComparisonEngine = { id: string; label: string; translate(text: string): Promise<string> };
export type ComparisonResult = { id: string; label: string; text: string; error: string; milliseconds: number };
export function comparisonText(input: string) {
  const text = input.trim();
  if (!/[A-Za-z]/.test(text)) throw new Error('请输入英语原文。');
  if (text.length > 1000) throw new Error('样段最多 1000 字符，请选择较短段落。');
  return text;
}
export async function compareTranslations(input: string, engines: ComparisonEngine[], signal: AbortSignal, onResult: (result: ComparisonResult) => void) {
  const text = comparisonText(input);
  for (const engine of engines) {
    if (signal.aborted) return;
    const start = Date.now();
    let translated = ''; let error = '';
    try {
      translated = (await engine.translate(text)).trim();
      if (!translated) throw new Error('未生成有效译文。');
    } catch (failure) { error = failure instanceof Error ? failure.message : '翻译失败，请重试。'; }
    if (signal.aborted) return;
    onResult({ id: engine.id, label: engine.label, text: translated, error, milliseconds: Date.now() - start });
  }
}
