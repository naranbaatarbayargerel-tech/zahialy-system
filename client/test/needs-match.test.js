import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchForNeed, suggestForNeed } from '../src/utils/needsMatch.js';

const base = {
  name: 'Шинэ газар', description: '', openingTime: '10:00', closingTime: '22:00', distanceMeters: 4000,
  availableTableCount: 5, vipTableCount: 0, maxCapacity: 4, menuCategories: ['Food'],
};
const top = (orgs, need) => suggestForNeed(orgs, need)[0]?.id;

test('each need ranks places by their own data, not by a list of names', () => {
  const orgs = [
    { ...base, id: 'vip', vipTableCount: 4, distanceMeters: 200 },
    { ...base, id: 'terrace', description: 'Террастай', closingTime: '02:00', menuCategories: ['Dessert'] },
    { ...base, id: 'big', maxCapacity: 12, description: 'Гэр бүлийн ресторан' },
    { ...base, id: 'bar', description: 'Social bar', closingTime: '03:00', menuCategories: ['Beer'], maxCapacity: 8 },
  ];
  assert.deepEqual(['business', 'romantic', 'family', 'friends'].map(need => top(orgs, need)), ['vip', 'terrace', 'big', 'bar']);
});

test('changing the data changes the suggestion, and full places drop below free ones', () => {
  const full = { ...base, id: 'full', vipTableCount: 5, distanceMeters: 0, availableTableCount: 0 };
  const free = { ...base, id: 'free', vipTableCount: 3, distanceMeters: 1000 };
  assert.equal(top([full, free], 'business'), 'free');
  assert.equal(top([{ ...full, availableTableCount: 6 }, free], 'business'), 'full');
});

test('missing fields are ignored instead of counting against a place', () => {
  const { maxCapacity: _c, menuCategories: _m, ...old } = { ...base, description: 'restaurant' };
  const match = matchForNeed(old, 'family');
  assert.equal(match.percent, 100);
  assert.ok(match.reasons.every(reason => !reason.includes('undefined')));
});
