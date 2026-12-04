import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const BACKGROUND_LOCATION_TASK = 'ZYPERGO_BACKGROUND_GPS';
const ACTIVE_ORDERS_KEY = '@zypergo_bg_active_order_ids';
const AUTH_TOKEN_KEY = '@zypergo_bg_auth_token';
const API_BASE_KEY = '@zypergo_bg_api_base';
const DEFAULT_API_BASE = 'https://zypergo.com';

// Must be defined at module top-level so Android can wake this task in the background
TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    console.warn('[ZYPERGO_BACKGROUND_GPS] Task error:', error.message);
    return;
  }
  const locations = data?.locations;
  if (!locations || locations.length === 0) return;

  const latest = locations[locations.length - 1];
  const lat = latest?.coords?.latitude;
  const lon = latest?.coords?.longitude;
  if (typeof lat !== 'number' || typeof lon !== 'number') return;

  const heading = typeof latest?.coords?.heading === 'number' && latest.coords.heading >= 0
    ? Math.round(latest.coords.heading)
    : 0;
  const rawSpeedMs = typeof latest?.coords?.speed === 'number' && latest.coords.speed > 0
    ? latest.coords.speed
    : 0;
  const speedKmh = Math.round(rawSpeedMs * 3.6);

  try {
    const [ordersRaw, token, apiBase] = await Promise.all([
      AsyncStorage.getItem(ACTIVE_ORDERS_KEY),
      AsyncStorage.getItem(AUTH_TOKEN_KEY),
      AsyncStorage.getItem(API_BASE_KEY),
    ]);

    const orderIds = ordersRaw ? JSON.parse(ordersRaw) : [];
    if (!Array.isArray(orderIds) || orderIds.length === 0) return;

    const base = (apiBase || DEFAULT_API_BASE).replace(/\/+$/, '');
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    await Promise.allSettled(
      orderIds.map((orderId) =>
        fetch(`${base}/api/orders/${orderId}/location`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ lat, lon, lng: lon, heading, speed: speedKmh }),
        })
      )
    );
  } catch (e) {
    console.warn('[ZYPERGO_BACKGROUND_GPS] Dispatch error:', e?.message);
  }
});

export async function setBackgroundTrackingCredentials({ token, apiBase }) {
  try {
    if (token) await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
    if (apiBase) await AsyncStorage.setItem(API_BASE_KEY, apiBase);
  } catch (e) {}
}

export async function startBackgroundLocationTracking(orderIds = []) {
  try {
    const cleanIds = Array.from(new Set((orderIds || []).filter(Boolean).map(String)));
    await AsyncStorage.setItem(ACTIVE_ORDERS_KEY, JSON.stringify(cleanIds));

    if (cleanIds.length === 0) {
      await stopBackgroundLocationTracking();
      return false;
    }

    const fg = await Location.getForegroundPermissionsAsync();
    if (fg.status !== 'granted') {
      const reqFg = await Location.requestForegroundPermissionsAsync();
      if (reqFg.status !== 'granted') return false;
    }

    const bg = await Location.getBackgroundPermissionsAsync();
    if (bg.status !== 'granted') {
      await Location.requestBackgroundPermissionsAsync().catch(() => {});
    }

    const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    if (alreadyStarted) return true;

    await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
      accuracy: Location.Accuracy.BestForNavigation,
      timeInterval: 3000,
      distanceInterval: 5,
      showsBackgroundLocationIndicator: true,
      pausesUpdatesAutomatically: false,
      foregroundService: {
        notificationTitle: 'ZyperGo • Live Delivery Active',
        notificationBody: 'Sharing live GPS with customer while navigating',
        notificationColor: '#0052CC',
      },
    });
    return true;
  } catch (e) {
    console.warn('[ZYPERGO_BACKGROUND_GPS] Start error:', e?.message);
    return false;
  }
}

export async function stopBackgroundLocationTracking() {
  try {
    await AsyncStorage.setItem(ACTIVE_ORDERS_KEY, JSON.stringify([]));
    const isRunning = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    if (isRunning) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    }
  } catch (e) {
    console.warn('[ZYPERGO_BACKGROUND_GPS] Stop error:', e?.message);
  }
}
