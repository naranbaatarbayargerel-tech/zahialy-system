const store = new Map();
// Nearby-search keys include the visitor's coordinates, so without a cap the
// map would keep growing with entries that are never read again.
const MAX_ENTRIES = Number(process.env.CACHE_MAX_ENTRIES || 500);

function get(key) {
  const item = store.get(key);
  if (!item) return null;
  if (item.expiresAt <= Date.now()) {
    store.delete(key);
    return null;
  }
  return item.value;
}

function set(key, value, ttlMs = Number(process.env.CACHE_TTL_MS || 30_000)) {
  store.delete(key);
  while (store.size >= MAX_ENTRIES) {
    store.delete(store.keys().next().value);
  }
  store.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
  return value;
}

function remember(key, loader, ttlMs) {
  const cached = get(key);
  if (cached !== null) return Promise.resolve(cached);
  return Promise.resolve(loader()).then((value) => set(key, value, ttlMs));
}

function clearByPrefix(prefix) {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}

module.exports = {
  get,
  set,
  remember,
  clearByPrefix,
};
