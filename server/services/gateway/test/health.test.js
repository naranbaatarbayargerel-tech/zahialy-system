const { test } = require('node:test');
const assert = require('node:assert/strict');
const { reservationReady, serviceReady } = require('../src/controllers/health.controller');

function response() {
  return { statusCode: 200, headers: {}, setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}

test('reservation readiness requires the upstream reservation service to be healthy', async t => {
  t.mock.method(global, 'fetch', async () => new Response(JSON.stringify({ status: 'ok', service: 'reservation-service' }), { status: 200 }));
  const res = response();
  await reservationReady({}, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.service, 'reservation-service');
  assert.equal(res.headers['Cache-Control'], 'no-store');
});

test('unavailable upstream returns a useful 503 without forwarding an HTML error page', async t => {
  t.mock.method(global, 'fetch', async () => new Response('<html>502</html>', { status: 502 }));
  const res = response();
  await reservationReady({}, res);
  assert.equal(res.statusCode, 503);
  assert.equal(typeof res.body.message, 'string');
  assert.ok(!res.body.message.includes('<html>'));
});

test('registration warmup verifies the auth upstream and refuses the wrong service', async t => {
  t.mock.method(global, 'fetch', async url => {
    assert.equal(String(url), 'https://zahialy-auth-service.onrender.com/health');
    return new Response(JSON.stringify({ status: 'ok', service: 'auth-service' }));
  });
  const check = serviceReady('auth-service', 'https://zahialy-auth-service.onrender.com');
  const ok = response();
  await check({}, ok);
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.headers['Cache-Control'], 'no-store');
  global.fetch = async () => new Response(JSON.stringify({ status: 'ok', service: 'gateway' }));
  const wrong = response();
  await check({}, wrong);
  assert.equal(wrong.statusCode, 503);
});

test('reservation readiness waits for a sleeping Render service instead of failing the booking', async t => {
  let calls = 0;
  t.mock.method(global, 'fetch', async () => {
    calls += 1;
    return calls === 1
      ? new Response('Too Many Requests', { status: 429, headers: { 'x-render-routing': 'hibernate-rate-limited' } })
      : new Response(JSON.stringify({ status: 'ok', service: 'reservation-service' }));
  });
  const res = response();
  await reservationReady({}, res);
  assert.equal(res.statusCode, 200);
  assert.equal(calls, 3); // rejected, shared wake-up poll, then the real answer
});
