const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const express = require("express");
const { serviceProxy } = require("../src/services/proxy.service");

const listen = (handler) => new Promise((resolve) => {
  const server = http.createServer(handler).listen(0, "127.0.0.1", () => resolve(server));
});
const urlOf = (server) => `http://127.0.0.1:${server.address().port}`;

async function gatewayFor(t, handler) {
  const upstream = await listen(handler);
  const app = express();
  app.use(serviceProxy(urlOf(upstream), { wakeRetryDelayMs: 40, timeoutMs: 3000 }));
  const gateway = await listen(app);
  t.after(() => { upstream.closeAllConnections(); upstream.close(); gateway.closeAllConnections(); gateway.close(); });
  return urlOf(gateway);
}

test("many visitors share one wake-up poll and all get their answer", async (t) => {
  let awake = false;
  let polls = 0;
  let sent = 0;
  const url = await gatewayFor(t, (req, res) => {
    if (req.url === "/health") { polls += 1; awake = polls >= 3; } else sent += 1;
    if (!awake) return res.writeHead(429, { "x-render-routing": "hibernate-rate-limited" }).end();
    return res.end("ok");
  });
  const answers = await Promise.all(Array.from({ length: 20 }, (_, i) => fetch(`${url}/x${i}`, { method: i % 2 ? "POST" : "GET" })));
  assert.ok(answers.every((answer) => answer.status === 200));
  assert.equal(polls, 3);
  assert.equal(sent, 40); // one rejected and one successful request each
});

test("a Cloudflare challenge is asked once and becomes a readable 503", async (t) => {
  let hits = 0;
  const url = await gatewayFor(t, (_req, res) => {
    hits += 1;
    res.writeHead(429, { "cf-mitigated": "challenge", "content-type": "text/html" }).end("<!DOCTYPE html>");
  });
  const response = await fetch(`${url}/organizations/nearby`);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("retry-after"), "60");
  assert.equal((await response.json()).code, "UPSTREAM_CHALLENGED");
  assert.equal(hits, 1);
});
