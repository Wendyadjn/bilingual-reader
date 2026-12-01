import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { registerHooks } from 'node:module';
import { cleanup, closeConnections } from './sqlite-adapter.mjs';
import { makeEpub } from './fixture.mjs';
import { parseEpub } from '../src/epub/parse.ts';
import { isEnglishBook, needsTranslation, splitTranslationText, TRANSLATION_ENGINE, APPLE_TRANSLATION_ENGINE } from '../src/translation/text.ts';

const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'expo-sqlite') return { url: new URL('./sqlite-adapter.mjs', import.meta.url).href, shortCircuit: true };
    if (specifier.startsWith('.') && context.parentURL.startsWith(new URL('../src/', import.meta.url).href)) return next(`${specifier}.ts`, context);
    return next(specifier, context);
  },
});
after(() => { hooks.deregister(); cleanup(); });
const store = await import('../src/storage/database.ts');
const { translateBook } = await import('../src/translation/job.ts');

async function book(id) {
  const parsed = await parseEpub(await makeEpub());
  parsed.chapters = [parsed.chapters[0]];
  return store.saveBook(id, parsed);
}
const options = () => ({ signal: new AbortController().signal, onProgress() {}, onChapter() {} });

test('translation chunks respect native limits, preserve surrogate pairs, and support missing sentence segmenter', () => {
  assert.deepEqual(splitTranslationText(''), []);
  const source = 'a'.repeat(999) + '📚' + 'b'.repeat(2200);
  const chunks = splitTranslationText(source);
  assert.ok(chunks.every(piece => piece.length <= 1000 && !/[\uD800-\uDBFF]$/.test(piece) && !/^[\uDC00-\uDFFF]/.test(piece)));
  assert.equal(chunks.join(''), source);
  const segmenter = Intl.Segmenter;
  try {
    Intl.Segmenter = undefined;
    const pieces = splitTranslationText('word '.repeat(500));
    assert.ok(pieces.length > 1);
    assert.ok(pieces.every(piece => piece.length <= 1000));
    assert.equal(pieces.join(' '), 'word '.repeat(500).trim());
  } finally { Intl.Segmenter = segmenter; }
  assert.equal(needsTranslation('中文 123 📚'), false);
  assert.equal(needsTranslation('English 中文'), true);
  assert.equal(isEnglishBook('en-US'), true);
  assert.equal(isEnglishBook('fr'), false);
});

test('real storage pipeline keeps source and bookmarks, persists translations and skips valid cache', async () => {
  const summary = await book('translated');
  const chapters = await store.listChapters(summary.id);
  const original = await store.loadChapter(summary.id, chapters[0].id);
  await store.toggleBookmark(summary.id, original.id, original.paragraphs[1].id, original.paragraphs[1].text);
  const inputs = [];
  let readinessChecks = 0;
  let finalProgress;
  const engine = { id: TRANSLATION_ENGINE, async isReady() { readinessChecks++; return true; }, async translateText(text) { inputs.push(text); return `译:${text}`; } };
  assert.equal(await translateBook(summary, chapters, engine, { ...options(), onProgress(value) { finalProgress = value; } }), 'done');
  assert.equal(readinessChecks, 1);
  assert.ok(inputs.length > 0);
  assert.ok(inputs.every(text => text.length <= 1000));
  const saved = await store.loadChapter(summary.id, original.id);
  assert.deepEqual(saved.paragraphs.map(p => p.text), original.paragraphs.map(p => p.text));
  assert.equal(saved.paragraphs[0].translationEngine, TRANSLATION_ENGINE);
  assert.match(saved.paragraphs[2].translation, /\n/);
  assert.equal((await store.listBookmarks(summary.id))[0].paragraphId, original.paragraphs[1].id);
  assert.equal(finalProgress.completed, finalProgress.total);
  assert.equal(await translateBook(summary, chapters, { id: TRANSLATION_ENGINE, async isReady() { throw new Error('Cached book must not load model'); }, async translateText() { throw new Error('Cached book must not translate'); } }, options()), 'done');
});

test('pause keeps completed paragraphs and resume does not translate them twice', async () => {
  const summary = await book('paused');
  const chapters = await store.listChapters(summary.id);
  const abort = new AbortController();
  const inputs = [];
  const engine = { id: TRANSLATION_ENGINE, async isReady() { return true; }, async translateText(text) {
    inputs.push(text); if (inputs.length === 2) abort.abort(); return `译:${text}`;
  } };
  let partial;
  assert.equal(await translateBook(summary, chapters, engine, { ...options(), signal: abort.signal, onChapter(value) { partial = value; } }), 'paused');
  assert.equal(partial.paragraphs[0].translation, '译:Chapter One');
  assert.equal(partial.paragraphs[1].translation, undefined);
  const resumedInputs = [];
  assert.equal(await translateBook(summary, chapters, { id: TRANSLATION_ENGINE, async isReady() { return true; }, async translateText(text) { resumedInputs.push(text); return `译:${text}`; } }, options()), 'done');
  assert.ok(!resumedInputs.includes('Chapter One'));
});

