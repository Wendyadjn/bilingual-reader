import assert from 'node:assert/strict';
import test from 'node:test';
import { readingBlocks, paginate, blockTextStyle } from '../src/reader/content.ts';
import { defaultSettings } from '../src/reader/settings.ts';

const chapters = [{ id: 'one', title: 'One' }, { id: 'two', title: 'Two' }];
const chapter = (id, title) => ({ id, title, path: `${id}.xhtml`, paragraphs: [
  { id: 'heading', kind: 'heading', text: title }, { id: 'paragraph', kind: 'paragraph', text: `${title} text` },
] });

test('continuous content follows spine order with unique anchors and one title per chapter', () => {
  const blocks = readingBlocks([chapter('two', 'Two'), chapter('one', 'One')], chapters);
  assert.deepEqual(blocks.map(block => block.paragraph.text), ['One', 'One text', 'Two', 'Two text']);
  assert.deepEqual(blocks.map(block => block.chapterIndex), [0, 0, 1, 1]);
  assert.equal(new Set(blocks.map(block => block.key)).size, 4);
  assert.equal(blocks[2].chapterStart, true);
  assert.equal(blocks[3].chapterId, 'two');
  assert.equal(blocks[3].paragraph.id, 'paragraph');
  const before = blocks[3].key;
  assert.equal(readingBlocks([chapter('two', 'Two')], chapters)[1].key, before);
});

test('chapters with no title paragraph gain a header without dropping original text', () => {
  const bookChapter = chapter('one', 'One');
  bookChapter.paragraphs.shift();
  const blocks = readingBlocks([bookChapter], chapters);
  assert.equal(blocks[0].paragraph.id, 'title:one');
  assert.equal(blocks[1].paragraph.text, 'One text');
});

function measured(block, heights) {
  return { block, units: heights.map((height, index) => ({ id: `${block.key}:${index}`, blockKey: block.key, role: index % 2 ? 'translation' : 'original', text: `${block.key} line ${index}`, height })) };
}

test('short bilingual paragraphs stay together and chapter starts get a new page', () => {
  const blocks = readingBlocks([chapter('one', 'One'), chapter('two', 'Two')], chapters);
  const pages = paginate([measured(blocks[0], [20]), measured(blocks[1], [25, 25]), measured(blocks[2], [20])], 60);
  assert.equal(pages.length, 3);
  assert.equal(pages[1].units.length, 2);
  assert.equal(pages[2].units[0].blockKey, blocks[2].key);
});

test('long paragraphs span pages with no lost or duplicated lines and no overflowing page', () => {
  const block = readingBlocks([chapter('one', 'One')], chapters)[1];
  const entry = measured(block, Array.from({ length: 101 }, () => 21));
  const pages = paginate([entry], 100);
  assert.equal(pages.length, 26);
  assert.deepEqual(pages.flatMap(page => page.units.map(unit => unit.id)), entry.units.map(unit => unit.id));
  assert.ok(pages.every(page => page.units.reduce((height, unit) => height + unit.height, 0) <= 100));
  assert.equal(new Set(pages.map(page => page.key)).size, pages.length);
});

test('page breaks trim only decorative spacing; invalid dimensions fail explicitly', () => {
  const block = readingBlocks([chapter('one', 'One')], chapters)[1];
  const entry = measured(block, [20, 20, 20]);
  entry.units[1].role = 'space';
  const pages = paginate([entry], 30);
  assert.deepEqual(pages.flatMap(page => page.units.filter(unit => unit.role !== 'space').map(unit => unit.id)), [entry.units[0].id, entry.units[2].id]);
  assert.throws(() => paginate([entry], 0), /高度无效/);
  assert.throws(() => paginate([entry], 10), /无法分页/);
});

test('measurement typography uses selected font, size and heading scale', () => {
  const block = readingBlocks([chapter('one', 'One')], chapters)[0];
  assert.equal(blockTextStyle(block, defaultSettings, 'original').fontSize, 32);
  assert.equal(blockTextStyle(block, { ...defaultSettings, font: 'sans' }, 'original').fontFamily, undefined);
  assert.equal(blockTextStyle(block, defaultSettings, 'translation').fontSize, 32);
});


test('translated body uses equal font size and line height in pagination', () => {
  const block = readingBlocks([chapter('one', 'One')], chapters)[1];
  for (const fontSize of [16, 20, 32]) {
    const settings = { ...defaultSettings, fontSize };
    const source = blockTextStyle(block, settings, 'original');
    const translated = blockTextStyle(block, settings, 'translation');
    assert.equal(translated.fontSize, source.fontSize);
    assert.equal(translated.lineHeight, source.lineHeight);
  }
});
