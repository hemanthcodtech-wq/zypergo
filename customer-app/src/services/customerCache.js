import AsyncStorage from '@react-native-async-storage/async-storage';

const memShipments = new Map();
let memBanners = null;
let memLocation = null;

export async function getCachedShipments(userId) {
  const scope = String(userId || 'anon');
  if (memShipments.has(scope)) {
    return { hit: true, data: memShipments.get(scope) };
  }
  try {
    const raw = await AsyncStorage.getItem(`@zypergo_shipments_${scope}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memShipments.set(scope, parsed);
        return { hit: true, data: parsed };
      }
    }
  } catch {}
  return { hit: false, data: [] };
}

export async function setCachedShipments(userId, list) {
  const scope = String(userId || 'anon');
  const safe = Array.isArray(list) ? list : [];
  memShipments.set(scope, safe);
  try {
    await AsyncStorage.setItem(`@zypergo_shipments_${scope}`, JSON.stringify(safe));
  } catch {}
}

export async function getCachedBanners() {
  if (memBanners) return memBanners;
  try {
    const raw = await AsyncStorage.getItem('@zypergo_banners_cache');
    if (raw) {
      const parsed = JSON.parse(raw);
      memBanners = parsed;
      return parsed;
    }
  } catch {}
  return null;
}

export async function setCachedBanners(payload) {
  memBanners = payload;
  try {
    await AsyncStorage.setItem('@zypergo_banners_cache', JSON.stringify(payload));
  } catch {}
}

export async function getSavedLocation() {
  if (memLocation) return memLocation;
  try {
    const raw = await AsyncStorage.getItem('@zypergo_customer_location');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.lat && parsed?.lng) {
        memLocation = parsed;
        return parsed;
      }
    }
  } catch {}
  return null;
}

export async function setSavedLocation(loc) {
  memLocation = loc;
  try {
    await AsyncStorage.setItem('@zypergo_customer_location', JSON.stringify(loc));
  } catch {}
}

export function clearMemoryCaches() {
  memShipments.clear();
}
