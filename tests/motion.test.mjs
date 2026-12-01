import assert from 'node:assert/strict';
import test from 'node:test';
import { dismissesSheet } from '../src/reader/motion.ts';

test('sheet dismisses for deliberate distance or a downward flick, not a short tap or upward scroll', () => {
  assert.equal(dismissesSheet(151, 0, 600), true);
  assert.equal(dismissesSheet(30, 1000, 600), true);
  assert.equal(dismissesSheet(20, 1600, 600), false);
  assert.equal(dismissesSheet(90, 100, 600), false);
  assert.equal(dismissesSheet(-80, -1000, 600), false);
});
