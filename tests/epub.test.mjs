import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEpub, MAX_EPUB_BYTES } from '../src/epub/parse.ts';
import { makeEpub, makeLayoutEpub } from './fixture.mjs';

test('EPUB 3 metadata, spine order, encoded paths, paragraphs and inline text', async () => {
  const progress = [];
  const book = await parseEpub(await makeEpub(), 'fallback', message => progress.push(message));
  assert.equal(book.title, 'Offline Reader Sample');
  assert.equal(book.author, 'Reader Test');
  assert.equal(book.language, 'en');
  assert.deepEqual(book.chapters.map(c => c.title), ['Chapter One', 'Chapter Two']);
  assert.equal(book.chapters[1].path, 'OPS/Text/chapter 2.xhtml');
  assert.deepEqual(book.chapters[0].paragraphs.map(p => p.text), [
    'Chapter One', 'Hello world & friends.', 'First line.\nSecond line.',
    '中文段落与 English。 123', 'A space <here> 📚', 'line one\nline two',
  ]);
  assert.equal(book.chapters[0].paragraphs[0].kind, 'heading');
  assert.deepEqual(book.chapters[1].paragraphs.slice(1).map(p => p.text), ['A standalone div.', 'First item', 'Second item']);
  const ids = book.chapters.flatMap(c => c.paragraphs.map(p => p.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(progress.length, 2);
});

test('continuous-reading sample has three chapters and preserves long paragraph end markers', async () => {
  const book = await parseEpub(await makeLayoutEpub());
  assert.equal(book.title, 'Continuous Reading Sample');
  assert.equal(book.chapters.length, 3);
  for (const [index, chapter] of book.chapters.entries()) {
    assert.equal(chapter.paragraphs.at(-1).text, `END OF CHAPTER ${index + 1}.`);
    assert.ok(chapter.paragraphs.at(-2).text.endsWith('END OF LONG PARAGRAPH.'));
    assert.ok(chapter.paragraphs.at(-2).text.includes('Segment 70.'));
  }
});

test('EPUB 2 single spine entry and missing metadata have usable fallbacks', async () => {
  const bytes = await makeEpub(async zip => {
    const opf = await zip.file('OPS/package.opf').async('string');
    zip.file('OPS/package.opf', opf.replace(/<metadata[\s\S]*?<\/metadata>/, '<metadata/>').replace('<itemref idref="two"/>', ''));
  }, '2.0');
  const book = await parseEpub(bytes, '文件名');
  assert.equal(book.title, '文件名');
  assert.equal(book.author, '未知作者');
  assert.equal(book.chapters.length, 1);
});

test('reject corrupt archives, fake EPUB, missing chapter and malformed XHTML', async () => {
  await assert.rejects(parseEpub(new Uint8Array([1, 2, 3])), /压缩包/);
  await assert.rejects(parseEpub(await makeEpub(zip => zip.file('mimetype', 'text/plain'))), /不是 EPUB/);
  await assert.rejects(parseEpub(await makeEpub(zip => zip.remove('OPS/Text/chapter1.xhtml'))), /缺少文件/);
  await assert.rejects(parseEpub(await makeEpub(zip => zip.file('OPS/Text/chapter1.xhtml', '<html><body><p>broken</body></html>'))), /格式不完整/);
});

test('reject external/traversing paths, custom entities and encrypted text', async () => {
  for (const path of ['https://example.com/book.xhtml', '../../../escape.xhtml']) {
    const bytes = await makeEpub(async zip => zip.file('OPS/package.opf', (await zip.file('OPS/package.opf').async('string')).replace('Text/chapter1.xhtml', path)));
    await assert.rejects(parseEpub(bytes), /路径/);
  }
  await assert.rejects(parseEpub(await makeEpub(zip => zip.file('OPS/Text/chapter1.xhtml', '<!DOCTYPE html [<!ENTITY custom "boom">]><html><body><p>&custom;</p></body></html>'))), /自定义实体/);
  await assert.rejects(parseEpub(await makeEpub(zip => zip.file('META-INF/encryption.xml', '<encryption><EncryptedData><CipherData><CipherReference URI="OPS/Text/chapter1.xhtml"/></CipherData></EncryptedData></encryption>'))), /正文已加密/);
  const fontOnly = await makeEpub(zip => zip.file('META-INF/encryption.xml', '<encryption><EncryptedData><CipherData><CipherReference URI="OPS/font.otf"/></CipherData></EncryptedData></encryption>'));
  assert.equal((await parseEpub(fontOnly)).chapters.length, 2);
});

test('reject empty books, dangling spine and fixed layout', async () => {
  await assert.rejects(parseEpub(await makeEpub(zip => {
    for (const path of ['OPS/Text/chapter1.xhtml', 'OPS/Text/chapter 2.xhtml']) zip.file(path, '<html><body><p> </p></body></html>');
  })), /未提取到/);
  await assert.rejects(parseEpub(await makeEpub(async zip => zip.file('OPS/package.opf', (await zip.file('OPS/package.opf').async('string')).replace('idref="one"', 'idref="missing"')))), /不存在的章节/);
  await assert.rejects(parseEpub(await makeEpub(async zip => zip.file('OPS/package.opf', (await zip.file('OPS/package.opf').async('string')).replace('</metadata>', '<meta property="rendition:layout">pre-paginated</meta></metadata>')))), /固定版式/);
});

test('enforce compressed and uncompressed limits before inflation', async () => {
  await assert.rejects(parseEpub(new Uint8Array(MAX_EPUB_BYTES + 1)), /20 MB/);
  const bytes = await makeEpub();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let central = -1;
  for (let i = 0; i < bytes.length - 4; i++) if (view.getUint32(i, true) === 0x02014b50) { central = i; break; }
  assert.ok(central >= 0);
  view.setUint32(central + 24, 11 * 1024 * 1024, true);
  await assert.rejects(parseEpub(bytes), /解压内容过大/);
  await assert.rejects(parseEpub(await makeEpub(zip => zip.file('OPS/Text/chapter1.xhtml', `<html><body><p>${'x'.repeat(2 * 1024 * 1024)}</p></body></html>`))), /文本超过/);
  const oversizedText = await makeEpub(async zip => {
    const opf = await zip.file('OPS/package.opf').async('string');
    zip.file('OPS/package.opf', opf.replace('<itemref idref="two"/>', '<itemref idref="two"/><itemref idref="one"/>'));
    for (const path of ['OPS/Text/chapter1.xhtml', 'OPS/Text/chapter 2.xhtml']) {
      zip.file(path, `<html><body><p>${'x'.repeat(1500000)}</p></body></html>`);
    }
  });
  await assert.rejects(parseEpub(oversizedText), /全书文字超过/);
});
