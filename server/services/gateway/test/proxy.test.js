const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const zlib = require('node:zlib');
const { serviceProxy } = require('../src/services/proxy.service');

test('proxy deadline covers stalled response bodies and returns 504', async t => {
  const upstream = http.createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.write('{');
  });
  t.after(() => { upstream.closeAllConnections(); upstream.close(); });
  const target = await listen(upstream);
  const proxy = serviceProxy(target, { timeoutMs: 100 });
  const gateway = http.createServer((req, res) => {
    req.originalUrl = req.url;
    res.status = code => { res.statusCode = code; return res; };
    res.send = body => res.end(body);
    res.json = value => res.end(JSON.stringify(value));
    proxy(req, res);
  });
  t.after(() => { gateway.closeAllConnections(); gateway.close(); });
  const base = await listen(gateway);
  const response = await fetch(base, { signal: AbortSignal.timeout(2000) });
  assert.equal(response.status, 504);
  assert.match((await response.json()).message, /connection failed/);
});

async function listen(server) {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

test('proxy retries reads, forwards writes once, and returns decompressed bodies', async t => {
  const counts = {};
  const upstream = http.createServer((req, res) => {
    counts[req.url] = (counts[req.url] || 0) + 1;
    req.resume();
    if (req.url === '/compressed') {
      res.writeHead(200, { 'content-encoding': 'gzip', 'content-type': 'application/json' });
      return res.end(zlib.gzipSync('{"ok":true}'));
    }
    res.writeHead(counts[req.url] === 1 ? 503 : 200);
    res.end('response');
  });
  t.after(() => upstream.close());
  const target = await listen(upstream);
  const proxy = serviceProxy(target, { retryDelayMs: 1 });
  const gateway = http.createServer((req, res) => {
    req.originalUrl = req.url;
    res.status = code => { res.statusCode = code; return res; };
    res.send = body => res.end(body);
    res.json = value => res.end(JSON.stringify(value));
    proxy(req, res);
  });
  t.after(() => gateway.close());
  const base = await listen(gateway);

  const read = await fetch(`${base}/read`);
  assert.equal(read.status, 200);
  await read.text();
  assert.equal(counts['/read'], 2);

  const write = await fetch(`${base}/write`, { method: 'POST', body: '{}' });
  assert.equal(write.status, 503);
  await write.text();
  assert.equal(counts['/write'], 1);

  const compressed = await fetch(`${base}/compressed`);
  assert.equal(compressed.headers.get('content-encoding'), null);
  assert.deepEqual(await compressed.json(), { ok: true });
});

function startGateway(t, target, options) {
  const proxy = serviceProxy(target, options);
  const gateway = http.createServer((req, res) => {
    req.originalUrl = req.url;
    res.status = code => { res.statusCode = code; return res; };
    res.send = body => res.end(body);
    res.json = value => res.end(JSON.stringify(value));
    proxy(req, res);
  });
  t.after(() => { gateway.closeAllConnections(); gateway.close(); });
  return listen(gateway);
}

test('proxy waits out a sleeping Render service, including for writes', async t => {
  const bodies = [];
  let calls = 0;
  const upstream = http.createServer(async (req, res) => {
    calls += 1;
    if (calls <= 4) {
      req.resume();
      res.writeHead(429, { 'x-render-routing': 'hibernate-rate-limited' });
      return res.end();
    }
    if (req.url === '/health') return res.end('ok'); // the wake-up poll
    let body = '';
    for await (const chunk of req) body += chunk;
    bodies.push(body);
    res.end('created');
  });
  t.after(() => { upstream.closeAllConnections(); upstream.close(); });
  const base = await startGateway(t, await listen(upstream), { wakeRetryDelayMs: 1 });
  const response = await fetch(base, { method: 'POST', body: '{"a":1}' });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'created');
  assert.deepEqual(bodies, ['{"a":1}']);
});

test('proxy reports 503 when a service never wakes, and passes real 429s through', async t => {
  let calls = 0;
  const upstream = http.createServer((req, res) => {
    if (req.url === '/limited') calls += 1;
    res.writeHead(429, req.url !== '/limited' ? { 'x-render-routing': 'hibernate-rate-limited' } : {});
    res.end('{}');
  });
  t.after(() => { upstream.closeAllConnections(); upstream.close(); });
  const base = await startGateway(t, await listen(upstream), { wakeRetryDelayMs: 20, timeoutMs: 150 });
  const asleep = await fetch(`${base}/asleep`);
  assert.equal(asleep.status, 503);
  assert.match((await asleep.json()).message, /асаж байна/);
  assert.equal((await fetch(`${base}/limited`)).status, 429);
  assert.equal(calls, 1);
});
