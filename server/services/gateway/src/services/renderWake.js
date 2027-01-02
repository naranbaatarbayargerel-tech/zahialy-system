const { setTimeout: sleep } = require("node:timers/promises");

const MAX_POLL_DELAY_MS = 10000;
const MAX_POLL_MS = 55000;
const wakeUps = new Map();

// Render's edge answers 429 with this header while a free service is asleep.
// The request never reached the service, so even a write is safe to resend.
function isWaking(response) {
  return response.status === 429 && response.headers.has("x-render-routing");
}

// Cloudflare wants a browser to prove it is human. A server cannot, and asking
// again only prolongs the block. This request did not reach the service either.
function isChallenged(response) {
  return response.headers.get("cf-mitigated") === "challenge";
}

async function pollUntilAwake(origin, firstDelayMs) {
  const signal = AbortSignal.timeout(MAX_POLL_MS);
  try {
    for (let delayMs = firstDelayMs; ; delayMs = Math.min(delayMs * 1.5, MAX_POLL_DELAY_MS)) {
      await sleep(delayMs, undefined, { signal });
      const response = await fetch(new URL("/health", origin), { signal });
      await response.arrayBuffer();
      if (!isWaking(response)) return;
    }
  } catch {
    // Callers resend their own request and report what it returns.
  }
}

// Every caller waits on one poll per service: a poll per visitor looks like an
// attack to Render's edge, which then blocks the gateway altogether.
async function waitUntilAwake(target, { signal, retryDelayMs = 2500 }) {
  const { origin } = new URL(target);
  if (!wakeUps.has(origin)) {
    wakeUps.set(origin, pollUntilAwake(origin, retryDelayMs).finally(() => wakeUps.delete(origin)));
  }

  signal.throwIfAborted();
  let onAbort;
  const aborted = new Promise((_resolve, reject) => {
    onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    await Promise.race([wakeUps.get(origin), aborted]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}

// Keeps asking until the service is up; `signal` bounds the wait.
async function fetchWhenAwake(url, { signal, retryDelayMs }) {
  for (;;) {
    const response = await fetch(url, { signal });
    if (!isWaking(response)) return response;
    await response.arrayBuffer();
    await waitUntilAwake(url, { signal, retryDelayMs });
  }
}

module.exports = { fetchWhenAwake, isChallenged, isWaking, waitUntilAwake };
