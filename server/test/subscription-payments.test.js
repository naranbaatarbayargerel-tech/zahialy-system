const { test } = require('node:test');
const assert = require('node:assert/strict');
const { addCalendarMonths, renewalPeriod, hasFullQpayPayment } = require('../services/payment-service/src/modules/payments/subscription-policy');
const { requireBookingAccess } = require('../services/reservation-service/src/utils/subscription');

test('calendar month renewal clamps month end and preserves prepaid time', () => {
  assert.equal(addCalendarMonths('2027-01-31T10:30:00Z').toISOString(), '2027-02-28T10:30:00.000Z');
  assert.equal(addCalendarMonths('2028-01-31T10:30:00Z').toISOString(), '2028-02-29T10:30:00.000Z');
  const now = new Date('2026-12-21T10:00:00Z');
  assert.equal(renewalPeriod('2027-06-21T10:00:00Z', now).periodEnd.toISOString(), '2027-07-21T10:00:00.000Z');
  assert.equal(renewalPeriod('2026-11-01T10:00:00Z', now).periodEnd.toISOString(), '2027-01-21T10:00:00.000Z');
});

const paid = (id, amount = '50000', currency = 'MNT') => ({
  payment_id: id, payment_status: 'PAID', payment_amount: amount, payment_currency: currency,
});

test('QPay proof rejects partial, wrong currency, duplicate and unconfirmed payments', () => {
  assert.equal(hasFullQpayPayment({ paid_amount: 50000, rows: [paid('a')] }, 50000), true);
  assert.equal(hasFullQpayPayment({ paid_amount: 50000, rows: [paid('a', '100')] }, 50000), false);
  assert.equal(hasFullQpayPayment({ paid_amount: 50000, rows: [paid('a', '50000', 'USD')] }, 50000), false);
  assert.equal(hasFullQpayPayment({ paid_amount: 50000, rows: [paid('a', '25000'), paid('a', '25000')] }, 50000), false);
  assert.equal(hasFullQpayPayment({ paid_amount: 50000, rows: [{ ...paid('a'), payment_status: 'PENDING' }] }, 50000), false);
  assert.equal(hasFullQpayPayment({ paid_amount: 50000, rows: [paid('a', '25000'), paid('b', '25000')] }, 50000), true);
});

test('booking access closes immediately at expiry without waiting for cron', async () => {
  const organization = { id: 34, isApproved: true, subscriptionStatus: 'active', subscriptionExpiry: new Date(Date.now() + 60000) };
  const tx = { $queryRaw: async () => [], organization: { findUnique: async () => organization } };
  assert.equal(await requireBookingAccess(tx, 34), organization);
  organization.subscriptionExpiry = new Date(Date.now() - 1);
  await assert.rejects(requireBookingAccess(tx, 34), { statusCode: 402 });
  organization.subscriptionExpiry = null;
  await assert.rejects(requireBookingAccess(tx, 34), { statusCode: 402 });
  organization.subscriptionExpiry = new Date(Date.now() + 60000);
  organization.isApproved = false;
  await assert.rejects(requireBookingAccess(tx, 34), { statusCode: 402 });
});

test('invoice price is fixed; only verified QPay payment activates once under concurrent callbacks', async () => {
  const root = '../services/payment-service/src/';
  const servicePath = require.resolve(root + 'modules/payments/payment.service');
  const prismaPath = require.resolve(root + 'utils/prisma');
  const qpayPath = require.resolve(root + 'utils/qpayClient');
  const envPath = require.resolve(root + 'utils/loadEnv');
  const paths = [servicePath, prismaPath, qpayPath, envPath];
  const previous = paths.map(path => require.cache[path]);
  const previousCallback = process.env.QPAY_CALLBACK_URL;
  let configured = true;
  let proof = { paid_amount: 0, rows: [] };
  const org = { id: 34, name: 'gate6', subscriptionExpiry: new Date('2027-06-21T00:00:00Z'), subscriptionStatus: 'active' };
  const payments = new Map();
  let invoiceRequest;
  let activations = 0;
  let queue = Promise.resolve();
  const db = {
    $queryRaw: async () => [],
    organization: {
      findUnique: async () => ({ ...org }),
      update: async ({ data }) => { activations++; Object.assign(org, data); return { ...org }; },
    },
    payment: {
      create: async ({ data }) => { const row = { ...data, id: payments.size + 1 }; payments.set(row.id, row); return { ...row }; },
      findUnique: async ({ where }) => payments.has(where.id) ? { ...payments.get(where.id) } : null,
      update: async ({ where, data }) => { Object.assign(payments.get(where.id), data); return { ...payments.get(where.id) }; },
    },
    $transaction: fn => {
      const result = queue.then(() => fn(db));
      queue = result.catch(() => {});
      return result;
    },
  };
  const mock = (path, exports) => { require.cache[path] = { id: path, filename: path, loaded: true, exports }; };
  mock(prismaPath, db);
  mock(envPath, {});
  mock(qpayPath, {
    qpayConfigured: () => configured,
    createInvoice: async request => { invoiceRequest = request; return { invoice_id: 'invoice-1', qr_image: 'image' }; },
    checkPayment: async id => { assert.equal(id, 'invoice-1'); return proof; },
  });
  delete require.cache[servicePath];
  process.env.QPAY_CALLBACK_URL = 'https://zahialy-payment-service.onrender.com/payments/webhook/qpay';
  try {
    const service = require(servicePath);
    configured = false;
    await assert.rejects(service.createQpayInvoice({ organizationId: 34 }), { statusCode: 503 });
    assert.equal(payments.size, 0);
    await service.handleQpayWebhook({}, { paymentId: 1, status: 'paid' });
    assert.equal(activations, 0);
    configured = true;
    const invoice = await service.createQpayInvoice({ organizationId: 34, amount: 1, periodDays: 365, planType: 'fake' });
    assert.equal(invoice.payment.amount, 50000);
    assert.equal(invoice.payment.planType, 'monthly');
    assert.equal(invoiceRequest.amount, 50000);
    assert.equal(new URL(invoiceRequest.callbackUrl).searchParams.get('paymentId'), '1');
    await assert.rejects(service.checkQpayPayment(1, { organizationId: 99 }), { statusCode: 403 });
    await service.handleQpayWebhook({ paymentId: '1' }, { status: 'paid' });
    assert.equal(activations, 0);
    proof = { paid_amount: 50000, rows: [paid('qpay-1')] };
    await Promise.all([service.handleQpayWebhook({ paymentId: '1' }), service.checkQpayPayment(1, { organizationId: 34 })]);
    assert.equal(activations, 1);
    assert.equal(org.subscriptionExpiry.toISOString(), '2027-07-21T00:00:00.000Z');
    await service.handleQpayWebhook({ paymentId: '1' });
    assert.equal(activations, 1);
    assert.equal(payments.get(1).paymentStatus, 'success');
  } finally {
    paths.forEach((path, i) => { if (previous[i]) require.cache[path] = previous[i]; else delete require.cache[path]; });
    if (previousCallback === undefined) delete process.env.QPAY_CALLBACK_URL;
    else process.env.QPAY_CALLBACK_URL = previousCallback;
  }
});
