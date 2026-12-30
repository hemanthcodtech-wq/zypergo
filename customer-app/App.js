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
  Vibration,
  Platform,
  PermissionsAndroid,
  FlatList,
} from 'react-native';
import { WebView } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import * as Notifications from 'expo-notifications';
import * as Updates from 'expo-updates';
import * as Contacts from 'expo-contacts';
import LocationDisclosureModal from './src/components/LocationDisclosureModal';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const GOOGLE_WEB_CLIENT_ID = '435325462650-2ormagrttrufcs8o7d87qqhcdub4n81t.apps.googleusercontent.com';

const DEFAULT_URL = 'https://zypergo.com/customer';
const STORAGE_KEY = '@zypergo_customer_url';

export default function App() {
  const webViewRef = useRef(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [currentUrl, setCurrentUrl] = useState(DEFAULT_URL);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [webViewKey, setWebViewKey] = useState(0);

  // Instant native splash state (0ms display, zero white screen delay)
  const [showSplash, setShowSplash] = useState(true);
  const splashOpacity = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const splashDismissedRef = useRef(false);

  // Dev URL modal state
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [showLocationDisclosure, setShowLocationDisclosure] = useState(false);

  // Crash-proof full-screen Contacts Picker page state (instant 1-tap open + cached)
  const [showContactsModal, setShowContactsModal] = useState(false);
  const [contactsList, setContactsList] = useState([]);
  const [contactSearch, setContactSearch] = useState('');
  const [loadingContacts, setLoadingContacts] = useState(false);

  const sendLocationResultToWebView = (granted) => {
    if (!webViewRef.current) return;
    webViewRef.current.injectJavaScript(`
      (function() {
        try {
          if (window.__onCustomerLocationDisclosureResult) {
            window.__onCustomerLocationDisclosureResult({ granted: ${Boolean(granted)} });
          }
        } catch (e) {}
      })();
      true;
    `);
  };

  const handleRequestForegroundLocation = async () => {
    if (Platform.OS !== 'android') {
      sendLocationResultToWebView(true);
      return;
    }
    try {
      const fineGranted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
      if (fineGranted) {
        sendLocationResultToWebView(true);
        return;
      }
    } catch (_) {}
    setShowLocationDisclosure(true);
  };

  const handleAcceptCustomerLocation = async () => {
    setShowLocationDisclosure(false);
    if (Platform.OS !== 'android') {
      sendLocationResultToWebView(true);
      return;
    }
    try {
      // Customer app ONLY requests foreground location (NEVER background location)
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION
      ]);
      const granted =
        results[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] === PermissionsAndroid.RESULTS.GRANTED ||
        results[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] === PermissionsAndroid.RESULTS.GRANTED;
      sendLocationResultToWebView(granted);
    } catch (_) {
      sendLocationResultToWebView(false);
    }
  };

  const handleDeclineCustomerLocation = () => {
    setShowLocationDisclosure(false);
    sendLocationResultToWebView(false);
  };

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
    // Wait for React's APP_READY message (posted after first full painted frame)
    // so the UI appears all at once with zero progressive pop-in.
    // Safety fallback timer (4.5s) in useEffect guarantees splash always dismisses.
  };

  // 1. Splash screen animation with safety fallback timer (zero white screen)
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 2500,
      useNativeDriver: false,
    }).start();

    const timer = setTimeout(() => {
      dismissSplash();
    }, 4500);

    return () => clearTimeout(timer);
  }, []);

  // 1b. Check for OTA Updates on launch & whenever returning to foreground (1-tap Update Now prompt)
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
            'A new version of ZyperGo is ready! Tap "Update Now" to restart and apply the latest features & fixes.',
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

  // Setup Android notification channel & request POST_NOTIFICATIONS permission
  useEffect(() => {
    (async () => {
      try {
        if (Platform.OS === 'android') {
          if (Platform.Version >= 33) {
            await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
          }
          await Notifications.setNotificationChannelAsync('zypergo_customer_orders', {
            name: 'Order Updates',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 300, 150, 300],
            lightColor: '#006D77',
            sound: 'default',
          });
        }
        const { status } = await Notifications.getPermissionsAsync();
        if (status !== 'granted') {
          await Notifications.requestPermissionsAsync();
        }
      } catch (e) {}
    })();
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

  const handleMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data?.type === 'APP_READY') {
        dismissSplash();
        return;
      }
      if (data?.type === 'GOOGLE_SIGN_IN') {
        handleNativeGoogleSignIn();
        return;
      }
      if (data?.type === 'CUSTOMER_NOTIFICATION') {
        (async () => {
          try {
            await Notifications.scheduleNotificationAsync({
              content: {
                title: data.title || 'ZyperGo Update',
                body: data.body || '',
                sound: 'default',
                data: data.data || {},
              },
              trigger: null,
            });
          } catch (err) {}
        })();
        return;
      }
      if (data?.type === 'CAPTAIN_ARRIVED_NOTIFICATION') {
        try {
          if (Vibration && Vibration.vibrate) {
            Vibration.vibrate([0, 400, 200, 400]);
          }
          if (ToastAndroid && ToastAndroid.showWithGravity) {
            ToastAndroid.showWithGravity(
              '🔔 Captain Arrived! Your ZyperGo Captain is at your pickup location.',
              ToastAndroid.LONG,
              ToastAndroid.TOP
            );
          }
          Notifications.scheduleNotificationAsync({
            content: {
              title: 'Captain Arrived at Pickup!',
              body: 'Your ZyperGo Captain is waiting at your pickup location.',
              sound: 'default',
            },
            trigger: null,
          }).catch(() => {});
        } catch (err) {}
        return;
      }
      if (data?.type === 'REQUEST_FOREGROUND_LOCATION') {
        handleRequestForegroundLocation();
        return;
      }
      if (data?.type === 'PICK_CONTACT') {
        (async () => {
          try {
            // Open the full-screen page immediately on 1st tap
            setContactSearch('');
            setShowContactsModal(true);

            // If contacts are already loaded in memory, show them instantly (0ms)
            if (contactsList.length > 0) {
              setLoadingContacts(false);
              return;
            }

            setLoadingContacts(true);
            const perm = await Contacts.requestPermissionsAsync();
            if (perm.status !== 'granted') {
              setLoadingContacts(false);
              setShowContactsModal(false);
              Alert.alert(
                'Contacts Permission',
                'Allow contacts permission to pick a recipient, or enter the name and number manually.'
              );
              return;
            }
            const res = await Contacts.getContactsAsync({
              fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
              sort: Contacts.SortTypes.FirstName,
            });
            const seen = new Set();
            const items = [];
            for (const c of res?.data || []) {
              const name = (c.name || `${c.firstName || ''} ${c.lastName || ''}`).trim();
              const phones = Array.isArray(c.phoneNumbers) ? c.phoneNumbers : [];
              for (const p of phones) {
                const digits = String(p?.number || p?.digits || '').replace(/\D/g, '').slice(-10);
                if (digits.length >= 10 && !seen.has(digits)) {
                  seen.add(digits);
                  items.push({ id: `${c.id}-${digits}`, name: name || digits, phone: digits });
                }
              }
            }
            setContactsList(items);
            setLoadingContacts(false);
          } catch (err) {
            setLoadingContacts(false);
            setShowContactsModal(false);
            Alert.alert('Contacts', 'Could not load contacts. You can type the name and number manually.');
          }
        })();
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
      } catch (e) {}
    })();
    true;
  `;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" translucent={false} />

      <View style={styles.webViewContainer}>
        <WebView
          key={webViewKey}
          ref={webViewRef}
          source={{ uri: currentUrl }}
          style={styles.webView}
          userAgent="Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36 ZyperGoCustomer/1.0"
          injectedJavaScriptBeforeContentLoaded={INJECTED_SUPPRESS_ALERTS}
          javaScriptEnabled={true}
          javaScriptCanOpenWindowsAutomatically={true}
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
          setSupportMultipleWindows={true}
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          overScrollMode="never"
          originWhitelist={['*']}
          onMessage={handleMessage}
          onNavigationStateChange={(navState) => {
            setCanGoBack(navState.canGoBack);
          }}
          onShouldStartLoadWithRequest={(request) => {
            const url = request?.url || '';
            const externalSchemes = ['upi:', 'tez:', 'phonepe:', 'paytmmp:', 'bhim:', 'credpay:', 'intent:', 'mailto:', 'tel:', 'sms:', 'whatsapp:'];
            const isExternalDeepLink = externalSchemes.some((scheme) => url.toLowerCase().startsWith(scheme));

            // Open external UPI, mailto, tel, and messaging apps in native Android/iOS handlers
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
                {errorMessage || 'Unable to reach ZyperGo customer portal.'}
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

      {/* Foreground-Only Prominent Disclosure for Customer Locate Me */}
      <LocationDisclosureModal
        visible={showLocationDisclosure}
        onAccept={handleAcceptCustomerLocation}
        onDecline={handleDeclineCustomerLocation}
      />

      {/* Full-Screen Phonebook Page (1-tap instant open, crash-proof) */}
      <Modal
        visible={showContactsModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowContactsModal(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
          <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
          {/* Header */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 14,
              paddingVertical: 12,
              backgroundColor: '#FFFFFF',
              borderBottomWidth: 1,
              borderBottomColor: '#E2E8F0',
            }}
          >
            <TouchableOpacity
              onPress={() => setShowContactsModal(false)}
              style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ fontSize: 20, fontWeight: '900', color: '#0F172A' }}>←</Text>
            </TouchableOpacity>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ fontSize: 17, fontWeight: '900', color: '#0F172A' }}>Phonebook</Text>
              <Text style={{ fontSize: 11.5, fontWeight: '600', color: '#64748B' }}>
                {loadingContacts ? 'Loading contacts...' : `${contactsList.length} contacts available`}
              </Text>
            </View>
          </View>

          {/* Search Bar */}
          <View style={{ padding: 12, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }}>
            <TextInput
              value={contactSearch}
              onChangeText={setContactSearch}
              placeholder="Search name or mobile number..."
              placeholderTextColor="#94A3B8"
              style={{
                backgroundColor: '#F8FAFC',
                borderWidth: 1,
                borderColor: '#CBD5E1',
                borderRadius: 12,
                paddingHorizontal: 14,
                paddingVertical: 11,
                fontSize: 14,
                fontWeight: '700',
                color: '#0F172A',
              }}
            />
          </View>

          {/* Full-Height Contact List */}
          <FlatList
            data={contactsList.filter((c) => {
              const q = contactSearch.trim().toLowerCase();
              if (!q) return true;
              return c.name.toLowerCase().includes(q) || c.phone.includes(q);
            })}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 24 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  setShowContactsModal(false);
                  const payload = JSON.stringify({
                    type: 'CONTACT_PICKED',
                    name: item.name,
                    phone: item.phone,
                  });
                  webViewRef.current?.injectJavaScript(`
                    (function() {
                      try {
                        if (typeof window.__onZypergoContactPicked === 'function') {
                          window.__onZypergoContactPicked(${payload});
                        }
                      } catch (e) {}
                    })();
                    true;
                  `);
                }}
                style={{
                  paddingVertical: 13,
                  borderBottomWidth: 1,
                  borderBottomColor: '#E2E8F0',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: '#EFF6FF',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#0052CC' }}>
                    {(item.name || 'C').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14.5, fontWeight: '800', color: '#0F172A' }} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#64748B', marginTop: 2 }}>
                    {item.phone}
                  </Text>
                </View>
                <View style={{ backgroundColor: '#0052CC', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99 }}>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>Select</Text>
                </View>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <Text style={{ textAlign: 'center', color: '#94A3B8', fontWeight: '700', paddingVertical: 40 }}>
                {loadingContacts ? 'Loading your contacts...' : 'No matching contacts found.'}
              </Text>
            }
          />
        </SafeAreaView>
      </Modal>

      {/* Dev IP Config Modal */}
      <Modal visible={showConfigModal} transparent={true} animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Server Configuration</Text>
            <Text style={styles.modalDesc}>
              Set the ZyperGo customer app endpoint. You can use production (https://zypergo.com/customer) or your local laptop IP (e.g. http://192.168.1.15:8081).
            </Text>

            <TextInput
              style={styles.modalInput}
              value={customUrlInput}
              onChangeText={setCustomUrlInput}
              placeholder="e.g. https://zypergo.com/customer"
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
    backgroundColor: '#0052CC',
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
    backgroundColor: '#FEE2E2',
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
    backgroundColor: '#0052CC',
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
    backgroundColor: '#0052CC',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
