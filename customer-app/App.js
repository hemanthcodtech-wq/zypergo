import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  BackHandler,
  Linking,
} from 'react-native';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as Notifications from 'expo-notifications';
import * as Updates from 'expo-updates';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import StoryAdsOverlay from './src/components/StoryAdsOverlay';
import LocationDisclosureModal from './src/components/LocationDisclosureModal';
import LoginScreen from './src/screens/LoginScreen';
import SignupScreen from './src/screens/SignupScreen';
import HomeScreen from './src/screens/HomeScreen';
import ShipmentsScreen from './src/screens/ShipmentsScreen';
import TrackingScreen from './src/screens/TrackingScreen';
import BookingScreen from './src/screens/BookingScreen';
import ProfileScreen from './src/screens/ProfileScreen';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const GOOGLE_WEB_CLIENT_ID = '435325462650-2ormagrttrufcs8o7d87qqhcdub4n81t.apps.googleusercontent.com';

function CustomerMain() {
  const { ready, isAuthenticated } = useAuth();
  const [adsDone, setAdsDone] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup'
  const [pendingRefCode, setPendingRefCode] = useState('');
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'orders' | 'track' | 'profile'

  // Extract ?ref=CODE from incoming referral deep link and auto-open Signup with it
  useEffect(() => {
    const parseRefUrl = (url) => {
      if (!url || typeof url !== 'string') return;
      const match = url.match(/[?&]ref=([A-Za-z0-9_-]+)/i);
      if (match && match[1]) {
        setPendingRefCode(match[1].toUpperCase());
        setAuthMode('signup');
      }
    };
    Linking.getInitialURL().then(parseRefUrl).catch(() => {});
    const sub = Linking.addEventListener('url', (event) => parseRefUrl(event?.url));
    return () => sub?.remove?.();
  }, []);
  const [bookingModal, setBookingModal] = useState({ open: false, serviceType: null });
  const [trackedBooking, setTrackedBooking] = useState(null);

  // Play Store Prominent Disclosure Modal promise bridge
  const [showDisclosure, setShowDisclosure] = useState(false);
  const disclosureResolveRef = useRef(null);

  const requestLocationDisclosure = () =>
    new Promise((resolve) => {
      disclosureResolveRef.current = resolve;
      setShowDisclosure(true);
    });

  const handleDisclosureAccept = () => {
    setShowDisclosure(false);
    if (disclosureResolveRef.current) {
      disclosureResolveRef.current(true);
      disclosureResolveRef.current = null;
    }
  };

  const handleDisclosureDecline = () => {
    setShowDisclosure(false);
    if (disclosureResolveRef.current) {
      disclosureResolveRef.current(false);
      disclosureResolveRef.current = null;
    }
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (bookingModal.open) {
        setBookingModal({ open: false, serviceType: 'Intracity' });
        return true;
      }
      if (trackedBooking) {
        setTrackedBooking(null);
        return true;
      }
      if (activeTab !== 'home') {
        setActiveTab('home');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [bookingModal.open, trackedBooking, activeTab]);

  if (!adsDone) {
    return <StoryAdsOverlay onFinish={() => setAdsDone(true)} />;
  }

  if (!ready) {
    return <View style={styles.root} />;
  }

  if (!isAuthenticated) {
    return authMode === 'signup' ? (
      <SignupScreen
        initialReferralCode={pendingRefCode}
        onSwitchToLogin={() => setAuthMode('login')}
      />
    ) : (
      <LoginScreen onSwitchToSignup={() => setAuthMode('signup')} />
    );
  }

  if (bookingModal.open) {
    return (
      <SafeAreaView style={styles.root}>
        <BookingScreen
          initialServiceType={bookingModal.serviceType}
          onClose={() => setBookingModal({ open: false, serviceType: null })}
          onBooked={(newBooking) => {
            setBookingModal({ open: false, serviceType: null });
            setTrackedBooking(newBooking);
            setActiveTab('track');
          }}
          onRequestLocationDisclosure={requestLocationDisclosure}
        />
        <LocationDisclosureModal
          visible={showDisclosure}
          mode="foreground"
          onAccept={handleDisclosureAccept}
          onDecline={handleDisclosureDecline}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View style={styles.body}>
        {activeTab === 'home' && (
          <HomeScreen
            onNavigateTab={(t) => setActiveTab(t)}
            onOpenBooking={(svc = null) => setBookingModal({ open: true, serviceType: svc })}
            onOpenOrder={(ord) => {
              setTrackedBooking(ord);
              setActiveTab('track');
            }}
            onRequestLocationDisclosure={requestLocationDisclosure}
          />
        )}
        {activeTab === 'orders' && (
          <ShipmentsScreen
            onOpenOrder={(ord) => {
              setTrackedBooking(ord);
              setActiveTab('track');
            }}
          />
        )}
        {activeTab === 'track' && (
          <TrackingScreen
            initialBooking={trackedBooking}
            onBack={trackedBooking ? () => setTrackedBooking(null) : undefined}
          />
        )}
        {activeTab === 'profile' && <ProfileScreen />}
      </View>

      {/* Bottom Tab Bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('home')}>
          <Ionicons name={activeTab === 'home' ? 'home' : 'home-outline'} size={22} color={activeTab === 'home' ? '#0052CC' : '#94A3B8'} />
          <Text style={[styles.tabLabel, activeTab === 'home' && styles.tabLabelActive]}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('orders')}>
          <Ionicons name={activeTab === 'orders' ? 'cube' : 'cube-outline'} size={22} color={activeTab === 'orders' ? '#0052CC' : '#94A3B8'} />
          <Text style={[styles.tabLabel, activeTab === 'orders' && styles.tabLabelActive]}>Orders</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.bookFabWrap}
          onPress={() => setBookingModal({ open: true, serviceType: null })}
        >
          <View style={styles.bookFab}>
            <Ionicons name="add" size={26} color="#FFFFFF" />
          </View>
          <Text style={styles.bookFabLabel}>Book</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => {
            setTrackedBooking(null);
            setActiveTab('track');
          }}
        >
          <Ionicons name={activeTab === 'track' ? 'location' : 'location-outline'} size={22} color={activeTab === 'track' ? '#0052CC' : '#94A3B8'} />
          <Text style={[styles.tabLabel, activeTab === 'track' && styles.tabLabelActive]}>Track</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('profile')}>
          <Ionicons name={activeTab === 'profile' ? 'person' : 'person-outline'} size={22} color={activeTab === 'profile' ? '#0052CC' : '#94A3B8'} />
          <Text style={[styles.tabLabel, activeTab === 'profile' && styles.tabLabelActive]}>Profile</Text>
        </TouchableOpacity>
      </View>

      <LocationDisclosureModal
        visible={showDisclosure}
        mode="foreground"
        onAccept={handleDisclosureAccept}
        onDecline={handleDisclosureDecline}
      />
    </SafeAreaView>
  );
}

export default function App() {
  useEffect(() => {
    GoogleSignin.configure({
      webClientId: GOOGLE_WEB_CLIENT_ID,
      offlineAccess: false,
    });

    (async () => {
      try {
        if (!__DEV__ && Updates.isEnabled) {
          const check = await Updates.checkForUpdateAsync();
          if (check.isAvailable) {
            await Updates.fetchUpdateAsync();
            await Updates.reloadAsync();
          }
        }
      } catch {}
    })();
  }, []);

  return (
    <AuthProvider>
      <CustomerMain />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  body: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingVertical: 8,
    paddingBottom: 10,
  },
  tabItem: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  tabLabel: { fontSize: 10, fontWeight: '700', color: '#94A3B8', marginTop: 2 },
  tabLabelActive: { color: '#0052CC', fontWeight: '900' },
  bookFabWrap: { alignItems: 'center', justifyContent: 'center', flex: 1, marginTop: -22 },
  bookFab: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0052CC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    elevation: 5,
  },
  bookFabLabel: { fontSize: 10, fontWeight: '900', color: '#0052CC', marginTop: 2 },
});
