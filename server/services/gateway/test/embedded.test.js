const test = require("node:test");
const assert = require("node:assert/strict");
const { shouldEmbed, startEmbeddedServices } = require("../src/embeddedServices");

test("services run inside the gateway only when asked, and never half configured", async (t) => {
  const saved = { ...process.env };
  t.after(() => { process.env = saved; });
  delete process.env.RUN_ALL_SERVICES;
  delete process.env.DATABASE_URL;
  delete process.env.JWT_SECRET;
  assert.equal(shouldEmbed(), false);
  process.env.RUN_ALL_SERVICES = "true";
  assert.equal(shouldEmbed(), true);
  await assert.rejects(startEmbeddedServices(), /DATABASE_URL, JWT_SECRET/);
  assert.equal(process.env.AUTH_SERVICE_URL, saved.AUTH_SERVICE_URL);
});
