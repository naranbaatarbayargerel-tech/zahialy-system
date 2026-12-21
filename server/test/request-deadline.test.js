const { test } = require('node:test');
const assert = require('node:assert/strict');

test('client deadline ends stalled fetch and body parsing instead of leaving loading pending', async () => {
  const { withRequestDeadline } = await import('../../client/src/utils/requestDeadline.js');
  let signal;
  await assert.rejects(withRequestDeadline(value => {
    signal = value;
    return new Promise(() => {});
  }, 10), { name: 'TimeoutError' });
  assert.equal(signal.aborted, true);
  await assert.rejects(withRequestDeadline(async () => {
    await Promise.resolve({ status: 200 });
    return new Promise(() => {});
  }, 10), { name: 'TimeoutError' });
  assert.equal(await withRequestDeadline(async () => 'ok', 1000), 'ok');
});

test('client deadline honors caller cancellation', async () => {
  const { withRequestDeadline } = await import('../../client/src/utils/requestDeadline.js');
  const controller = new AbortController();
  const result = withRequestDeadline(() => new Promise(() => {}), 1000, controller.signal);
  controller.abort(new DOMException('Cancelled', 'AbortError'));
  await assert.rejects(result, { name: 'AbortError' });
});
