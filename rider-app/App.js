import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  BackHandler,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as Notifications from 'expo-notifications';
import * as Updates from 'expo-updates';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import LocationDisclosureModal from './src/components/LocationDisclosureModal';
import LoginScreen from './src/screens/LoginScreen';
import SignupScreen from './src/screens/SignupScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import EarningsScreen from './src/screens/EarningsScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import ProfileScreen from './src/screens/ProfileScreen';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const GOOGLE_WEB_CLIENT_ID = '435325462650-2ormagrttrufcs8o7d87qqhcdub4n81t.apps.googleusercontent.com';

function RiderMain() {
  const { ready, isAuthenticated, user } = useAuth();
  const [authScreen, setAuthScreen] = useState({ mode: 'login', signupType: 'Captain' });
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'earnings' | 'orders' | 'profile'
  const [showDisclosure, setShowDisclosure] = useState(false);
  const disclosureResolveRef = useRef(null);

  const isHelper = user?.riderDetails?.partnerMode === 'Helper';

  const requestBackgroundDisclosure = async () => {
    if (Platform.OS === 'android') {
      const fine = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
      const needsBg = Platform.Version >= 29 && PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION;
      const bg = needsBg ? await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION) : true;
      if (fine && bg) return true;
    }

    return new Promise((resolve) => {
      disclosureResolveRef.current = resolve;
      setShowDisclosure(true);
    });
  };

  const handleAcceptDisclosure = async () => {
    setShowDisclosure(false);
    let granted = true;
    if (Platform.OS === 'android') {
      const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
      granted = res === PermissionsAndroid.RESULTS.GRANTED;
      if (granted && Platform.Version >= 29 && PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION) {
        await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION).catch(() => {});
      }
    }
    if (disclosureResolveRef.current) {
      disclosureResolveRef.current(granted);
      disclosureResolveRef.current = null;
    }
  };

  const handleDeclineDisclosure = () => {
    setShowDisclosure(false);
    if (disclosureResolveRef.current) {
      disclosureResolveRef.current(false);
      disclosureResolveRef.current = null;
    }
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeTab !== 'dashboard') {
        setActiveTab('dashboard');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeTab]);

  if (!ready) {
    return <View style={styles.root} />;
  }

  if (!isAuthenticated) {
    return authScreen.mode === 'signup' ? (
      <SignupScreen
        initialMode={authScreen.signupType}
        onSwitchToLogin={() => setAuthScreen({ mode: 'login', signupType: 'Captain' })}
      />
    ) : (
      <LoginScreen
        onSwitchToSignup={(type = 'Captain') => setAuthScreen({ mode: 'signup', signupType: type })}
      />
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View style={styles.body}>
        {activeTab === 'dashboard' && (
          <DashboardScreen onRequestBackgroundDisclosure={requestBackgroundDisclosure} />
        )}
        {activeTab === 'earnings' && <EarningsScreen />}
        {activeTab === 'orders' && <HistoryScreen />}
        {activeTab === 'profile' && <ProfileScreen />}
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('dashboard')}>
          <Ionicons name={activeTab === 'dashboard' ? 'grid' : 'grid-outline'} size={21} color={activeTab === 'dashboard' ? '#006D77' : '#94A3B8'} />
          <Text style={[styles.tabLabel, activeTab === 'dashboard' && styles.tabLabelActive]}>
            {isHelper ? 'Tasks' : 'Dashboard'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('earnings')}>
          <Ionicons name={activeTab === 'earnings' ? 'wallet' : 'wallet-outline'} size={21} color={activeTab === 'earnings' ? '#006D77' : '#94A3B8'} />
          <Text style={[styles.tabLabel, activeTab === 'earnings' && styles.tabLabelActive]}>Earnings</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('orders')}>
          <Ionicons name={activeTab === 'orders' ? 'time' : 'time-outline'} size={21} color={activeTab === 'orders' ? '#006D77' : '#94A3B8'} />
          <Text style={[styles.tabLabel, activeTab === 'orders' && styles.tabLabelActive]}>Orders</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('profile')}>
          <Ionicons name={activeTab === 'profile' ? 'person' : 'person-outline'} size={21} color={activeTab === 'profile' ? '#006D77' : '#94A3B8'} />
          <Text style={[styles.tabLabel, activeTab === 'profile' && styles.tabLabelActive]}>Profile</Text>
        </TouchableOpacity>
      </View>

      <LocationDisclosureModal
        visible={showDisclosure}
        mode="background"
        onAccept={handleAcceptDisclosure}
        onDecline={handleDeclineDisclosure}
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
      <RiderMain />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  body: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingVertical: 8,
    paddingBottom: 10,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabLabel: { fontSize: 10, fontWeight: '700', color: '#94A3B8', marginTop: 2 },
  tabLabelActive: { color: '#006D77', fontWeight: '900' },
});
