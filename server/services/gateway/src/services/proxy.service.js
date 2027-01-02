const { isChallenged, isWaking, waitUntilAwake } = require("./renderWake");

const RETRY_STATUS_CODES = new Set([502, 503, 504]);
const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "content-length",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];

    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(chunks.length ? Buffer.concat(chunks) : null));
    req.on("error", reject);
  });
}

function handleProxyError(target, err, req, res) {
  console.error(`[gateway] proxy error ${req.method} ${req.originalUrl} -> ${target}:`, err.message);

  if (res.headersSent) {
    return;
  }

  const timedOut = err.name === "TimeoutError";
  res.status(timedOut ? 504 : 502).json({
    message: "Gateway service connection failed. Please try again.",
    target,
  });
}

function proxyMiddlewareErrorHandler(target) {
  return (err, req, res) => handleProxyError(target, err, req, res);
}

function targetUrl(target, req) {
  return new URL(req.originalUrl, target).toString();
}

function requestHeaders(req) {
  const headers = { ...req.headers };
  delete headers.host;
  delete headers.connection;
  delete headers["content-length"];
  return headers;
}

function serviceProxy(target, options = {}) {
  const retries = options.retries ?? 2;
  const retryDelayMs = options.retryDelayMs ?? 1500;
  const wakeRetryDelayMs = options.wakeRetryDelayMs ?? 2500;
  const timeoutMs = options.timeoutMs ?? 25000;

  return async (req, res) => {
    let body = null;
    let waking = false;
    const canRetry = req.method === "GET" || req.method === "HEAD";
    // Share one deadline across retries and response-body consumption.
    const signal = AbortSignal.timeout(timeoutMs);

    try {
      body = req.method === "GET" || req.method === "HEAD" ? null : await readRequestBody(req);

      for (let attempt = 0; attempt <= retries; attempt += 1) {
        const response = await fetch(targetUrl(target, req), {
          method: req.method,
          headers: requestHeaders(req),
          body,
          redirect: "manual",
          signal,
        });

        waking = isWaking(response);
        if (waking) {
          await response.arrayBuffer();
          await waitUntilAwake(target, { signal, retryDelayMs: wakeRetryDelayMs });
          attempt -= 1; // Only the shared deadline limits waiting for a wake-up.
          continue;
        }

        if (isChallenged(response)) {
          await response.arrayBuffer();
          console.error(`[gateway] Cloudflare challenged ${req.method} ${req.path} -> ${target}`);
          res.setHeader("Retry-After", "60");
          return res.status(503).json({
            code: "UPSTREAM_CHALLENGED",
            message: "Сервер түр холбогдохгүй байна. 1 минутын дараа дахин оролдоно уу.",
          });
        }

        if (canRetry && RETRY_STATUS_CODES.has(response.status) && attempt < retries) {
          await response.arrayBuffer();
          await sleep(retryDelayMs);
          signal.throwIfAborted();
          continue;
        }

        res.status(response.status);
        response.headers.forEach((value, key) => {
          // fetch decompresses the body before we forward it.
          if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase()) && key.toLowerCase() !== "content-encoding") {
            res.setHeader(key, value);
          }
        });

        const responseBody = Buffer.from(await response.arrayBuffer());
        return res.send(responseBody);
      }
    } catch (err) {
      if (waking && err.name === "TimeoutError" && !res.headersSent) {
        // Not 429: the visitor did nothing wrong, the service is still starting.
        return res.status(503).json({ message: "Сервер асаж байна. Түр хүлээгээд дахин оролдоно уу." });
      }
      handleProxyError(target, err, req, res);
    }
  };
}

function socketProxy(target) {
  const { createProxyMiddleware } = require("http-proxy-middleware");
  return createProxyMiddleware({
    target,
    ws: true,
    changeOrigin: true,
    pathRewrite: (_path, req) => req.originalUrl,
    on: {
      error: proxyMiddlewareErrorHandler(target),
    },
  });
}

module.exports = {
  serviceProxy,
  socketProxy,
};
