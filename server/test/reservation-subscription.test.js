const { test } = require('node:test');
const assert = require('node:assert/strict');

test('expired organization cannot create, confirm OTP or accept an owner reservation', async () => {
  const root = '../services/reservation-service/src/';
  const servicePath = require.resolve(root + 'modules/reservations/reservation.service');
  const prismaPath = require.resolve(root + 'utils/prisma');
  const socketPath = require.resolve(root + 'socket');
  const emailPath = require.resolve(root + 'utils/sendEmail');
  const paths = [servicePath, prismaPath, socketPath, emailPath];
  const saved = paths.map(path => require.cache[path]);
  let events = 0;
  let writes = 0;
  const reservation = { id: 1, organizationId: 34, tableId: 1, status: 'pending' };
  const tx = {
    $queryRaw: async () => [],
    organization: { findUnique: async () => ({ id: 34, isApproved: true, subscriptionStatus: 'active', subscriptionExpiry: new Date(0) }) },
    verificationCode: { findFirst: async () => ({ id: 1, isUsed: false }), update: async () => { writes++; } },
    reservation: { findUnique: async () => reservation, create: async () => { writes++; }, update: async () => { writes++; } },
  };
  const mock = (path, exports) => { require.cache[path] = { id: path, filename: path, loaded: true, exports }; };
  mock(prismaPath, { $transaction: callback => callback(tx) });
  mock(socketPath, { emitToOrganization: () => { events++; } });
  mock(emailPath, async () => {});
  delete require.cache[servicePath];
  try {
    const service = require(servicePath);
    await assert.rejects(service.createReservation({ organizationId: 34, tableId: 1, guestName: 'Test', guestPhone: '99112233',
      guestEmail: 'test@example.com', reservationDate: '2027-01-01', startTime: '15:00', guestCount: 2 }), { statusCode: 402 });
    await assert.rejects(service.verifyReservationOtp({ email: 'test@example.com', code: '123456', reservationId: 1 }), { statusCode: 402 });
    await assert.rejects(service.updateOwnerReservationStatus({ organizationId: 34, reservationId: 1, status: 'confirmed' }), { statusCode: 402 });
    assert.equal(writes, 0);
    assert.equal(events, 0);
  } finally {
    paths.forEach((path, i) => { if (saved[i]) require.cache[path] = saved[i]; else delete require.cache[path]; });
  }
});
