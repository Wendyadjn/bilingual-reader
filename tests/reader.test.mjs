import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultSettings, readingProgress, validateSettings } from '../src/reader/settings.ts';

test('reader settings defaults, bounds and invalid persisted values', () => {
  assert.deepEqual(validateSettings(null), defaultSettings);
  assert.deepEqual(validateSettings({ theme: 'other', fontSize: Infinity, lineHeight: 'large', bilingual: 'yes' }), defaultSettings);
  assert.deepEqual(validateSettings({ theme: 'dark', fontSize: 100, lineHeight: 0, bilingual: false }), { ...defaultSettings, theme: 'dark', fontSize: 32, lineHeight: 1.4, bilingual: false });
  assert.equal(validateSettings({ pageTurn: 'invalid', font: 'unknown' }).pageTurn, 'scroll');
  assert.equal(validateSettings({ pageTurn: 'slide', font: 'sans' }).font, 'sans');
  assert.equal(validateSettings({ pageTurn: 'slide' }).pageTurn, 'slide');
  assert.equal(validateSettings({ fontSize: -1, lineHeight: 5 }).fontSize, 16);
  assert.equal(validateSettings({ fontSize: -1, lineHeight: 5 }).lineHeight, 2.2);
});

test('retired page-turn mode falls back to scrolling without changing other preferences', () => {
  const previous = { theme: 'dark', fontSize: 24, lineHeight: 1.9, bilingual: false, font: 'sans', pageTurn: 'curl' };
  assert.deepEqual(validateSettings(previous), { ...previous, pageTurn: 'scroll' });
});

test('paragraph position produces bounded progress across chapters', () => {
  assert.equal(readingProgress(0, 2, 0, 5), 10);
  assert.equal(readingProgress(0, 2, 4, 5), 50);
  assert.equal(readingProgress(1, 2, 4, 5), 100);
  assert.equal(readingProgress(0, 0, 0, 0), 0);
  assert.equal(readingProgress(2, 2, 10, 5), 100);
});
