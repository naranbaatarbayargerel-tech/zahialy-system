const { test } = require('node:test');
const assert = require('node:assert/strict');
const emailFailure = require('../services/reservation-service/src/utils/emailFailure');
const errorHandler = require('../services/reservation-service/src/middlewares/errorHandler.middleware');

function respond(error) {
  const res = { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; } };
  errorHandler(error, { method: 'POST', originalUrl: '/reservations/send-otp' }, res);
  return res;
}

test('email failures reach the response as a safe reason, never the raw provider error', t => {
  t.mock.method(console, 'error', () => {});
  const cases = [
    [{ code: 'EAUTH' }, 'EMAIL_AUTH_FAILED'],
    [{ code: 'ETIMEDOUT' }, 'EMAIL_CONNECTION_FAILED'],
    [{ name: 'TimeoutError', code: 23 }, 'EMAIL_CONNECTION_FAILED'],
    [{ statusCode: 502, providerStatus: 401 }, 'EMAIL_AUTH_FAILED'],
    [{ statusCode: 502, providerStatus: 429 }, 'EMAIL_PROVIDER_LIMIT'],
    [{ statusCode: 502, providerStatus: 400 }, 'EMAIL_REJECTED'],
    [{ statusCode: 503 }, 'EMAIL_NOT_CONFIGURED'],
    [{}, 'EMAIL_DELIVERY_FAILED'],
  ];
  for (const [fields, code] of cases) {
    const res = respond(emailFailure(Object.assign(new Error('535 secret-key user@example.com'), fields)));
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.code, code);
    assert.ok(res.body.message.includes(code));
    assert.doesNotMatch(JSON.stringify(res.body), /secret-key|user@example/);
  }
});

test('other server errors stay hidden', t => {
  t.mock.method(console, 'error', () => {});
  const res = respond(Object.assign(new Error('password=abc'), { code: 'P1001' }));
  assert.equal(res.statusCode, 500);
  assert.deepEqual(Object.keys(res.body), ['message']);
  assert.doesNotMatch(res.body.message, /abc/);
});
