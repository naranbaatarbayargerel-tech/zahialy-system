const { fetchWhenAwake } = require('../services/renderWake');

function health(_req, res) {
  res.json({ status: "ok", service: "gateway" });
}

function serviceReady(serviceName, target) {
  return async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const response = await fetchWhenAwake(new URL('/health', target), { signal: AbortSignal.timeout(18000) });
      const body = response.ok ? await response.json() : null;
      if (body?.status === 'ok' && body.service === serviceName) return res.json(body);
    } catch { /* Fail visibly; do not report an unavailable upstream as ready. */ }
    return res.status(503).json({ message: 'Сервис асаж байна. Түр хүлээгээд дахин оролдоно уу.' });
  };
}

async function reservationReady(_req, res) {
  const { reservation } = require('../config/serviceUrls');
  res.setHeader('Cache-Control', 'no-store');
  try {
    const response = await fetchWhenAwake(new URL('/health', reservation), {
      signal: AbortSignal.timeout(55000),
    });
    const body = response.ok ? await response.json() : null;
    if (body?.status === 'ok' && body.service === 'reservation-service') {
      return res.json({ status: 'ok', service: 'reservation-service' });
    }
  } catch {
    // A sleeping or unavailable upstream must not be treated as ready.
  }
  return res.status(503).json({ message: 'Захиалгын сервер түр холбогдохгүй байна. Түр хүлээгээд дахин оролдоно уу.' });
}

module.exports = {
  health,
  reservationReady,
  serviceReady,
};
