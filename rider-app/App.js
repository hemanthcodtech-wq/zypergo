import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  View,
  StatusBar,
  BackHandler,
  Text,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  Modal,
  Alert,
  Linking,
  Image,
  Animated,
  ToastAndroid,
  Platform,
  AppState,
  Dimensions,
  PermissionsAndroid
} from 'react-native';
import { WebView } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import * as Updates from 'expo-updates';
import LocationDisclosureModal from './src/components/LocationDisclosureModal';
import { floatingOverlayService } from './src/services/floatingOverlayService';
import {
  startBackgroundLocationTracking,
  stopBackgroundLocationTracking,
  setBackgroundTrackingCredentials
} from './src/services/backgroundLocationService';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const GOOGLE_WEB_CLIENT_ID = '435325462650-2ormagrttrufcs8o7d87qqhcdub4n81t.apps.googleusercontent.com';

const DEFAULT_URL = 'https://zypergo.com/rider';
const STORAGE_KEY = '@zypergo_rider_url';

export default function App() {
  const webViewRef = useRef(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [webViewKey, setWebViewKey] = useState(0);
  const [currentUrl, setCurrentUrl] = useState(DEFAULT_URL);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Instant native splash state (0ms display, zero white screen delay)
  const [showSplash, setShowSplash] = useState(true);
  const splashOpacity = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const splashDismissedRef = useRef(false);
  const tokenRef = useRef(null);
  const isCaptainOnlineRef = useRef(true);

  // Real-Time GPS Location Permission Modal State
  const [showGpsModal, setShowGpsModal] = useState(false);
  const [gpsDenied, setGpsDenied] = useState(false);

  // Rapido-Style Floating PiP Navigation Overlay Order State
  const [floatingPipOrder, setFloatingPipOrder] = useState(null);
  const activeDeliveryOrderRef = useRef(null);
  const [isPipMode, setIsPipMode] = useState(false);
  const jobAlertsRef = useRef(true);
  const gpsBackgroundRef = useRef(true);

  const hasPromptedGpsRef = useRef(false);

  // Prompt Play Store Prominent Disclosure + GPS Location ONLY after Captain logs in, and NEVER re-ask once granted
  const checkAndPromptGps = async () => {
    if (hasPromptedGpsRef.current) return;
    if (Platform.OS === 'android') {
      try {
        const fineGranted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
        const needsBgCheck = Platform.Version >= 29 && PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION;
        const bgGranted = needsBgCheck
          ? await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION)
          : true;
        if (fineGranted && bgGranted) {
          hasPromptedGpsRef.current = true;
          setShowGpsModal(false);
          setGpsDenied(false);
          return;
        }
        hasPromptedGpsRef.current = true;
        setShowGpsModal(true);
      } catch (e) {
        hasPromptedGpsRef.current = true;
        setShowGpsModal(true);
      }
    }
  };

  const handleAllowGps = async () => {
    setShowGpsModal(false);
    if (Platform.OS === 'android') {
      try {
        const results = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION
        ]);
        const isGranted = results[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] === PermissionsAndroid.RESULTS.GRANTED;
        if (isGranted) {
          // Request Background Location ("Allow all the time") after Foreground permission is granted
          if (Platform.Version >= 29 && PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION) {
            try {
              const bgAlready = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION);
              if (!bgAlready) {
                await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION);
              }
            } catch (_) {}
          }
          setGpsDenied(false);
          if (ToastAndroid && ToastAndroid.show) {
            ToastAndroid.show('GPS Location Granted • Live Tracking Active', ToastAndroid.SHORT);
          }
          if (webViewRef.current) {
            webViewRef.current.injectJavaScript(`
              (function() {
                try {
                  if (window.__onGpsPermissionGranted) window.__onGpsPermissionGranted();
                } catch(e) {}
              })();
              true;
            `);
          }
        } else {
          setGpsDenied(true);
        }
      } catch (err) {
        setGpsDenied(true);
      }
    }
  };

  const handleDenyGps = () => {
    setShowGpsModal(false);
    setGpsDenied(true);
    if (ToastAndroid && ToastAndroid.show) {
      ToastAndroid.show('GPS is off. Location is required for orders.', ToastAndroid.LONG);
    }
  };

  // Monitor AppState: Show native floating overlay over external apps (Maps/Home) & hide when active
  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextAppState) => {
      if (nextAppState === 'background' || nextAppState === 'inactive') {
        // Show native floating overlay card on top of Google Maps / Home screen if active delivery
        if (activeDeliveryOrderRef.current) {
          floatingOverlayService.show(activeDeliveryOrderRef.current);
        }

        if (gpsBackgroundRef.current) {
          try {
            await Notifications.scheduleNotificationAsync({
              identifier: 'CAPTAIN_ONLINE_OVERLAY',
              content: {
                title: '🟢 ZyperGo Captain • LIVE GPS STREAMING',
                body: 'Broadcasting real-time vehicle location • Tap to return to app',
                sticky: true,
                autoDismiss: false,
                priority: Notifications.AndroidNotificationPriority.MAX,
                sound: false
              },
              trigger: null
            });
          } catch (e) {}
        }
      } else if (nextAppState === 'active') {
        // Inside the app, dashboard stays 100% clean with NO floating card
        floatingOverlayService.hide();

        try {
          await Notifications.dismissNotificationAsync('CAPTAIN_ONLINE_OVERLAY');
        } catch (e) {}

        // Sync order status from backend when returning to foreground
        if (webViewRef.current) {
          webViewRef.current.injectJavaScript(`
            (function() {
              try {
                if (window.__onSyncOrders) window.__onSyncOrders();
                window.dispatchEvent(new CustomEvent('zypergo_refresh_orders'));
              } catch(e) {}
            })();
            true;
          `);
        }
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // Suppress browser "The page at https://zypergo.com says:" alert dialogs in WebView
  const INJECTED_SUPPRESS_ALERTS = `
    (function() {
      try {
        window.__ZYPERGO_NATIVE_MAILTO__ = true;
        window.alert = function(msg) {
          console.warn('[WebView Native Alert Suppressed]:', msg);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('zypergo_toast', { detail: { message: msg, type: 'error' } }));
          }
        };
        window.addEventListener('error', function(evt) {
          try {
            var msg = (evt && evt.message) ? String(evt.message) : '';
            if (msg && msg.indexOf('ResizeObserver') === -1 && msg.indexOf('Script error') === -1) {
              var loc = (evt && evt.filename ? evt.filename : '') + ':' + (evt && evt.lineno ? evt.lineno : '');
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'WEBVIEW_DEBUG_ERROR', message: msg + ' (' + loc + ')' }));
              }
            }
          } catch (e) {}
        });
      } catch (e) {}
    })();
    true;
  `;

  const sendTokenToWebView = (token) => {
    const pushToken = token || tokenRef.current;
    if (!webViewRef.current || !pushToken) return;
    const js = `
      (function() {
        try {
          if (window.__onNativeFcmToken) {
            window.__onNativeFcmToken(${JSON.stringify(pushToken)});
          }
          window.postMessage(JSON.stringify({ type: 'FCM_TOKEN', token: ${JSON.stringify(pushToken)} }), '*');
        } catch (e) {}
      })();
      true;
    `;
    webViewRef.current.injectJavaScript(js);
  };

  // Configure Android High-Priority Order Buzzer Notification Channel & Register FCM
  useEffect(() => {
    async function configureNotifications() {
      try {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('order_buzzer', {
            name: 'Order Alerts (Buzzer)',
            importance: Notifications.AndroidImportance.MAX,
            sound: 'order_buzzer.wav',
            vibrationPattern: [0, 800, 400, 800],
            enableVibrate: true,
            enableLights: true,
            lightColor: '#FFB703',
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
            bypassDnd: true,
          });
        }

        if (Device.isDevice) {
          const { status: existingStatus } = await Notifications.getPermissionsAsync();
          let finalStatus = existingStatus;
          if (existingStatus !== 'granted') {
            const { status } = await Notifications.requestPermissionsAsync();
            finalStatus = status;
          }
          if (finalStatus === 'granted') {
            const tokenData = await Notifications.getDevicePushTokenAsync();
            const token = tokenData?.data;
            if (token) {
              tokenRef.current = token;
              sendTokenToWebView(token);
            }
          }
        }
      } catch (err) {
        console.warn('Notifications configuration notice:', err?.message);
      }
    }

    configureNotifications();
  }, []);

  // Dev URL modal state
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState('');

  const dismissSplash = () => {
    if (splashDismissedRef.current) return;
    splashDismissedRef.current = true;
    Animated.timing(splashOpacity, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setShowSplash(false));
  };

  const handleWebViewLoadEnd = () => {
    // Sync token immediately; let React's APP_READY message (posted after first full painted frame)
    // dismiss the splash so the UI appears all at once with zero progressive pop-in.
    if (tokenRef.current) {
      sendTokenToWebView(tokenRef.current);
    }
  };

  // Check for OTA Updates on launch & whenever returning to foreground (1-tap Update Now prompt)
  const otaPromptedRef = useRef(false);
  useEffect(() => {
    if (__DEV__) return;
    const checkOtaUpdate = async () => {
      if (otaPromptedRef.current) return;
      try {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          otaPromptedRef.current = true;
          await Updates.fetchUpdateAsync();
          Alert.alert(
            'Update Available',
            'A new version of ZyperGo Captain is ready! Tap "Update Now" to restart and apply the latest features & fixes.',
            [
              {
                text: 'Later',
                style: 'cancel',
                onPress: () => { otaPromptedRef.current = false; }
              },
              {
                text: 'Update Now',
                onPress: () => {
                  Updates.reloadAsync().catch(() => {});
                }
              }
            ],
            { cancelable: false }
          );
        }
      } catch (e) {}
    };

    checkOtaUpdate();
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        checkOtaUpdate();
      }
    });
    return () => appStateSub.remove();
  }, []);

  // 1. Splash screen animation with safety fallback timer (zero white screen)
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 2500,
      useNativeDriver: false,
    }).start();

    const timer = setTimeout(() => {
      dismissSplash();
    }, 3500);

    return () => clearTimeout(timer);
  }, []);

  // 2. Load saved custom URL if any
  useEffect(() => {
    (async () => {
      try {
        const savedUrl = await AsyncStorage.getItem(STORAGE_KEY);
        if (savedUrl) {
          setCurrentUrl(savedUrl);
          setCustomUrlInput(savedUrl);
        } else {
          setCustomUrlInput(DEFAULT_URL);
        }
      } catch (e) {
        setCustomUrlInput(DEFAULT_URL);
      }
    })();
  }, []);

  // 3. Configure 100% Native In-App Google Sign-In (no browser redirection)
  useEffect(() => {
    try {
      GoogleSignin.configure({
        webClientId: GOOGLE_WEB_CLIENT_ID,
        offlineAccess: false,
      });
    } catch (e) {
      console.warn('GoogleSignin configure notice:', e?.message);
    }
  }, []);

  const sendGoogleResultToWebView = (payload) => {
    if (!webViewRef.current) return;
    const js = `
      (function() {
        try {
          if (window.__onNativeGoogleAuthResult) {
            window.__onNativeGoogleAuthResult(${JSON.stringify(payload)});
          }
        } catch (e) {}
      })();
      true;
    `;
    webViewRef.current.injectJavaScript(js);
  };

  const handleNativeGoogleSignIn = async () => {
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      // Sign out first so Android always shows all Google accounts on the device
      try {
        await GoogleSignin.signOut();
      } catch (_) {}
      const response = await GoogleSignin.signIn();
      if (response?.type === 'cancelled') {
        sendGoogleResultToWebView({ success: false, cancelled: true });
        return;
      }
      const tokens = await GoogleSignin.getTokens().catch(() => ({}));
      const idToken = response?.data?.idToken || response?.idToken || tokens?.idToken || '';
      const accessToken = tokens?.accessToken || '';
      if (!idToken && !accessToken) {
        sendGoogleResultToWebView({
          success: false,
          error: 'Google Sign-In did not return a token. Verify Android OAuth Client ID and SHA-1 in Google Cloud Console.',
        });
        return;
      }
      sendGoogleResultToWebView({
        success: true,
        idToken,
        accessToken,
        user: response?.data?.user || response?.user || null,
      });
    } catch (error) {
      if (error?.code === statusCodes.SIGN_IN_CANCELLED) {
        sendGoogleResultToWebView({ success: false, cancelled: true });
        return;
      }
      const msg =
        error?.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE
          ? 'Google Play Services is not available or outdated on this device.'
          : (error?.message || 'Native Google Sign-In failed.');
      sendGoogleResultToWebView({ success: false, error: msg });
    }
  };

  // 4. Android hardware back button & edge swipe gesture with SPA route support
  const lastBackPressTime = useRef(0);

  const handleMessage = async (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data?.type === 'CAPTAIN_LOGGED_IN') {
        checkAndPromptGps();
        return;
      }
      if (data?.type === 'CAPTAIN_LOGGED_OUT') {
        hasPromptedGpsRef.current = false;
        setShowGpsModal(false);
        activeDeliveryOrderRef.current = null;
        floatingOverlayService.hide();
        stopBackgroundLocationTracking();
        return;
      }
      if (data?.type === 'SETTINGS_UPDATE') {
        const { key, value } = data;
        if (key === 'jobAlerts') {
          jobAlertsRef.current = !!value;
          if (ToastAndroid && ToastAndroid.show) {
            ToastAndroid.show(value ? 'Job alerts & sounds active' : 'Job alerts silenced', ToastAndroid.SHORT);
          }
        }
        if (key === 'gpsBackground') {
          gpsBackgroundRef.current = !!value;
          if (!value) {
            Notifications.dismissNotificationAsync('CAPTAIN_NAVIGATION_OVERLAY').catch(() => {});
            Notifications.dismissNotificationAsync('CAPTAIN_ONLINE_OVERLAY').catch(() => {});
          }
          if (ToastAndroid && ToastAndroid.show) {
            ToastAndroid.show(value ? 'High-accuracy GPS active' : 'Background GPS routing paused', ToastAndroid.SHORT);
          }
        }
        return;
      }
      if (data?.type === 'APP_READY') {
        dismissSplash();
        return;
      }
      if (data?.type === 'NEW_ORDER_NOTIFICATION') {
        if (jobAlertsRef.current) {
          Notifications.scheduleNotificationAsync({
            identifier: data.bookingId ? `NEW_ORDER_${data.bookingId}` : undefined,
            content: {
              title: data.title || '📦 New ZyperGo Order!',
              body: data.body || 'Tap to view pickup & payout details',
              sound: 'order_buzzer.wav',
              priority: Notifications.AndroidNotificationPriority.MAX,
              vibrate: [0, 800, 400, 800],
              data: { screen: 'dashboard', bookingId: data.bookingId }
            },
            trigger: null,
            ...(Platform.OS === 'android' ? { channelId: 'order_buzzer' } : {})
          }).catch(() => {});
        }
        return;
      }
      if (data?.type === 'WALLET_NOTIFICATION' || data?.type === 'EXTERNAL_NOTIFICATION') {
        Notifications.scheduleNotificationAsync({
          content: {
            title: data.title || 'ZyperGo Captain Notification',
            body: data.body || '',
            sound: true,
            priority: Notifications.AndroidNotificationPriority.HIGH,
            vibrate: [0, 250, 250, 250],
            data: data.data || {}
          },
          trigger: null
        }).catch(() => {});

        if (ToastAndroid && ToastAndroid.show) {
          ToastAndroid.show(`${data.title}\n${data.body}`, ToastAndroid.LONG);
        }
        return;
      }
      if (data?.type === 'REQUEST_GPS_DISCLOSURE' || data?.type === 'REQUEST_BACKGROUND_GPS_DISCLOSURE') {
        hasPromptedGpsRef.current = false;
        checkAndPromptGps();
        return;
      }
      if (data?.type === 'CAPTAIN_ONLINE_STATUS') {
        isCaptainOnlineRef.current = !!data.isOnline;
        if (!data.isOnline) {
          Notifications.dismissNotificationAsync('CAPTAIN_ONLINE_OVERLAY').catch(() => {});
        }
        return;
      }
      if (data?.type === 'GET_FCM_TOKEN') {
        if (tokenRef.current) {
          sendTokenToWebView(tokenRef.current);
        }
        return;
      }
      if (data?.type === 'OPEN_NAVIGATION') {
        const { lat, lng, address, orderId, orderNumber, customerName, status, etaMins, distanceKm } = data;
        const hasCoords = lat !== null && lng !== null && lat !== undefined && lng !== undefined && !isNaN(Number(lat)) && !isNaN(Number(lng)) && Number(lat) !== 0 && Number(lng) !== 0;

        const orderPayload = {
          orderId: orderId || 'ORDER',
          id: orderId || 'ORDER',
          orderNumber: orderNumber || '66601',
          customerName: customerName || 'Customer',
          name: customerName || 'Customer',
          address: address || '',
          lat: hasCoords ? Number(lat) : null,
          lng: hasCoords ? Number(lng) : null,
          status: status || 'enroute',
          etaMins: etaMins || '2',
          distanceKm: distanceKm || '0.8',
          apiBaseUrl: 'https://zypergo.com'
        };

        // Cache active order for background overlay & start native Android Background GPS
        activeDeliveryOrderRef.current = orderPayload;
        if (orderId) {
          startBackgroundLocationTracking([orderId]);
        }

        const launchGoogleMaps = () => {
          // Trigger High-Priority Sticky Notification for Background GPS Streaming
          Notifications.scheduleNotificationAsync({
            identifier: 'CAPTAIN_NAVIGATION_OVERLAY',
            content: {
              title: '🚚 Live Navigation Active',
              body: `Navigating to ${customerName || 'Customer'} - Order #${orderNumber || '66601'}. Tap to return to Captain Dashboard.`,
              sticky: true,
              autoDismiss: false,
              priority: Notifications.AndroidNotificationPriority.MAX,
              sound: false,
              data: { screen: 'delivery' }
            },
            trigger: null
          }).catch(() => {});

          if (hasCoords) {
            const navUrl = `google.navigation:q=${Number(lat)},${Number(lng)}&mode=d`;
            Linking.canOpenURL(navUrl).then((supported) => {
              if (supported) {
                return Linking.openURL(navUrl);
              }
              return Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${Number(lat)},${Number(lng)}&travelmode=driving`);
            }).catch(() => {
              Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${Number(lat)},${Number(lng)}&travelmode=driving`).catch(() => {});
            });
          } else if (address) {
            const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}&travelmode=driving`;
            Linking.openURL(dirUrl).catch(() => {});
          }
        };

        // Check Native Android Overlay Permission (SYSTEM_ALERT_WINDOW) FIRST before opening Google Maps
        let hasPerm = true;
        try {
          hasPerm = await floatingOverlayService.hasPermission();
        } catch (e) {
          hasPerm = true;
        }

        if (!hasPerm) {
          Alert.alert(
            'Allow "Display over other apps"',
            'Please turn ON "Display over other apps" permission for ZyperGo Captain so the floating order bubble appears on top of Google Maps.\n\n(Note: On Android 13+, if toggle is greyed out: App Info ➔ ⋮ ➔ Allow restricted settings)',
            [
              {
                text: 'Open Maps Anyway',
                style: 'cancel',
                onPress: launchGoogleMaps
              },
              {
                text: 'Allow Now',
                onPress: () => floatingOverlayService.requestPermission()
              }
            ]
          );
          return;
        }

        floatingOverlayService.show(orderPayload);
        launchGoogleMaps();
        return;
      }
      if (data?.type === 'ACTIVE_DELIVERY_ORDERS') {
        const ids = Array.isArray(data.orderIds) ? data.orderIds : [];
        if (data.token) {
          setBackgroundTrackingCredentials({ token: data.token, apiBase: 'https://zypergo.com' });
        }
        if (ids.length > 0) {
          startBackgroundLocationTracking(ids);
        } else {
          stopBackgroundLocationTracking();
          activeDeliveryOrderRef.current = null;
          floatingOverlayService.hide();
        }
        return;
      }
      if (data?.type === 'WEBVIEW_DEBUG_ERROR') {
        console.warn('[WebView JS Error]:', data.message);
        if (ToastAndroid && ToastAndroid.show && data.message) {
          ToastAndroid.show(String(data.message).slice(0, 120), ToastAndroid.LONG);
        }
        return;
      }
      if (data?.type === 'ORDER_STATUS_SYNC') {
        if (activeDeliveryOrderRef.current && (!data.orderId || String(activeDeliveryOrderRef.current.orderId) === String(data.orderId))) {
          activeDeliveryOrderRef.current = {
            ...activeDeliveryOrderRef.current,
            status: data.status || activeDeliveryOrderRef.current.status
          };
        }
        return;
      }
      if (data?.type === 'ORDER_COMPLETED' || data?.type === 'DELIVERY_COMPLETED') {
        activeDeliveryOrderRef.current = null;
        floatingOverlayService.hide();
        stopBackgroundLocationTracking();
        return;
      }
      if (data?.type === 'GOOGLE_SIGN_IN') {
        handleNativeGoogleSignIn();
        return;
      }
      if (data?.type === 'EXIT_APP') {
        const now = Date.now();
        if (now - lastBackPressTime.current < 2000) {
          BackHandler.exitApp();
        } else {
          lastBackPressTime.current = now;
          if (ToastAndroid && ToastAndroid.show) {
            ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
          }
        }
      }
    } catch (e) {}
  };

  useEffect(() => {
    const onBackPress = () => {
      if (webViewRef.current) {
        webViewRef.current.injectJavaScript(`
          (function() {
            if (window.__handleAppBack) {
              window.__handleAppBack();
            } else if (window.history.length > 1) {
              window.history.back();
            } else {
              window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'EXIT_APP' }));
            }
          })();
          true;
        `);
        return true; // We handled the back navigation inside SPA
      }
      return false;
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backHandler.remove();
  }, []);

  const handleSaveCustomUrl = async () => {
    try {
      let trimmed = customUrlInput.trim();
      if (!trimmed) trimmed = DEFAULT_URL;
      if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
        trimmed = 'http://' + trimmed;
      }
      await AsyncStorage.setItem(STORAGE_KEY, trimmed);
      setCurrentUrl(trimmed);
      setShowConfigModal(false);
      setHasError(false);
      if (webViewRef.current) {
        webViewRef.current.reload();
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to save URL');
    }
  };

  const handleResetDefaultUrl = async () => {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
      setCurrentUrl(DEFAULT_URL);
      setCustomUrlInput(DEFAULT_URL);
      setShowConfigModal(false);
      setHasError(false);
      if (webViewRef.current) {
        webViewRef.current.reload();
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to reset URL');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" translucent={false} />

      <View style={styles.webViewContainer}>
        <WebView
          key={webViewKey}
          ref={webViewRef}
          source={{ uri: currentUrl }}
          style={styles.webView}
          userAgent="Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36 ZyperGoRider/1.0"
          injectedJavaScriptBeforeContentLoaded={INJECTED_SUPPRESS_ALERTS}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          geolocationEnabled={true}
          allowFileAccess={true}
          allowFileAccessFromFileURLs={true}
          allowUniversalAccessFromFileURLs={true}
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          mixedContentMode="always"
          androidHardwareAccelerationDisabled={false}
          androidLayerType="none"
          cacheEnabled={true}
          cacheMode="LOAD_DEFAULT"
          incognito={false}
          thirdPartyCookiesEnabled={true}
          sharedCookiesEnabled={true}
          setSupportMultipleWindows={false}
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          overScrollMode="never"
          originWhitelist={['*']}
          onMessage={handleMessage}
          onNavigationStateChange={(navState) => {
            setCanGoBack(navState.canGoBack);
            const navUrl = (navState?.url || '').toLowerCase();
            if (
              navUrl.includes('/dashboard') ||
              navUrl.includes('/earnings') ||
              navUrl.includes('/history') ||
              navUrl.includes('/profile')
            ) {
              checkAndPromptGps();
            }
          }}
          onShouldStartLoadWithRequest={(request) => {
            const url = request?.url || '';
            const lowerUrl = url.toLowerCase();

            // 1. Google Maps & Turn-by-Turn GPS Navigation
            if (lowerUrl.startsWith('google.navigation:') || lowerUrl.startsWith('geo:')) {
              Linking.openURL(url).catch(() => {});
              return false;
            }
            if (lowerUrl.includes('google.com/maps') || lowerUrl.includes('maps.google.com') || lowerUrl.includes('goo.gl/maps')) {
              try {
                const urlObj = new URL(url);
                const dest = urlObj.searchParams.get('destination') || urlObj.searchParams.get('q');
                if (dest) {
                  const navUrl = `google.navigation:q=${encodeURIComponent(dest)}&mode=d`;
                  Linking.openURL(navUrl).catch(() => Linking.openURL(url).catch(() => {}));
                  return false;
                }
              } catch (e) {}
              Linking.openURL(url).catch(() => {});
              return false;
            }

            // 2. Open external UPI, mailto, tel, and messaging apps in native Android/iOS handlers
            const externalSchemes = ['upi:', 'tez:', 'phonepe:', 'paytmmp:', 'bhim:', 'credpay:', 'intent:', 'mailto:', 'tel:', 'sms:', 'whatsapp:'];
            const isExternalDeepLink = externalSchemes.some((scheme) => lowerUrl.startsWith(scheme));
            if (isExternalDeepLink) {
              Linking.openURL(url).catch(() => {});
              return false;
            }
            return true;
          }}
          onLoadEnd={handleWebViewLoadEnd}
          onRenderProcessGone={() => {
            setHasError(false);
            setWebViewKey((k) => k + 1);
            return true;
          }}
          onContentProcessDidTerminate={() => {
            setHasError(false);
            setWebViewKey((k) => k + 1);
          }}
          onError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            if (nativeEvent.description && nativeEvent.description.includes('net::ERR_NAME_NOT_RESOLVED')) {
              setHasError(true);
              setErrorMessage('Cannot resolve server address. Check your internet connection.');
            } else if (nativeEvent.description && nativeEvent.description.includes('net::ERR_CONNECTION_REFUSED')) {
              setHasError(true);
              setErrorMessage('Connection refused. Verify server is online.');
            }
          }}
        />

        {/* Instant Native Splash Screen (Loads at 0ms, eliminates initial white screen) */}
        {showSplash && (
          <Animated.View style={[styles.splashOverlay, { opacity: splashOpacity }]} pointerEvents="none">
            <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
            <View style={styles.splashContent}>
              <View style={styles.splashLogoContainer}>
                <Image 
                  source={require('./assets/splash-logo.png')} 
                  style={styles.splashLogo} 
                  resizeMode="contain" 
                />
              </View>
            </View>
          </Animated.View>
        )}

        {/* Friendly Error Screen */}
        {hasError && (
          <View style={styles.errorOverlay}>
            <View style={styles.errorCard}>
              <View style={styles.errorIconCircle}>
                <Text style={styles.errorIconText}>⚠️</Text>
              </View>
              <Text style={styles.errorTitle}>Connection Failed</Text>
              <Text style={styles.errorSubtitle}>
                {errorMessage || 'Unable to reach Captain App partner portal.'}
              </Text>
              <Text style={styles.errorUrl}>URL: {currentUrl}</Text>

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => {
                  setHasError(false);
                  if (webViewRef.current) {
                    webViewRef.current.reload();
                  }
                }}
              >
                <Text style={styles.primaryButtonText}>Retry Connection</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => setShowConfigModal(true)}
              >
                <Text style={styles.secondaryButtonText}>Configure Server URL</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

{/* Native Android Floating Screen Overlay handled in background by FloatingOverlayService */}

      {/* Google Play Store Compliant Prominent Disclosure for Location & Background Tracking */}
      <LocationDisclosureModal
        visible={showGpsModal}
        mode="background"
        onAccept={handleAllowGps}
        onDecline={handleDenyGps}
      />

      {/* Dev IP Config Modal */}
      <Modal visible={showConfigModal} transparent={true} animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Server Configuration</Text>
            <Text style={styles.modalDesc}>
              Set the Captain App endpoint. You can use production (https://zypergo.com/rider) or your local laptop IP (e.g. http://192.168.1.15:8082).
            </Text>

            <TextInput
              style={styles.modalInput}
              value={customUrlInput}
              onChangeText={setCustomUrlInput}
              placeholder="e.g. https://zypergo.com/rider"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={styles.modalButtonsRow}>
              <TouchableOpacity
                style={[styles.modalButton, styles.resetButton]}
                onPress={handleResetDefaultUrl}
              >
                <Text style={styles.resetButtonText}>Default</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowConfigModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleSaveCustomUrl}
              >
                <Text style={styles.saveButtonText}>Save & Load</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  webViewContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#FFFFFF',
  },
  webView: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  splashOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    zIndex: 999,
  },
  splashContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLogoContainer: {
    width: 280,
    height: 280,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLogo: {
    width: '100%',
    height: '100%',
  },
  splashBrand: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.2,
    textTransform: 'capitalize',
    textAlign: 'center',
  },
  splashFooter: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 20,
  },
  progressBarTrack: {
    width: 180,
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FFB703',
    borderRadius: 2,
  },
  splashLoadingText: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 20,
  },
  errorCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  errorIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  errorIconText: {
    fontSize: 28,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },
  errorSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 12,
  },
  errorUrl: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: 20,
    backgroundColor: '#F1F5F9',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  primaryButton: {
    width: '100%',
    backgroundColor: '#D97706',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    width: '100%',
    backgroundColor: '#F1F5F9',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },
  modalDesc: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 16,
    lineHeight: 18,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 16,
  },
  modalButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  modalButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  cancelButton: {
    backgroundColor: '#F1F5F9',
  },
  cancelButtonText: {
    color: '#475569',
    fontWeight: '600',
    fontSize: 13,
  },
  resetButton: {
    backgroundColor: '#FEF3C7',
  },
  resetButtonText: {
    color: '#92400E',
    fontWeight: '600',
    fontSize: 13,
  },
  saveButton: {
    backgroundColor: '#D97706',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  gpsModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  gpsModalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
  },
  gpsIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 3,
    borderColor: '#FDE68A',
  },
  gpsModalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8,
  },
  gpsDisclosureBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    letterSpacing: 0.8,
    marginBottom: 8,
    overflow: 'hidden',
  },
  gpsModalDesc: {
    fontSize: 12.5,
    color: '#334155',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 12,
    fontWeight: '600',
  },
  gpsBulletsBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
    gap: 6,
  },
  gpsBulletItem: {
    fontSize: 11.5,
    color: '#475569',
    lineHeight: 16.5,
  },
  gpsBulletBold: {
    fontWeight: '800',
    color: '#0F172A',
  },
  gpsPolicyNote: {
    fontSize: 10.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 15,
    marginBottom: 16,
  },
  gpsModalActions: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },
  gpsDenyButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsDenyText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  gpsAllowButton: {
    flex: 1.3,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  gpsAllowText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  floatingPipCard: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 24 : 16,
    left: 14,
    right: 14,
    backgroundColor: '#0F172A',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    borderWidth: 1.5,
    borderColor: '#FFB703',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 25,
    zIndex: 99999,
  },
  floatingPipHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    paddingBottom: 6,
  },
  floatingPipLiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  floatingPipPulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22C55E',
  },
  floatingPipLiveText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  floatingPipGpsTag: {
    color: '#FFB703',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  floatingPipMapsIconBtn: {
    backgroundColor: 'rgba(255, 183, 3, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 183, 3, 0.4)',
  },
  floatingPipMapsIconText: {
    color: '#FFB703',
    fontSize: 11,
    fontWeight: '700',
  },
  floatingPipCloseBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  floatingPipBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  floatingPipOrderTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 2,
  },
  floatingPipStatusEnroute: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '700',
  },
  floatingPipSubEnroute: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '500',
  },
  floatingPipStatusArrived: {
    color: '#22C55E',
    fontSize: 12,
    fontWeight: '700',
  },
  floatingPipSubArrived: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '500',
  },
  floatingPipArrivedBtn: {
    backgroundColor: '#059669',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 24,
    elevation: 4,
  },
  floatingPipArrivedBtnText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13,
    letterSpacing: 0.5,
  },
  floatingPipReachedBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    elevation: 4,
  },
  floatingPipReachedBtnText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 12.5,
    letterSpacing: 0.5,
  },
});
