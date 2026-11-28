import { NativeModules, Platform } from 'react-native';

const { FloatingOverlay } = NativeModules;

export interface FloatingOverlayOrder {
  orderId?: string;
  id?: string;
  orderNumber?: string;
  customerName?: string;
  name?: string;
  address?: string;
  etaMins?: string;
  distanceKm?: string;
  status?: 'enroute' | 'arrived' | string;
  apiBaseUrl?: string;
  lat?: number | null;
  lng?: number | null;
}

/**
 * Native Android Floating Screen Overlay Bridge
 * Uses WindowManager & SYSTEM_ALERT_WINDOW to render a Rapido-style interactive
 * card over Google Maps and Home screen.
 */
export const floatingOverlayService = {
  /**
   * Checks if Android SYSTEM_ALERT_WINDOW (Draw over other apps) permission is granted.
   */
  hasPermission: async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return false;
    if (!FloatingOverlay) {
      console.warn('[FloatingOverlay] Native module FloatingOverlay not found (runs on native Android build)');
      return false;
    }
    try {
      return await FloatingOverlay.hasPermission();
    } catch (e) {
      console.warn('[FloatingOverlay] hasPermission check error:', e);
      return false;
    }
  },

  /**
   * Opens Android Settings -> Manage Overlay Permission for this app.
   */
  requestPermission: async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return true;
    if (!FloatingOverlay) return true;
    try {
      return await FloatingOverlay.requestPermission();
    } catch (e) {
      console.warn('[FloatingOverlay] requestPermission error:', e);
      return false;
    }
  },

  /**
   * Displays the compact floating overlay card over external apps.
   */
  show: (order: FloatingOverlayOrder | string) => {
    if (Platform.OS !== 'android' || !FloatingOverlay) return;
    try {
      const orderJson = typeof order === 'string' ? order : JSON.stringify(order);
      FloatingOverlay.show(orderJson);
    } catch (e) {
      console.warn('[FloatingOverlay] show error:', e);
    }
  },

  /**
   * Updates current order information on the active floating overlay card.
   */
  update: (order: FloatingOverlayOrder | string) => {
    if (Platform.OS !== 'android' || !FloatingOverlay) return;
    try {
      const orderJson = typeof order === 'string' ? order : JSON.stringify(order);
      FloatingOverlay.update(orderJson);
    } catch (e) {
      console.warn('[FloatingOverlay] update error:', e);
    }
  },

  /**
   * Hides and destroys the floating overlay card.
   */
  hide: () => {
    if (Platform.OS !== 'android' || !FloatingOverlay) return;
    try {
      FloatingOverlay.hide();
    } catch (e) {
      console.warn('[FloatingOverlay] hide error:', e);
    }
  }
};

export default floatingOverlayService;
