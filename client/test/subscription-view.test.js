import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

test('checkout is visible before subscription history loads', async () => {
  const previousWindow = globalThis.window;
  globalThis.window = { location: { origin: 'http://localhost:5173' } };
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', optimizeDeps: { noDiscovery: true } });
  try {
    const { default: SubscriptionInfo } = await server.ssrLoadModule('/src/pages/SubscriptionInfo.jsx');
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(SubscriptionInfo)));
    assert.ok(html.includes('Эрхийн мэдээлэл ачаалж байна'));
    assert.ok(html.includes('50,000₮ — QPay-ээр төлөх'));
    assert.match(html, /<button[^>]*>\s*50,000₮ — QPay-ээр төлөх\s*<\/button>/);
    assert.ok(!html.includes('disabled=""'));
    assert.match(html, /<dialog[^>]*aria-labelledby="qpay-checkout-title"/);
    assert.ok(!/<dialog[^>]*\sopen(?:=|\s|>)/.test(html));
  } finally {
    await server.close();
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});
