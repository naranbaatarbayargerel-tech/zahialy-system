require('../../utils/loadEnv');
const prisma = require('../../utils/prisma');
const httpError = require('../../utils/httpError');
const qpayClient = require('../../utils/qpayClient');
const { MONTHLY_AMOUNT, PLAN_TYPE, renewalPeriod, hasFullQpayPayment } = require('./subscription-policy');

function paymentId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw httpError(400, 'Invalid payment ID.');
  return id;
}

function callbackUrl(id) {
  let url;
  try { url = new URL(process.env.QPAY_CALLBACK_URL); } catch {
    throw httpError(503, 'QPay callback URL is not configured.');
  }
  if (url.protocol !== 'https:') throw httpError(503, 'QPay callback URL must use HTTPS.');
  url.searchParams.set('paymentId', String(id));
  return url.toString();
}

async function createQpayInvoice({ organizationId }) {
  const id = Number(organizationId);
  if (!Number.isSafeInteger(id) || id < 1) throw httpError(400, 'Invalid organization ID.');
  if (!qpayClient.qpayConfigured()) throw httpError(503, 'QPay төлбөрийн тохиргоо бэлэн болоогүй байна.');
  callbackUrl(0);
  const organization = await prisma.organization.findUnique({ where: { id } });
  if (!organization) throw httpError(404, 'Organization not found.');
  const payment = await prisma.payment.create({
    data: {
      organizationId: id, planType: PLAN_TYPE, amount: MONTHLY_AMOUNT,
      currency: 'mnt', paymentMethod: 'qpay', paymentStatus: 'pending',
      ...renewalPeriod(organization.subscriptionExpiry),
    },
  });
  try {
    const invoice = await qpayClient.createInvoice({
      senderInvoiceNo: `sub-${payment.id}`,
      description: `${organization.name}: 1 сарын эрх — 50,000 MNT`,
      amount: MONTHLY_AMOUNT, callbackUrl: callbackUrl(payment.id),
    });
    if (!invoice.invoice_id || !invoice.qr_image) throw new Error('Incomplete QPay invoice response.');
    const updated = await prisma.payment.update({
      where: { id: payment.id }, data: { qpayInvoiceId: invoice.invoice_id },
    });
    return {
      payment: updated, mode: 'live', invoiceId: invoice.invoice_id,
      qrText: invoice.qr_text, qrImage: invoice.qr_image,
      shortUrl: invoice.qPay_shortUrl, urls: invoice.urls,
    };
  } catch (error) {
    console.error('[qpay] invoice creation failed:', error.message);
    await prisma.payment.update({
      where: { id: payment.id },
      data: { paymentStatus: 'failed', failureReason: 'QPay invoice creation failed.' },
    });
    throw httpError(502, 'QPay нэхэмжлэл үүсгэж чадсангүй. Дахин оролдоно уу.');
  }
}

// Row locks serialize callbacks/polling and separate payments for one organization.
async function activateVerifiedPayment(id) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM subscriptions WHERE id = ${id} FOR UPDATE`;
    const payment = await tx.payment.findUnique({ where: { id } });
    if (!payment) throw httpError(404, 'Payment not found.');
    if (payment.paymentStatus === 'success') return payment;
    if (payment.paymentStatus !== 'pending') throw httpError(409, 'Payment is not pending.');
    await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${payment.organizationId} FOR UPDATE`;
    const org = await tx.organization.findUnique({ where: { id: payment.organizationId } });
    const period = renewalPeriod(org.subscriptionExpiry);
    const updated = await tx.payment.update({
      where: { id }, data: { paymentStatus: 'success', paidAt: new Date(), failureReason: null, ...period },
    });
    await tx.organization.update({ where: { id: org.id }, data: {
      subscriptionStatus: 'active', subscriptionExpiry: period.periodEnd, isApproved: true,
    } });
    return updated;
  });
}

async function checkQpayPayment(value, { organizationId } = {}) {
  const id = paymentId(value);
  const payment = await prisma.payment.findUnique({ where: { id } });
  if (!payment || payment.paymentMethod !== 'qpay') throw httpError(404, 'QPay payment not found.');
  if (organizationId != null && payment.organizationId !== Number(organizationId)) {
    throw httpError(403, 'This payment belongs to another organization.');
  }
  if (payment.paymentStatus !== 'pending') return { payment, status: payment.paymentStatus };
  if (!qpayClient.qpayConfigured()) throw httpError(503, 'QPay is not configured.');
  if (!payment.qpayInvoiceId) return { payment, status: 'pending' };
  const result = await qpayClient.checkPayment(payment.qpayInvoiceId);
  if (!hasFullQpayPayment(result, payment.amount)) return { payment, status: 'pending' };
  return { payment: await activateVerifiedPayment(id), status: 'success' };
}

async function handleQpayWebhook(query = {}) {
  // Only our callback invoice mapping is used. Claimed status is never trusted.
  if (query.paymentId) await checkQpayPayment(query.paymentId);
  return { received: true };
}

module.exports = { createQpayInvoice, checkQpayPayment, handleQpayWebhook };