test('model missing, empty output and engine errors never save a false translation', async () => {
  const summary = await book('failed');
  const chapters = await store.listChapters(summary.id);
  await assert.rejects(translateBook(summary, chapters, { id: TRANSLATION_ENGINE, async isReady() { return false; }, async translateText() { assert.fail('Model is not ready'); } }, options()), /语言包/);
  assert.equal((await store.loadChapter(summary.id, chapters[0].id)).paragraphs[0].translation, undefined);
  await assert.rejects(translateBook(summary, chapters, { id: TRANSLATION_ENGINE, async isReady() { return true; }, async translateText() { return ''; } }, options()), /有效译文/);
  let calls = 0;
  await assert.rejects(translateBook(summary, chapters, { id: TRANSLATION_ENGINE, async isReady() { return true; }, async translateText(text) { if (++calls === 2) throw new Error('Model failure'); return `译:${text}`; } }, options()), /Model failure/);
  const saved = await store.loadChapter(summary.id, chapters[0].id);
  assert.equal(saved.paragraphs[0].translation, '译:Chapter One');
  assert.equal(saved.paragraphs[1].translation, undefined);
});

test('stale source cache is ignored and replaced; synthetic chapter title is translated', async () => {
  const parsed = await parseEpub(await makeEpub());
  parsed.chapters = [parsed.chapters[0]];
  parsed.chapters[0].paragraphs.shift();
  const summary = await store.saveBook('synthetic', parsed);
  const chapter = parsed.chapters[0];
  await store.saveParagraphTranslation(summary.id, chapter.id, chapter.paragraphs[0].id, 'outdated source', '旧译文', TRANSLATION_ENGINE);
  assert.equal((await store.loadChapter(summary.id, chapter.id)).paragraphs[0].translation, undefined);
  await translateBook(summary, await store.listChapters(summary.id), { id: TRANSLATION_ENGINE, async isReady() { return true; }, async translateText(text) { return `译:${text}`; } }, options());
  const saved = await store.loadChapter(summary.id, chapter.id);
  assert.equal(saved.titleTranslation, '译:Chapter One');
  assert.ok(saved.paragraphs[0].translation.startsWith('译:Hello'));
  await assert.rejects(store.saveParagraphTranslation(summary.id, chapter.id, 'test', 'source', '', TRANSLATION_ENGINE), /译文为空/);
});

test('unsupported languages and cancelled jobs do not invoke the native engine', async () => {
  const summary = await book('cancelled');
  const engine = { id: TRANSLATION_ENGINE, async isReady() { assert.fail('Must not load native model'); }, async translateText() { assert.fail('Must not translate'); } };
  await assert.rejects(translateBook({ ...summary, language: 'fr' }, await store.listChapters(summary.id), engine, options()), /仅支持英语/);
  const abort = new AbortController(); abort.abort();
  assert.equal(await translateBook(summary, await store.listChapters(summary.id), engine, { ...options(), signal: abort.signal }), 'paused');
});

test('short paragraphs keep sentence context instead of being translated sentence by sentence', () => {
  const text = '“Hello, Jannik.” Carlos waved at the alpha. “Long practice?”';
  assert.deepEqual(splitTranslationText(text), [text]);
});

test('Apple upgrade retains Google on failure and resumes without repeating completed Apple paragraphs', async () => {
  const summary = await book('apple-upgrade');
  const chapters = await store.listChapters(summary.id);
  const google = { id: TRANSLATION_ENGINE, async isReady() { return true; }, async translateText(text) { return `Google:${text}`; } };
  await translateBook(summary, chapters, google, options());
  const before = await store.loadChapter(summary.id, chapters[0].id);
  await store.toggleBookmark(summary.id, before.id, before.paragraphs[1].id, before.paragraphs[1].text);
  await store.saveReadingPosition(summary.id, { chapterId: before.id, paragraphId: before.paragraphs[1].id, progress: 30 });
  let calls = 0; const snapshots = [];
  const failingApple = { id: APPLE_TRANSLATION_ENGINE, async isReady() { return true; }, async translateText(text) {
    if (++calls === 2) throw new Error('Apple interrupted');
    return `Apple:${text}`;
  } };
  await assert.rejects(translateBook(summary, chapters, failingApple, { ...options(), onChapter(chapter) { snapshots.push(chapter); } }), /Apple interrupted/);
  const partial = await store.loadChapter(summary.id, before.id);
  assert.equal(partial.paragraphs[0].translationEngine, APPLE_TRANSLATION_ENGINE);
  assert.equal(partial.paragraphs[1].translation, before.paragraphs[1].translation);
  assert.equal(partial.paragraphs[1].translationEngine, TRANSLATION_ENGINE);
  const inputs = [];
  const apple = { id: APPLE_TRANSLATION_ENGINE, async isReady() { return true; }, async translateText(text) { inputs.push(text); return `Apple:${text}`; } };
  await translateBook(summary, chapters, apple, options());
  assert.ok(!inputs.includes('Chapter One'));
  const complete = await store.loadChapter(summary.id, before.id);
  assert.deepEqual(complete.paragraphs.map(p => p.text), before.paragraphs.map(p => p.text));
  assert.ok(complete.paragraphs.filter(p => needsTranslation(p.text)).every(p => p.translationEngine === APPLE_TRANSLATION_ENGINE));
  assert.equal((await store.listBookmarks(summary.id))[0].paragraphId, before.paragraphs[1].id);
  assert.equal((await store.loadReadingPosition(summary.id)).progress, 30);
  assert.equal(snapshots[0].paragraphs[1].translationEngine, TRANSLATION_ENGINE);
  assert.equal(await translateBook(summary, chapters, { id: APPLE_TRANSLATION_ENGINE, async isReady() { assert.fail('Cache must work without installed model'); }, async translateText() { assert.fail('Must reuse Apple cache'); } }, options()), 'done');
});

