// Customer Real-Time Notification & Status Bar Broadcast Service

const STORAGE_KEY = 'zypergo_customer_notifications';

export function getCustomerNotifications() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
}

export function saveCustomerNotifications(notifications) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notifications));
    window.dispatchEvent(
      new CustomEvent('zypergo_customer_notifications_changed', {
        detail: { count: notifications.filter((n) => n.unread).length },
      })
    );
  } catch (e) {}
}

export function addCustomerNotification({ title, message = '', type = 'order', orderId = null }) {
  const current = getCustomerNotifications();
  const newNotif = {
    id: 'cust-notif-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    title,
    message,
    iconType: type === 'arrived' || type === 'accepted' ? 'bellring' : 'bell',
    type,
    orderId,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    timestamp: Date.now(),
    unread: true,
  };

  const updated = [newNotif, ...current].slice(0, 50);
  saveCustomerNotifications(updated);

  // 1. Trigger Native Android Status Bar Notification (in Customer APK)
  try {
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(
        JSON.stringify({
          type: 'CUSTOMER_NOTIFICATION',
          title,
          body: message || title,
          data: {
            type,
            orderId,
            notifId: newNotif.id,
          },
        })
      );
    }
  } catch (e) {
    console.error('Failed to postMessage to ReactNativeWebView:', e);
  }

  // 2. Trigger OS / Browser Web Notification (for Web Browser)
  try {
    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification(title, {
          body: message || title,
          icon: '/images/logo.png',
          badge: '/images/logo.png',
          tag: 'zypergo_customer_' + (orderId || Date.now()),
        });
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then((permission) => {
          if (permission === 'granted') {
            new Notification(title, {
              body: message || title,
              icon: '/images/logo.png',
            });
          }
        });
      }
    }
  } catch (e) {}

  return newNotif;
}
