import * as Location from 'expo-location';
import api from './api';

export async function reverseGeocode(lat, lng) {
  try {
    const res = await api.get('/location/reverse', { params: { lat, lng } });
    if (res.data?.success && res.data?.data) {
      return res.data.data;
    }
  } catch {}

  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`,
      { headers: { 'User-Agent': 'ZyperGoCustomerApp/1.0' } }
    );
    const data = await r.json();
    const addr = data?.address || {};
    const formattedAddress = data?.display_name || `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`;
    return {
      formattedAddress,
      address: formattedAddress,
      city: addr.city || addr.town || addr.village || addr.state_district || '',
      state: addr.state || '',
      pincode: addr.postcode || '',
    };
  } catch {
    const fallback = `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`;
    return { formattedAddress: fallback, address: fallback, city: '', state: '', pincode: '' };
  }
}

export async function searchPlaces(query) {
  if (!query || query.trim().length < 2) return [];
  try {
    const res = await api.get('/location/search', { params: { q: query.trim() } });
    if (res.data?.success && Array.isArray(res.data?.data)) {
      return res.data.data;
    }
  } catch {}

  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query.trim())}&countrycodes=in&limit=6`,
      { headers: { 'User-Agent': 'ZyperGoCustomerApp/1.0' } }
    );
    const list = await r.json();
    if (!Array.isArray(list)) return [];
    return list.map((item) => ({
      text: item.display_name,
      mainText: item.display_name?.split(',')[0] || item.display_name,
      secondaryText: item.display_name?.split(',').slice(1, 4).join(',').trim() || '',
      lat: Number(item.lat),
      lng: Number(item.lon),
    }));
  } catch {
    return [];
  }
}

export async function getGoogleRouteDistance(originLat, originLng, destLat, destLng, withPolyline = false) {
  try {
    const res = await api.get('/bookings/route-distance', {
      params: {
        originLat,
        originLng,
        destLat,
        destLng,
        ...(withPolyline ? { withPolyline: '1' } : {}),
      },
    });
    if (res.data?.success && typeof res.data.distanceKm === 'number') {
      return res.data;
    }
  } catch {}
  return null;
}

export async function checkForegroundLocationGranted() {
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export async function getCurrentGpsCoords() {
  try {
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    return {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
    };
  } catch {
    const last = await Location.getLastKnownPositionAsync();
    if (last?.coords) {
      return { lat: last.coords.latitude, lng: last.coords.longitude };
    }
    return null;
  }
}
