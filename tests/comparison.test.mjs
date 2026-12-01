import assert from 'node:assert/strict';
import test from 'node:test';
import { compareTranslations, comparisonText } from '../src/translation/comparison.ts';

test('comparison sends the identical intact paragraph to each engine', async () => {
  const input = '“Hello, Jannik.” Carlos put down his phone and waved at the alpha, “Long practice?”';
  const received = []; const results = [];
  const engines = ['google', 'apple-basic', 'apple-smart'].map(id => ({ id, label: id, async translate(text) { received.push(text); return `${id} 译文`; } }));
  await compareTranslations(`  ${input}  `, engines, new AbortController().signal, result => results.push(result));
  assert.deepEqual(received, [input, input, input]);
  assert.deepEqual(results.map(result => result.id), ['google', 'apple-basic', 'apple-smart']);
  assert.ok(results.every(result => result.text && !result.error && result.milliseconds >= 0));
});

test('invalid and oversized samples never invoke engines or silently truncate', async () => {
  let calls = 0;
  const engines = [{ id: 'a', label: 'Apple 基础', async translate() { calls++; return '译文'; } }];
  for (const text of ['', '123 中文', 'a'.repeat(1001)]) {
    await assert.rejects(compareTranslations(text, engines, new AbortController().signal, () => {}));
  }
  assert.equal(comparisonText('a'.repeat(998) + '📚').length, 1000);
  assert.equal(calls, 0);
});

test('one engine error does not hide the other results or create false output', async () => {
  const results = [];
  const engine = (id, translate) => ({ id, label: id, translate });
  await compareTranslations('Hello.', [engine('failed', async () => { throw new Error('模型未就绪'); }), engine('empty', async () => ' '), engine('ok', async () => '你好。')], new AbortController().signal, result => results.push(result));
  assert.equal(results[0].error, '模型未就绪');
  assert.ok(results[1].error);
  assert.equal(results[2].text, '你好。');
});

test('closing comparison suppresses pending results and stops subsequent engines', async () => {
  const abort = new AbortController(); const results = []; let secondCalled = false;
  await compareTranslations('Hello.', [
    { id: 'one', label: 'one', async translate() { abort.abort(); return '你好。'; } },
    { id: 'two', label: 'two', async translate() { secondCalled = true; return '你好。'; } },
  ], abort.signal, result => results.push(result));
  assert.deepEqual(results, []);
  assert.equal(secondCalled, false);
});
