import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { registerHooks } from 'node:module';
import { cleanup, closeConnections } from './sqlite-adapter.mjs';
import { makeEpub } from './fixture.mjs';
import { parseEpub } from '../src/epub/parse.ts';

const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'expo-sqlite') return { url: new URL('./sqlite-adapter.mjs', import.meta.url).href, shortCircuit: true };
    return next(specifier, context);
  },
});
after(() => { hooks.deregister(); cleanup(); });

test('book persistence, chapter order, rollback and reopen', async () => {
  const storage = await import('../src/storage/database.ts');
  assert.deepEqual(await storage.listBooks(), []);
  const parsed = await parseEpub(await makeEpub());
  const summary = await storage.saveBook('sample', parsed);
  assert.equal(summary.chapterCount, 2);
  assert.equal((await storage.getBook('sample')).title, parsed.title);
  assert.deepEqual((await storage.listChapters('sample')).map(c => c.title), ['Chapter One', 'Chapter Two']);
  assert.deepEqual(await storage.loadChapter('sample', 'chapter-0'), parsed.chapters[0]);
  await assert.rejects(storage.loadChapter('sample', 'missing'), /不存在/);

  const broken = { ...parsed, chapters: [parsed.chapters[0], parsed.chapters[0]] };
  await assert.rejects(storage.saveBook('broken', broken), /UNIQUE/);
  assert.equal(await storage.getBook('broken'), null);
  assert.deepEqual(await storage.listChapters('broken'), []);
  assert.equal((await storage.listBooks()).length, 1);

  closeConnections();
  const reopened = await import('../src/storage/database.ts?reopened');
  assert.equal((await reopened.listBooks())[0].id, 'sample');
  assert.deepEqual(await reopened.loadChapter('sample', 'chapter-1'), parsed.chapters[1]);
});
