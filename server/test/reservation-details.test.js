const { test } = require('node:test');
const assert = require('node:assert/strict');

test('owner reservation detail includes contacts and is scoped to the owner organization', async () => {
  const root = '../services/reservation-service/src/';
  const paths = ['modules/reservations/reservation.service', 'utils/prisma', 'utils/sendEmail', 'socket'].map(name => require.resolve(root + name));
  const previous = paths.map(path => require.cache[path]);
  const guest = { id: 901, guestName: 'Test Guest', guestPhone: '99112233', guestEmail: 'guest@example.com', table: { tableNumber: 'T1' } };
  let queries = 0;
  const mock = (path, exports) => { require.cache[path] = { id: path, filename: path, loaded: true, exports }; };
  mock(paths[1], { reservation: { findFirst: async query => {
    queries++;
    assert.deepEqual(query.include, { table: true });
    return query.where.organizationId === 36 && query.where.id === 901 ? guest : null;
  } } });
  mock(paths[2], async () => {});
  mock(paths[3], { emitToOrganization: () => {} });
  delete require.cache[paths[0]];
  try {
    const { getOwnerReservation } = require(paths[0]);
    assert.equal(await getOwnerReservation(36, '901'), guest);
    await assert.rejects(getOwnerReservation(35, '901'), { statusCode: 404 });
    await assert.rejects(getOwnerReservation(36, '-1'), { statusCode: 400 });
    await assert.rejects(getOwnerReservation(36, 'not-an-id'), { statusCode: 400 });
    assert.equal(queries, 2);
  } finally {
    paths.forEach((path, i) => { if (previous[i]) require.cache[path] = previous[i]; else delete require.cache[path]; });
  }
});
