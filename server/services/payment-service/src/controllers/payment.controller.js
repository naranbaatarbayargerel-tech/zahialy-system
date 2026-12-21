const paymentService = require("../modules/payments/payment.service");
const subscriptionRepository = require("../repositories/subscription.repository");

function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

async function createQpayInvoice(req, res) {
  const data = await paymentService.createQpayInvoice({
    organizationId: req.user.organizationId,
  });
  res.status(201).json({ data });
}

async function qpayWebhook(req, res) {
  const data = await paymentService.handleQpayWebhook(req.query, req.body || {});
  res.json(data);
}

async function checkQpayStatus(req, res) {
  const data = await paymentService.checkQpayPayment(req.params.id, {
    organizationId: req.user.organizationId,
  });
  res.json({ data });
}

async function ownerSubscription(req, res) {
  const data = await subscriptionRepository.findOwnerSubscription(req.user.organizationId);
  res.json({ data });
}

module.exports = {
  createQpayInvoice: asyncHandler(createQpayInvoice),
  qpayWebhook: asyncHandler(qpayWebhook),
  checkQpayStatus: asyncHandler(checkQpayStatus),
  ownerSubscription: asyncHandler(ownerSubscription),
};
