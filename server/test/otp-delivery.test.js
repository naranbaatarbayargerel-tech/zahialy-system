const { test } = require('node:test');
const assert = require('node:assert/strict');

test('OTP is returned only through real email; delivery failure removes the undelivered code', async t => {
  const root = '../services/reservation-service/src/';
  const paths = ['modules/reservations/reservation.service', 'utils/prisma', 'utils/sendEmail', 'utils/genrateOtp', 'socket']
    .map(name => require.resolve(root + name));
  const saved = paths.map(path => require.cache[path]);
  const previousIncludeCode = process.env.OTP_INCLUDE_CODE;
  process.env.OTP_INCLUDE_CODE = 'true';
  let failDelivery = false;
  let removed = 0;
  let delivered = 0;
  const mock = (path, exports) => { require.cache[path] = { id: path, filename: path, loaded: true, exports }; };
  mock(paths[1], {
    reservation: { findUnique: async () => ({ id: 1, guestEmail: 'guest@example.com' }) },
    verificationCode: {
      create: async ({ data }) => ({ id: 5, ...data }),
      delete: async ({ where }) => { assert.equal(where.id, 5); removed++; },
    },
  });
  mock(paths[2], async message => {
    assert.equal(message.to, 'guest@example.com');
    assert.ok(message.text.includes('123456'));
    if (failDelivery) throw Object.assign(new Error('provider unavailable'), { statusCode: 502 });
    delivered++;
  });
  mock(paths[3], () => '123456');
  mock(paths[4], { emitToOrganization: () => {} });
  delete require.cache[paths[0]];
  t.mock.method(console, 'error', () => {});
  try {
    const { sendReservationOtp } = require(paths[0]);
    const result = await sendReservationOtp({ email: ' Guest@example.com ', reservationId: 1 });
    assert.equal(result.deliveryMode, 'email');
    assert.equal(delivered, 1);
    assert.equal(Object.hasOwn(result, 'devCode'), false);
    assert.equal(Object.hasOwn(result, 'code'), false);
    assert.equal(removed, 0);
    failDelivery = true;
    // More failures than the send limit: our own outage must not turn into a 429.
    for (let i = 0; i < 7; i++) {
      await assert.rejects(sendReservationOtp({ email: 'guest@example.com', reservationId: 1 }), { statusCode: 503 });
    }
    assert.equal(removed, 7);
    assert.equal(delivered, 1);
  } finally {
    paths.forEach((path, i) => { if (saved[i]) require.cache[path] = saved[i]; else delete require.cache[path]; });
    if (previousIncludeCode === undefined) delete process.env.OTP_INCLUDE_CODE;
    else process.env.OTP_INCLUDE_CODE = previousIncludeCode;
  }
});
