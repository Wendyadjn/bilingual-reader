import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { registerHooks } from 'node:module';
import { writeFile, readFile } from 'node:fs/promises';
import { cleanup } from './sqlite-adapter.mjs';
import { Paths, File, cleanupFiles } from './files-adapter.mjs';
import { selectFile } from './picker-adapter.mjs';
import { makeEpub } from './fixture.mjs';

const hooks = registerHooks({
  resolve(specifier, context, next) {
    const adapters = { 'expo-sqlite': './sqlite-adapter.mjs', 'expo-file-system': './files-adapter.mjs', 'expo-document-picker': './picker-adapter.mjs' };
    if (adapters[specifier]) return { url: new URL(adapters[specifier], import.meta.url).href, shortCircuit: true };
    if (specifier.startsWith('.') && context.parentURL.startsWith(new URL('../src/', import.meta.url).href)) return next(`${specifier}.ts`, context);
    return next(specifier, context);
  },
});
after(() => { hooks.deregister(); cleanup(); cleanupFiles(); });

test('import keeps source, persists book, cleans cache, and deduplicates identical bytes', async () => {
  const { importEpub } = await import('../src/epub/import.ts');
  const storage = await import('../src/storage/database.ts');
  assert.equal(await importEpub(() => {}), null);
  const bytes = await makeEpub();
  const source = new File(Paths.document, 'user-original.epub');
  await writeFile(new URL(source.uri), bytes);
  const cached = new File(Paths.cache, 'picked.epub');
  await source.copy(cached);
  selectFile({ name: 'sample.epub', uri: cached.uri });
  const result = await importEpub(() => {});
  assert.equal(result.duplicate, false);
  assert.equal(result.book.title, 'Offline Reader Sample');
  assert.equal(cached.exists, false);
  assert.deepEqual(new Uint8Array(await source.bytes()), bytes);
  const saved = new File(Paths.document, 'books', `${result.book.id}.epub`);
  assert.deepEqual(new Uint8Array(await readFile(new URL(saved.uri))), bytes);
  assert.equal((await storage.listChapters(result.book.id)).length, 2);

  await source.copy(cached);
  assert.equal((await importEpub(() => {})).duplicate, true);
  assert.equal((await storage.listBooks()).length, 1);
  assert.equal(cached.exists, false);

  await writeFile(new URL(cached.uri), 'not a zip');
  await assert.rejects(importEpub(() => {}), /压缩包/);
  assert.equal((await storage.listBooks()).length, 1);
  assert.equal(cached.exists, false);
  assert.equal(source.exists, true);
});
