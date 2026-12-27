const memoryCache = new Map();

function getUserScopeKey() {
  try {
    const raw = localStorage.getItem('zypergo_user');
    if (!raw) return 'anon';
    const u = JSON.parse(raw);
    return String(u?._id || u?.id || u?.phone || 'anon');
  } catch {
    return 'anon';
  }
}

export function getCachedShipments() {
  const scope = getUserScopeKey();
  const key = `zypergo_shipments_cache_${scope}`;

  if (memoryCache.has(key)) {
    return { hit: true, data: memoryCache.get(key) };
  }

  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memoryCache.set(key, parsed);
        return { hit: true, data: parsed };
      }
    }
  } catch {}

  return { hit: false, data: [] };
}

export function setCachedShipments(list) {
  const safeList = Array.isArray(list) ? list : [];
  const scope = getUserScopeKey();
  const key = `zypergo_shipments_cache_${scope}`;
  memoryCache.set(key, safeList);
  try {
    localStorage.setItem(key, JSON.stringify(safeList));
  } catch {}
}

export function getCachedBookingById(id) {
  if (!id) return null;
  const { hit, data } = getCachedShipments();
  if (!hit || !Array.isArray(data)) return null;
  return data.find((b) => String(b._id) === String(id) || String(b.trackingId) === String(id)) || null;
}

export function clearCustomerDataCache() {
  memoryCache.clear();
}
