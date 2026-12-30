const { setTimeout: sleep } = require("node:timers/promises");

// Render's edge answers 429 with this header while a free service is asleep.
// The request never reached the service, so even a write is safe to resend.
function isWaking(response) {
  return response.status === 429 && response.headers.has("x-render-routing");
}

// Keeps asking until the service is up; `signal` bounds the wait.
async function fetchWhenAwake(url, { signal, retryDelayMs = 2500 }) {
  for (;;) {
    const response = await fetch(url, { signal });
    if (!isWaking(response)) return response;
    await response.arrayBuffer();
    await sleep(retryDelayMs, undefined, { signal });
  }
}

module.exports = { fetchWhenAwake, isWaking };
