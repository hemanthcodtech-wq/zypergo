import * as Location from 'expo-location';
import api from './api';

export const GOOGLE_MAPS_API_KEY = 'AIzaSyC6rEOoYoGpWqOFzSNcWNqjtthNOznD2_k';

export async function reverseGeocode(lat, lng) {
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

  // 1. Primary: Google Places API (New) Autocomplete (same as original web app)
  try {
    const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
      },
      body: JSON.stringify({
        input: query.trim(),
        includedRegionCodes: ['in'],
      }),
    });
    const data = await res.json();
    if (Array.isArray(data?.suggestions) && data.suggestions.length > 0) {
      return data.suggestions
        .map((s) => {
          const p = s?.placePrediction;
          if (!p) return null;
          return {
            text: p.text?.text || '',
            mainText: p.structuredFormat?.mainText?.text || p.text?.text?.split(',')[0] || '',
            secondaryText: p.structuredFormat?.secondaryText?.text || '',
            placeId: p.placeId || null,
          };
        })
        .filter(Boolean);
    }
  } catch {}

  // 2. Fallback: Nominatim OpenStreetMap search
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

export async function resolvePlaceDetails(placeId) {
  if (!placeId) return null;
  try {
    const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
      headers: {
        'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
        'X-Goog-FieldMask': 'location,formattedAddress,addressComponents',
      },
    });
    const data = await res.json();
    const lat = Number(data?.location?.latitude);
    const lng = Number(data?.location?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const pcComp = Array.isArray(data?.addressComponents)
      ? data.addressComponents.find((c) => Array.isArray(c.types) && c.types.includes('postal_code'))
      : null;
    return {
      lat,
      lng,
      formattedAddress: data?.formattedAddress || '',
      pincode: pcComp?.longText || pcComp?.shortText || '',
    };
  } catch {
    return null;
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
