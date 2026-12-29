const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rangeStart, reservationTrend } = require('../services/reservation-service/src/modules/statistics/reservation-trend');

test('empty database produces seven zero days, not simulated reservations', () => {
  const now = new Date('2026-11-18T17:00:00Z');
  const trend = reservationTrend([], '7d', now);
  assert.equal(trend.length, 7);
  assert.equal(trend[0].date, '2026-11-13');
  assert.equal(trend[6].date, '2026-11-19');
  assert.ok(trend.every(day => day.reservations === 0));
  assert.equal(rangeStart('7d', now).toISOString(), '2026-11-12T16:00:00.000Z');
});

test('counts actual reservation dates at the Ulaanbaatar midnight boundary', () => {
  const trend = reservationTrend([
    { createdAt: '2026-11-18T15:59:59Z' },
    { createdAt: '2026-11-18T16:00:00Z' },
    { createdAt: '2026-11-18T16:01:00Z' },
  ], '30d', new Date('2026-11-18T17:00:00Z'));
  assert.equal(trend.length, 30);
  assert.equal(trend.at(-2).reservations, 1);
  assert.equal(trend.at(-1).reservations, 2);
  assert.equal(trend.reduce((sum, day) => sum + day.reservations, 0), 3);
});
