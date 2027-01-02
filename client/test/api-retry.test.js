import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('requests ride out a Render wake-up but surface a real rate limit at once', async () => {
  const saved = { window: globalThis.window, localStorage: globalThis.localStorage, fetch: globalThis.fetch };
  globalThis.window = { location: { origin: 'http://localhost:5173' } };
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null }, configurable: true, writable: true });
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', optimizeDeps: { noDiscovery: true } });
  try {
    const { publicApi, request } = await server.ssrLoadModule('/src/utils/api.js');
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      return calls === 1
        ? new Response('', { status: 429, headers: { 'x-render-routing': 'hibernate-rate-limited' } })
        : Response.json({ data: 'ok' });
    };
    assert.deepEqual(await request('/reservations', { method: 'POST' }), { data: 'ok' });
    assert.equal(calls, 2);

    // Booking starts with this check, which otherwise never retries.
    calls = 0;
    assert.deepEqual(await publicApi.checkReservationService(), { data: 'ok' });
    assert.equal(calls, 2);

    calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      return Response.json({ message: 'Хэт олон хүсэлт' }, { status: 429, headers: { 'retry-after': '120' } });
    };
    await assert.rejects(request('/organizations/1'), /Хэт олон хүсэлт/);
    assert.equal(calls, 1);

    // Cloudflare's robot check is asked once and its HTML never reaches the page.
    calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      return new Response('<!DOCTYPE html><title>Just a moment...</title>', { status: 429, headers: { 'cf-mitigated': 'challenge', 'content-type': 'text/html' } });
    };
    await assert.rejects(request('/organizations/1'), { message: 'Сервер түр холбогдохгүй байна. Түр хүлээгээд дахин оролдоно уу.' });
    assert.equal(calls, 1);
  } finally {
    await server.close();
    globalThis.window = saved.window;
    globalThis.fetch = saved.fetch;
    Object.defineProperty(globalThis, 'localStorage', { value: saved.localStorage, configurable: true, writable: true });
  }
});
