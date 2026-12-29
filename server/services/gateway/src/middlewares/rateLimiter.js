// A single real page load fans out several parallel API calls (nearby
// organizations, org detail + tables + menu on marker preview, etc.), and a
// person routinely has more than one browser tab open against the same
// public IP (doubly so behind mobile-carrier/office NAT, where many
// unrelated people share one IP). A 1-second window with a 100-request
// ceiling and a 30-minute block turned normal bursts into false-positive
// lockouts. This window/ceiling/block combo is deliberately generous -
// it exists to stop scripted abuse, not ordinary multi-tab browsing.
const WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60 * 1000);
const MAX_REQUESTS = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 300);
const BLOCK_MS = Number(process.env.RATE_LIMIT_BLOCK_MS || 2 * 60 * 1000);
const EXEMPT_PATHS = new Set(["/health"]);

const visitors = new Map();

function getClientKey(req) {
  const forwardedFor = req.headers["x-forwarded-for"];
  if (typeof forwardedFor === "string" && forwardedFor.trim()) {
    return forwardedFor.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

// X-Forwarded-For can be forged by the caller, so it must not be the only limit.
// Behind Render, Cloudflare overwrites CF-Connecting-IP with the address that
// really connected. That is Vercel for proxied traffic, shared by many users,
// hence the much higher ceiling.
const PEER_MAX_REQUESTS = Number(process.env.RATE_LIMIT_PEER_MAX_REQUESTS || 3000);

function getPeerKey(req) {
  const cloudflareIp = process.env.RENDER && req.headers["cf-connecting-ip"];
  return `peer:${cloudflareIp || req.socket?.remoteAddress || "unknown"}`;
}

// Returns how long the key stays blocked, or 0 when the request may pass.
function retryAfterMs(key, max, now) {
  const record = visitors.get(key) || {
    count: 0,
    windowStart: now,
    blockedUntil: 0,
  };

  if (record.blockedUntil > now) {
    return record.blockedUntil - now;
  }

  if (now - record.windowStart > WINDOW_MS) {
    record.count = 0;
    record.windowStart = now;
  }

  record.count += 1;
  visitors.set(key, record);

  if (record.count > max) {
    record.blockedUntil = now + BLOCK_MS;
    return BLOCK_MS;
  }

  return 0;
}

function rateLimiter(req, res, next) {
  if (EXEMPT_PATHS.has(req.path)) {
    return next();
  }

  const now = Date.now();
  // The peer is checked first, so forged addresses cannot fill the map.
  const waitMs = retryAfterMs(getPeerKey(req), PEER_MAX_REQUESTS, now)
    || retryAfterMs(getClientKey(req), MAX_REQUESTS, now);

  if (waitMs) {
    const retryAfterSeconds = Math.ceil(waitMs / 1000);
    res.setHeader("Retry-After", String(retryAfterSeconds));
    return res.status(429).json({
      message: `Хэт олон хүсэлт илгээсэн байна. ${retryAfterSeconds} секундийн дараа дахин оролдоно уу.`,
    });
  }

  return next();
}

setInterval(() => {
  const now = Date.now();
  for (const [key, record] of visitors.entries()) {
    if (record.blockedUntil <= now && now - record.windowStart > BLOCK_MS) {
      visitors.delete(key);
    }
  }
}, Math.max(BLOCK_MS, 60 * 1000)).unref();

module.exports = rateLimiter;
