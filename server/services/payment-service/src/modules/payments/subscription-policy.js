const MONTHLY_AMOUNT = 50000;
const PLAN_TYPE = 'monthly';

function addCalendarMonths(value, months = 1) {
  const date = new Date(value);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date;
}

function renewalPeriod(expiry, now = new Date()) {
  const current = expiry ? new Date(expiry) : null;
  const start = current && current > now ? current : now;
  return { periodStart: start, periodEnd: addCalendarMonths(start) };
}

function hasFullQpayPayment(result, expectedAmount) {
  const seen = new Set();
  const total = (Array.isArray(result.rows) ? result.rows : []).reduce((sum, row) => {
    if (String(row.payment_status).toUpperCase() !== 'PAID' ||
        String(row.payment_currency).toUpperCase() !== 'MNT' ||
        !row.payment_id || seen.has(row.payment_id)) return sum;
    seen.add(row.payment_id);
    const amount = Number(row.payment_amount);
    return Number.isFinite(amount) && amount > 0 ? sum + amount : sum;
  }, 0);
  return total >= Number(expectedAmount) && Number(result.paid_amount) >= Number(expectedAmount);
}

module.exports = { MONTHLY_AMOUNT, PLAN_TYPE, addCalendarMonths, renewalPeriod, hasFullQpayPayment };
