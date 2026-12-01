import assert from 'node:assert/strict';
import test from 'node:test';
import { translationRequests } from '../src/translation/requests.ts';

test('rapid off/on waits for the native session and starts only the latest book', async () => {
  let release;
  let cancellations = 0;
  const requests = translationRequests(() => cancellations++);
  const started = [];
  const first = requests.start(() => { started.push('first'); return new Promise(resolve => { release = resolve; }); });
  requests.cancel();
  const stale = requests.start(async () => { started.push('stale'); });
  const latest = requests.start(async () => { started.push('latest'); });
  assert.deepEqual(started, ['first']);
  release();
  await Promise.all([first, stale, latest]);
  assert.deepEqual(started, ['first', 'latest']);
  assert.ok(cancellations > 0);
});

test('turning off cancels waiting work without restarting after the old session finishes', async () => {
  let release;
  const requests = translationRequests(() => {});
  const first = requests.start(() => new Promise(resolve => { release = resolve; }));
  const waiting = requests.start(async () => assert.fail('Disabled translation must stay stopped'));
  requests.cancel();
  release();
  await Promise.all([first, waiting]);
  let resumed = false;
  await requests.start(async () => { resumed = true; });
  assert.equal(resumed, true);
});
