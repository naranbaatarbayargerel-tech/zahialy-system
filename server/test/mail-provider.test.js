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

test('a Resend key without a usable sender does not block Brevo', async t => {
  const names = ['RESEND_API_KEY', 'BREVO_API_KEY', 'SENDGRID_API_KEY', 'EMAIL_FROM', 'SMTP_USER', 'SMTP_PASS'];
  const saved = Object.fromEntries(names.map(name => [name, process.env[name]]));
  t.after(() => names.forEach(name => (saved[name] === undefined ? delete process.env[name] : (process.env[name] = saved[name]))));
  names.forEach(name => delete process.env[name]);
  Object.assign(process.env, { RESEND_API_KEY: 'old', BREVO_API_KEY: 'key', EMAIL_FROM: 'owner@gmail.com' });
  const hosts = [];
  t.mock.method(global, 'fetch', async url => {
    hosts.push(new URL(url).host);
    return Response.json({ id: '1' });
  });
  const send = require('../services/reservation-service/src/utils/sendEmail');
  const mail = { to: 'guest@example.com', subject: 's', text: 't' };
  await send(mail);
  process.env.EMAIL_FROM = 'noreply@example.mn';
  await send(mail);
  assert.deepEqual(hosts, ['api.brevo.com', 'api.resend.com']);
  delete process.env.BREVO_API_KEY;
  process.env.EMAIL_FROM = 'owner@gmail.com';
  await assert.rejects(send(mail), { statusCode: 503 });
});
