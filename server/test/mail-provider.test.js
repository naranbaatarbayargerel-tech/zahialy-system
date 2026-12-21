const { test } = require('node:test');
const assert = require('node:assert/strict');

test('Brevo uses HTTPS with a deadline and does not fall back to SMTP on rejection', async t => {
  const names = ['BREVO_API_KEY', 'RESEND_API_KEY', 'SENDGRID_API_KEY', 'EMAIL_FROM'];
  const previous = names.map(name => process.env[name]);
  process.env.BREVO_API_KEY = 'test-key';
  process.env.EMAIL_FROM = 'sender@example.com';
  delete process.env.RESEND_API_KEY;
  delete process.env.SENDGRID_API_KEY;
  let rejected = false;
  let requests = 0;
  t.mock.method(global, 'fetch', async (url, options) => {
    requests++;
    assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(options.headers['api-key'], 'test-key');
    assert.ok(options.signal instanceof AbortSignal);
    const body = JSON.parse(options.body);
    assert.equal(body.sender.email, 'sender@example.com');
    assert.equal(body.to[0].email, 'guest@example.com');
    return new Response(JSON.stringify(rejected ? { code: 'unauthorized' } : { messageId: 'test-message' }), { status: rejected ? 401 : 201 });
  });
  try {
    const sendEmail = require('../services/reservation-service/src/utils/sendEmail');
    const message = { to: 'guest@example.com', subject: 'Test', text: 'Test message' };
    assert.equal((await sendEmail(message)).messageId, 'test-message');
    rejected = true;
    await assert.rejects(sendEmail(message), { statusCode: 502 });
    assert.equal(requests, 2);
  } finally {
    names.forEach((name, i) => { if (previous[i] === undefined) delete process.env[name]; else process.env[name] = previous[i]; });
  }
});
