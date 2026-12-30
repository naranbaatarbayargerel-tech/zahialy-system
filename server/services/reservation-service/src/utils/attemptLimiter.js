const httpError = require("./httpError");

// Counts attempts per account or reservation, so changing IP address does not
// help an attacker. In memory: counters are per instance and reset on restart.
function createAttemptLimiter({ max, windowMs, maxKeys = 10_000 }) {
  const attempts = new Map();

  function consume(key) {
    const now = Date.now();
    let record = attempts.get(key);

    if (!record || record.resetAt <= now) {
      attempts.delete(key);
      while (attempts.size >= maxKeys) attempts.delete(attempts.keys().next().value);
      record = { count: 0, resetAt: now + windowMs };
      attempts.set(key, record);
    }

    if (record.count >= max) {
      const minutes = Math.ceil((record.resetAt - now) / 60_000);
      throw httpError(429, `Хэт олон оролдлого хийлээ. ${minutes} минутын дараа дахин оролдоно уу.`);
    }

    record.count += 1;
  }

  // Gives an attempt back when the failure was ours, not the caller's.
  function refund(key) {
    const record = attempts.get(key);
    if (record?.count > 0) record.count -= 1;
  }

  function reset(key) {
    attempts.delete(key);
  }

  return { consume, refund, reset };
}

module.exports = createAttemptLimiter;
