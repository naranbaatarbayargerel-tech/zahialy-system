const test = require("node:test");
const assert = require("node:assert/strict");

process.env.RATE_LIMIT_MAX_REQUESTS = "2";
process.env.RATE_LIMIT_PEER_MAX_REQUESTS = "4";
const createAttemptLimiter = require("../services/auth-service/src/utils/attemptLimiter");
const rateLimiter = require("../services/gateway/src/middlewares/rateLimiter");
const { signToken, verifyToken } = require("../services/auth-service/src/utils/auth");

test("attempt limiter blocks after max, per key, until reset", () => {
  const limiter = createAttemptLimiter({ max: 2, windowMs: 60_000 });
  limiter.consume("a");
  limiter.consume("a");
  assert.throws(() => limiter.consume("a"), { statusCode: 429 });
  limiter.consume("b");
  limiter.reset("a");
  limiter.consume("a");
});

test("forging X-Forwarded-For does not get past the peer ceiling", () => {
  const statuses = [];
  for (let i = 0; i < 6; i += 1) {
    let status = 200;
    const res = { setHeader() {}, status(code) { status = code; return { json() {} }; } };
    rateLimiter({ path: "/x", headers: { "x-forwarded-for": `10.0.0.${i}` }, socket: { remoteAddress: "1.2.3.4" } }, res, () => {});
    statuses.push(status);
  }
  assert.deepEqual(statuses, [200, 200, 200, 200, 429, 429]);
});

test("a deployed service refuses a missing or published JWT secret", () => {
  const saved = { secret: process.env.JWT_SECRET, render: process.env.RENDER };
  try {
    process.env.RENDER = "true";
    for (const secret of ["", "dev-secret", "supersecretjwtkey"]) {
      process.env.JWT_SECRET = secret;
      assert.throws(() => signToken({ id: 1 }), /JWT_SECRET/);
    }
    process.env.JWT_SECRET = "a-long-random-test-value";
    assert.equal(verifyToken(signToken({ id: 1 })).id, 1);
  } finally {
    for (const [name, value] of [["JWT_SECRET", saved.secret], ["RENDER", saved.render]]) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
