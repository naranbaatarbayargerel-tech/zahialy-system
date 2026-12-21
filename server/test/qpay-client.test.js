const { test } = require('node:test');
const assert = require('node:assert/strict');

test('QPay caches until Unix expiry and refreshes a rejected token once', async t => {
  const filename = require.resolve('../services/payment-service/src/utils/qpayClient');
  const previous = require.cache[filename];
  delete require.cache[filename];
  let now = 1800000000000;
  let tokenCalls = 0;
  let paymentCalls = 0;
  let rejectToken = false;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(global, 'fetch', async (url, options) => {
    if (url.endsWith('/v2/auth/token')) {
      tokenCalls++;
      return new Response(JSON.stringify({ access_token: `token-${tokenCalls}`, expires_in: now / 1000 + 120 }));
    }
    paymentCalls++;
    if (rejectToken) {
      rejectToken = false;
      return new Response(JSON.stringify({ message: 'Token invalidated' }), { status: 403 });
    }
    assert.equal(options.headers.Authorization, `Bearer token-${tokenCalls}`);
    return new Response(JSON.stringify({ paid_amount: 0, rows: [] }));
  });
  try {
    const client = require(filename);
    await Promise.all([client.checkPayment('invoice'), client.checkPayment('invoice')]);
    assert.equal(tokenCalls, 1);
    now += 61000;
    await client.checkPayment('invoice');
    assert.equal(tokenCalls, 2);
    rejectToken = true;
    await client.checkPayment('invoice');
    assert.equal(tokenCalls, 3);
    assert.equal(paymentCalls, 5);
  } finally {
    if (previous) require.cache[filename] = previous;
    else delete require.cache[filename];
  }
});
