const test = require("node:test");
const assert = require("node:assert/strict");

process.env.CACHE_MAX_ENTRIES = "2";
const cache = require("../services/lounge-service/src/utils/cache");

test("cache drops the oldest entry once full", () => {
  cache.set("a", 1);
  cache.set("b", 2);
  cache.set("c", 3);
  assert.equal(cache.get("a"), null);
  assert.equal(cache.get("b"), 2);
  assert.equal(cache.get("c"), 3);
});

test("cache serves a hit without reloading and reloads after invalidation", async () => {
  let loads = 0;
  const load = () => ++loads;
  assert.equal(await cache.remember("nearby:x", load), 1);
  assert.equal(await cache.remember("nearby:x", load), 1);
  cache.clearByPrefix("nearby:");
  assert.equal(await cache.remember("nearby:x", load), 2);
});