test('Apple translates and persists every chapter with independent progressive snapshots', async () => {
  const parsed = await parseEpub(await makeEpub());
  parsed.chapters[0].paragraphs[1].text = 'One sentence. Another sentence. Same paragraph.';
  const summary = await store.saveBook('apple-full-book', parsed);
  const chapters = await store.listChapters(summary.id);
  const inputs = []; const snapshots = [];
  await translateBook(summary, chapters, { id: APPLE_TRANSLATION_ENGINE, async isReady() { return true; }, async translateText(text) { inputs.push(text); return `Apple:${text}`; } }, { ...options(), onChapter(chapter) { snapshots.push(chapter); } });
  assert.ok(inputs.includes('One sentence. Another sentence. Same paragraph.'));
  assert.ok(chapters.length > 1);
  for (const chapter of chapters) {
    const saved = await store.loadChapter(summary.id, chapter.id);
    assert.ok(saved.paragraphs.filter(p => needsTranslation(p.text)).every(p => p.translationEngine === APPLE_TRANSLATION_ENGINE));
    assert.ok(snapshots.some(snapshot => snapshot.id === chapter.id));
  }
  assert.equal(snapshots[0].paragraphs[0].translationEngine, APPLE_TRANSLATION_ENGINE);
  assert.equal(snapshots[0].paragraphs[1].translation, undefined);
});

test('one-tap translation prepares a missing model once and cached rereads never download', async () => {
  const summary = await book('auto-prepare');
  const chapters = await store.listChapters(summary.id);
  let ready = false;
  let preparations = 0;
  const engine = { id: APPLE_TRANSLATION_ENGINE, async isReady() { return ready; }, async translateText(text) { assert.equal(ready, true); return `译:${text}`; } };
  await translateBook(summary, chapters, engine, { ...options(), async prepareModel() { preparations++; ready = true; } });
  assert.equal(preparations, 1);
  assert.equal(await store.isBookTranslated(summary.id, APPLE_TRANSLATION_ENGINE), true);
  await translateBook(summary, chapters, { ...engine, async isReady() { assert.fail('Cached translations do not need the model'); } }, { ...options(), async prepareModel() { assert.fail('Cached translations do not download'); } });
});

test('turning translation off during model preparation prevents paragraph translation', async () => {
  const summary = await book('cancel-prepare');
  const chapters = await store.listChapters(summary.id);
  const abort = new AbortController();
  let prepared;
  let release;
  const preparing = new Promise(resolve => { prepared = resolve; });
  const task = translateBook(summary, chapters, { id: APPLE_TRANSLATION_ENGINE, async isReady() { return false; }, async translateText() { assert.fail('Canceled request must not translate'); } }, {
    ...options(), signal: abort.signal, prepareModel() { prepared(); return new Promise(resolve => { release = resolve; }); },
  });
  await preparing;
  abort.abort(); release();
  assert.equal(await task, 'paused');
  assert.equal(await store.isBookTranslated(summary.id, APPLE_TRANSLATION_ENGINE), false);
});

test('translations survive closing and reopening the SQLite database', async () => {
  closeConnections();
  const reopened = await import('../src/storage/database.ts?translation-reopened');
  const chapter = await reopened.loadChapter('translated', 'chapter-0');
  assert.equal(chapter.paragraphs[0].translation, '译:Chapter One');
  assert.equal(chapter.paragraphs[0].translationEngine, TRANSLATION_ENGINE);
  assert.equal(chapter.paragraphs[0].text, 'Chapter One');
  const appleChapters = await reopened.listChapters('apple-full-book');
  assert.equal((await reopened.loadChapter('apple-full-book', appleChapters[1].id)).paragraphs[0].translationEngine, APPLE_TRANSLATION_ENGINE);
});
