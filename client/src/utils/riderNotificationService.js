// Rider / Captain Real-Time Notification & Status Bar Broadcast Service

const STORAGE_KEY = 'zypergo_rider_notifications';

const DEFAULT_RIDER_NOTIFICATIONS = [
  {
    id: 'rd-notif-1',
    title: '💰 ₹3,473 Credited to Wallet',
    message: 'Delivery payout for Order #ZYP58832669 has been credited directly to your partner wallet.',
    type: 'wallet_credit',
    amount: 3473,
    time: 'Today, 10:45 AM',
    timestamp: Date.now() - 3600000,
    unread: true
  },
  {
    id: 'rd-notif-2',
    title: '🏦 Withdrawal of ₹2,500 Initiated',
    message: 'Payout request sent via Razorpay X to your bank account / UPI. Reference ID: WDL-92810.',
    type: 'wallet_debit',
    amount: 2500,
    time: 'Yesterday, 06:15 PM',
    timestamp: Date.now() - 86400000,
    unread: false
  },
  {
    id: 'rd-notif-3',
    title: '⭐ Peak Incentive Bonus +₹150',
    message: 'Congratulations! You unlocked the weekend rush bonus for completing 5 peak deliveries.',
    type: 'bonus',
    amount: 150,
    time: 'Yesterday, 01:20 PM',
    timestamp: Date.now() - 100000000,
    unread: false
  }
];

export function getRiderNotifications() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  return DEFAULT_RIDER_NOTIFICATIONS;
}

export function saveRiderNotifications(notifications) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notifications));
    window.dispatchEvent(new CustomEvent('zypergo_rider_notifications_changed', { detail: { count: notifications.filter(n => n.unread).length } }));
  } catch (e) {}
}

export function addRiderNotification({ title, message, type = 'wallet_credit', amount = null }) {
  const current = getRiderNotifications();
  const newNotif = {
    id: 'rd-notif-' + Date.now(),
    title,
    message,
    type,
    amount,
    time: 'Just now',
    timestamp: Date.now(),
    unread: true
  };

  const updated = [newNotif, ...current];
  saveRiderNotifications(updated);

  // 1. Trigger Native Android Status Bar Push Notification (in APK)
  try {
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'WALLET_NOTIFICATION',
        title,
        body: message,
        data: {
          type,
          amount,
          notifId: newNotif.id
        }
      }));
    }
  } catch (e) {
    console.error('Failed to postMessage to ReactNativeWebView:', e);
  }

  // 2. Trigger OS / Browser Web Notification (for Localhost & Web Browser)
  try {
    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification(title, {
          body: message,
          icon: '/images/logo.png',
          badge: '/images/logo.png',
          tag: 'zypergo_wallet_' + Date.now()
        });
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') {
            new Notification(title, {
              body: message,
              icon: '/images/logo.png'
            });
          }
        });
      }
    }
  } catch (e) {}

  // 3. Audio Chime (if enabled in preferences)
  try {
    const alertsPref = localStorage.getItem('zypergo_rider_alerts');
    if (alertsPref !== 'false') {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.15); // A5
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.35);
    }
  } catch (e) {}

  return newNotif;
}

export function markAllRiderNotificationsRead() {
  const current = getRiderNotifications();
  const updated = current.map(n => ({ ...n, unread: false }));
  saveRiderNotifications(updated);
  return updated;
}

export function clearAllRiderNotifications() {
  saveRiderNotifications([]);
  return [];
}

export function deleteRiderNotification(id) {
  const current = getRiderNotifications();
  const updated = current.filter(n => n.id !== id);
  saveRiderNotifications(updated);
  return updated;
}
