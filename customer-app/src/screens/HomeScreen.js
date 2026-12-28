import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  Dimensions,
  RefreshControl,
  Modal,
  FlatList,
  TextInput,
  Share,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import LocationDisclosureModal from '../components/LocationDisclosureModal';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import api, { getImageUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  getCachedShipments,
  setCachedShipments,
  getCachedBanners,
  setCachedBanners,
  getSavedLocation,
  setSavedLocation,
} from '../services/customerCache';
import {
  checkForegroundLocationGranted,
  getCurrentGpsCoords,
  reverseGeocode,
  searchPlaces,
} from '../services/locationService';

const { width: SCREEN_W } = Dimensions.get('window');

export default function HomeScreen({ onNavigateTab, onOpenBooking, onOpenOrder, onRequestLocationDisclosure }) {
  const { user } = useAuth();
  const userId = user?._id || user?.id || user?.phone;

  const [recentOrders, setRecentOrders] = useState([]);
  const [banners, setBanners] = useState([]);
  const [bannerIntervalMs, setBannerIntervalMs] = useState(1000);
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const [locationInfo, setLocationInfo] = useState({
    lat: 17.385,
    lng: 78.4867,
    address: 'Tap Locate Me',
  });
  const [hasUserLocation, setHasUserLocation] = useState(false);
  const [nearbyCaptains, setNearbyCaptains] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinCoords, setPinCoords] = useState({ latitude: 17.385, longitude: 78.4867 });
  const [pinAddress, setPinAddress] = useState('');
  const [pinCity, setPinCity] = useState('');
  const [pinState, setPinState] = useState('');
  const [pinPincode, setPinPincode] = useState('');
  const [pinSearch, setPinSearch] = useState('');
  const [pinResults, setPinResults] = useState([]);
  const [pinResolving, setPinResolving] = useState(false);
  const [showPinDisclosure, setShowPinDisclosure] = useState(false);
  const pinDisclosureResolveRef = React.useRef(null);

  useEffect(() => {
    AsyncStorage.getItem('@zypergo_customer_notifications')
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setNotifications(parsed);
        }
      })
      .catch(() => { });
  }, []);

  const loadData = async () => {
    const [cachedShipments, cachedBanners, savedLoc] = await Promise.all([
      getCachedShipments(userId),
      getCachedBanners(),
      getSavedLocation(),
    ]);

    if (cachedShipments.hit) {
      setRecentOrders(cachedShipments.data.slice(0, 5));
    }
    if (cachedBanners?.homeBanners) {
      cachedBanners.homeBanners.forEach((b) => {
        const u = getImageUrl(b?.imageUrl);
        if (u) Image.prefetch(u).catch(() => { });
      });
      setBanners(cachedBanners.homeBanners);
      if (cachedBanners.homeIntervalMs) setBannerIntervalMs(cachedBanners.homeIntervalMs);
    }
    if (savedLoc?.lat && savedLoc?.lng) {
      setLocationInfo(savedLoc);
      setHasUserLocation(true);
      setPinCoords({ latitude: Number(savedLoc.lat), longitude: Number(savedLoc.lng) });
      setPinAddress(savedLoc.formattedAddress || savedLoc.address || '');
    } else {
      setShowPinModal(true);
    }

    // Silent background refresh
    api.get('/bookings/my-shipments')
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          setCachedShipments(userId, res.data.data);
          setRecentOrders(res.data.data.slice(0, 5));
        }
      })
      .catch(() => { });

    api.get('/support/banners')
      .then((res) => {
        const d = res.data?.data || {};
        const activeHome = (d.homeBanners || []).filter((b) => b.isActive !== false && b.imageUrl);
        const activeAds = (d.storyAds || []).filter((s) => s.isActive !== false && s.mediaUrl);
        const interval = Math.max(500, Number(d.homeIntervalMs) || 1000);
        activeHome.forEach((b) => {
          const u = getImageUrl(b?.imageUrl);
          if (u) Image.prefetch(u).catch(() => { });
        });
        setBanners(activeHome);
        setBannerIntervalMs(interval);
        setCachedBanners({ homeBanners: activeHome, storyAds: activeAds, homeIntervalMs: interval });
      })
      .catch(() => { });
  };

  useEffect(() => {
    loadData();
  }, [userId]);

  useEffect(() => {
    if (banners.length <= 1) return;
    const t = setInterval(() => {
      setActiveBannerIdx((i) => (i + 1) % banners.length);
    }, bannerIntervalMs);
    return () => clearInterval(t);
  }, [banners.length, bannerIntervalMs]);

  useEffect(() => {
    if (!hasUserLocation) return;
    let active = true;
    const fetchCaptains = () => {
      api.get('/rider/nearby', { params: { lat: locationInfo.lat, lng: locationInfo.lng, radius: 15 } })
        .then((res) => {
          if (active && res.data?.success && Array.isArray(res.data.data)) {
            setNearbyCaptains(res.data.data);
          }
        })
        .catch(() => { });
    };
    fetchCaptains();
    const timer = setInterval(fetchCaptains, 12000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [hasUserLocation, locationInfo.lat, locationInfo.lng]);

  const handleLocateMe = async () => {
    let granted = await checkForegroundLocationGranted();
    if (!granted) {
      const accepted = await onRequestLocationDisclosure?.();
      if (!accepted) return;
      const res = await Location.requestForegroundPermissionsAsync();
      granted = res.status === 'granted';
    }
    if (!granted) return;

    const coords = await getCurrentGpsCoords();
    if (!coords) return;
    const geo = await reverseGeocode(coords.lat, coords.lng);
    const nextLoc = {
      lat: coords.lat,
      lng: coords.lng,
      address: geo?.formattedAddress || `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`,
      formattedAddress: geo?.formattedAddress || '',
      city: geo?.city || '',
      state: geo?.state || '',
      pincode: geo?.pincode || '',
    };
    setLocationInfo(nextLoc);
    setHasUserLocation(true);
    await setSavedLocation(nextLoc);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const currentBanner = banners[activeBannerIdx];

  const unreadCount = notifications.filter((n) => n.unread).length;

  const markAllNotifsRead = async () => {
    const next = notifications.map((n) => ({ ...n, unread: false }));
    setNotifications(next);
    await AsyncStorage.setItem('@zypergo_customer_notifications', JSON.stringify(next)).catch(() => { });
  };

  if (showPinModal) {
    return (
      <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
        <View style={styles.notifHeader}>
          <TouchableOpacity onPress={() => setShowPinModal(false)} style={{ padding: 4 }}>
            <Ionicons name="close" size={22} color="#0F172A" />
          </TouchableOpacity>
          <Text style={styles.notifHeaderTitle}>Set Your Location</Text>
          <View style={{ width: 28 }} />
        </View>

        <View style={{ padding: 12, backgroundColor: '#F8FAFC', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }}>
          <TextInput
            style={{
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: '#CBD5E1',
              borderRadius: 12,
              paddingHorizontal: 12,
              paddingVertical: 10,
              fontSize: 13,
              fontWeight: '700',
              color: '#0F172A',
            }}
            placeholder="Search area, street, or colony..."
            placeholderTextColor="#94A3B8"
            value={pinSearch}
            onChangeText={async (txt) => {
              setPinSearch(txt);
              if (txt.trim().length < 2) {
                setPinResults([]);
                return;
              }
              const list = await searchPlaces(txt);
              setPinResults(list);
            }}
          />
          {pinResults.length > 0 && (
            <ScrollView style={{ maxHeight: 160, backgroundColor: '#FFFFFF', marginTop: 6, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0' }} keyboardShouldPersistTaps="handled">
              {pinResults.map((item, i) => (
                <TouchableOpacity
                  key={i}
                  style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                  onPress={() => {
                    const lat = Number(item.lat);
                    const lng = Number(item.lng);
                    if (Number.isFinite(lat) && Number.isFinite(lng)) {
                      setPinCoords({ latitude: lat, longitude: lng });
                    }
                    setPinAddress(item.text);
                    setPinResults([]);
                    setPinSearch(item.mainText || item.text);
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A' }}>{item.mainText}</Text>
                  {!!item.secondaryText && <Text style={{ fontSize: 11, color: '#64748B' }}>{item.secondaryText}</Text>}
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>

        <View style={{ flex: 1 }}>
          <MapView
            style={{ flex: 1 }}
            region={{
              latitude: Number(pinCoords.latitude) || 17.385,
              longitude: Number(pinCoords.longitude) || 78.4867,
              latitudeDelta: 0.012,
              longitudeDelta: 0.012,
            }}
            onPress={async (e) => {
              const lat = Number(e?.nativeEvent?.coordinate?.latitude);
              const lng = Number(e?.nativeEvent?.coordinate?.longitude);
              if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
              setPinCoords({ latitude: lat, longitude: lng });
              setPinResolving(true);
              const geo = await reverseGeocode(lat, lng);
              setPinAddress(geo.formattedAddress);
              setPinCity(geo.city || '');
              setPinState(geo.state || '');
              setPinPincode(geo.pincode || '');
              setPinResolving(false);
            }}
          >
            <Marker coordinate={{ latitude: Number(pinCoords.latitude) || 17.385, longitude: Number(pinCoords.longitude) || 78.4867 }} pinColor="#0052CC" />
          </MapView>

          <TouchableOpacity
            style={{
              position: 'absolute',
              right: 16,
              bottom: 16,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: '#FFFFFF',
              paddingHorizontal: 14,
              paddingVertical: 10,
              borderRadius: 99,
              elevation: 5,
            }}
            onPress={async () => {
              let granted = await checkForegroundLocationGranted();
              if (!granted) {
                const accepted = await new Promise((resolve) => {
                  pinDisclosureResolveRef.current = resolve;
                  setShowPinDisclosure(true);
                });
                if (!accepted) return;
                const res = await Location.requestForegroundPermissionsAsync();
                granted = res.status === 'granted';
              }
              if (!granted) return;
              setPinResolving(true);
              const gps = await getCurrentGpsCoords();
              if (gps) {
                setPinCoords({ latitude: gps.lat, longitude: gps.lng });
                const geo = await reverseGeocode(gps.lat, gps.lng);
                setPinAddress(geo.formattedAddress);
                setPinCity(geo.city || '');
                setPinState(geo.state || '');
                setPinPincode(geo.pincode || '');
              }
              setPinResolving(false);
            }}
          >
            <Ionicons name="locate" size={18} color="#0052CC" />
            <Text style={{ fontSize: 12, fontWeight: '900', color: '#0052CC' }}>Locate Me</Text>
          </TouchableOpacity>
        </View>

        <View style={{ padding: 16, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E2E8F0' }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A', marginBottom: 10 }} numberOfLines={2}>
            {pinResolving ? 'Detecting your exact address...' : pinAddress || 'Tap Locate Me or tap anywhere on the map'}
          </Text>
          <TouchableOpacity
            style={{ backgroundColor: '#0052CC', borderRadius: 14, paddingVertical: 14, alignItems: 'center' }}
            onPress={async () => {
              const finalAddr = pinAddress || `${pinCoords.latitude.toFixed(5)}, ${pinCoords.longitude.toFixed(5)}`;
              const nextLoc = {
                lat: pinCoords.latitude,
                lng: pinCoords.longitude,
                address: finalAddr,
                formattedAddress: finalAddr,
                city: pinCity,
                state: pinState,
                pincode: pinPincode,
              };
              setLocationInfo(nextLoc);
              setHasUserLocation(true);
              await setSavedLocation(nextLoc);
              setShowPinModal(false);
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '900' }}>Save & Confirm Location</Text>
          </TouchableOpacity>
        </View>

        <LocationDisclosureModal
          visible={showPinDisclosure}
          inlineOverlay={true}
          onAccept={() => {
            setShowPinDisclosure(false);
            if (pinDisclosureResolveRef.current) {
              pinDisclosureResolveRef.current(true);
              pinDisclosureResolveRef.current = null;
            }
          }}
          onDecline={() => {
            setShowPinDisclosure(false);
            if (pinDisclosureResolveRef.current) {
              pinDisclosureResolveRef.current(false);
              pinDisclosureResolveRef.current = null;
            }
          }}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: 90 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0052CC" />}
      >
        {/* Top Location Header */}
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.locPill} onPress={() => setShowPinModal(true)}>
            <Ionicons name="location" size={16} color="#0052CC" />
            <Text style={styles.locText} numberOfLines={1}>
              {locationInfo.address?.split(',')[0] || 'Pin Location'}
            </Text>
            <Ionicons name="chevron-down" size={14} color="#64748B" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.bookHeaderBtn} onPress={() => onOpenBooking?.()}>
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.bookHeaderText}>Book Now</Text>
          </TouchableOpacity>
        </View>

        {/* Auto-Cycling Home Banners (All pre-mounted & prefetched for 0ms instant switch) */}
        {banners.length > 0 && (
          <View style={styles.bannerBox}>
            {banners.map((b, idx) => (
              <Image
                key={b._id || b.imageUrl || idx}
                source={{ uri: getImageUrl(b.imageUrl) }}
                style={[
                  styles.bannerImg,
                  {
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    opacity: idx === activeBannerIdx ? 1 : 0,
                    zIndex: idx === activeBannerIdx ? 2 : 1,
                  },
                ]}
                resizeMode="cover"
                fadeDuration={0}
              />
            ))}
          </View>
        )}

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.actionCard} onPress={() => onOpenBooking?.('Intracity')}>
            <View style={[styles.actionIcon, { backgroundColor: '#EFF6FF' }]}>
              <Ionicons name="cube" size={22} color="#0052CC" />
            </View>
            <Text style={styles.actionLabel}>Local Parcel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionCard} onPress={() => onOpenBooking?.('Outstation')}>
            <View style={[styles.actionIcon, { backgroundColor: '#FFF7ED' }]}>
              <Ionicons name="bus" size={22} color="#EA580C" />
            </View>
            <Text style={styles.actionLabel}>Outstation</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionCard} onPress={() => onNavigateTab?.('track')}>
            <View style={[styles.actionIcon, { backgroundColor: '#ECFDF5' }]}>
              <Ionicons name="navigate" size={22} color="#059669" />
            </View>
            <Text style={styles.actionLabel}>Track Order</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionCard} onPress={() => onNavigateTab?.('orders')}>
            <View style={[styles.actionIcon, { backgroundColor: '#F5F3FF' }]}>
              <Ionicons name="receipt" size={22} color="#7C3AED" />
            </View>
            <Text style={styles.actionLabel}>My Orders</Text>
          </TouchableOpacity>
        </View>

        {/* Native Map Preview */}
        <View style={styles.mapCard}>
          <MapView
            style={styles.map}
            region={{
              latitude: locationInfo.lat,
              longitude: locationInfo.lng,
              latitudeDelta: 0.03,
              longitudeDelta: 0.03,
            }}
          >
            {hasUserLocation && (
              <Marker
                coordinate={{ latitude: locationInfo.lat, longitude: locationInfo.lng }}
                title="Your Location"
                pinColor="#0052CC"
              />
            )}
            {nearbyCaptains.map((c, idx) =>
              c.lat && c.lng ? (
                <Marker
                  key={c._id || idx}
                  coordinate={{ latitude: Number(c.lat), longitude: Number(c.lng) }}
                  title={c.name || 'ZyperGo Captain'}
                  description={`${c.vehicleType || 'Captain'} • ${c.distanceKm ? `${c.distanceKm} km away` : 'Online'}`}
                >
                  <View style={styles.captainPin}>
                    <Text style={styles.captainEmoji}>
                      {(c.vehicleType || '').toLowerCase().includes('truck') || (c.vehicleType || '').toLowerCase().includes('ace') || (c.vehicleType || '').includes('ft')
                        ? '🚚'
                        : (c.vehicleType || '').toLowerCase().includes('3') || (c.vehicleType || '').toLowerCase().includes('auto')
                          ? '🛺'
                          : '🛵'}
                    </Text>
                  </View>
                </Marker>
              ) : null
            )}
          </MapView>
          <View style={styles.nearbyBadge}>
            <View style={[styles.nearbyDot, { backgroundColor: nearbyCaptains.length > 0 ? '#16A34A' : '#F59E0B' }]} />
            <Text style={styles.nearbyText}>
              {nearbyCaptains.length > 0 ? `${nearbyCaptains.length} Nearby Vehicles Online` : 'Scanning nearby vehicles...'}
            </Text>
          </View>
          <TouchableOpacity style={styles.locateFab} onPress={handleLocateMe}>
            <Ionicons name="locate" size={18} color="#0052CC" />
          </TouchableOpacity>
        </View>

        {/* Refer & Earn Compact Box */}
        <View style={styles.referBox}>
          <View style={styles.referIconWrap}>
            <Ionicons name="gift" size={20} color="#EA580C" />
          </View>
          <View style={styles.referInfo}>
            <Text style={styles.referTitle}>Refer & Earn</Text>
            <Text style={styles.referSub} numberOfLines={1} selectable>
              Code: {user?.referralCode || 'ZYP2026'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.copyCodeBtn}
            activeOpacity={0.85}
            onPress={() => {
              const code = user?.referralCode || 'ZYP2026';
              Share.share({ message: code }).catch(() => {});
            }}
          >
            <Ionicons name="copy-outline" size={14} color="#EA580C" />
            <Text style={styles.copyCodeText}>Copy</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.referBtn}
            activeOpacity={0.85}
            onPress={() => {
              const code = user?.referralCode || 'ZYP2026';
              const link = `https://zypergo.com/customer/signup?ref=${code}`;
              Share.share({
                message: `Use my ZyperGo referral code ${code} to get wallet cash after your first parcel delivery! Sign up here: ${link}`,
                url: link,
              }).catch(() => {});
            }}
          >
            <Text style={styles.referBtnText}>Invite</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Orders */}
        <View style={styles.ordersHeader}>
          <Text style={styles.sectionTitle}>Recent Orders</Text>
          <TouchableOpacity onPress={() => onNavigateTab?.('orders')}>
            <Text style={styles.viewAllText}>View All</Text>
          </TouchableOpacity>
        </View>

        {recentOrders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="cube-outline" size={32} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No orders yet</Text>
            <Text style={styles.emptySub}>Book your first parcel delivery in seconds.</Text>
          </View>
        ) : (
          recentOrders.map((ord) => (
            <TouchableOpacity
              key={ord._id || ord.trackingId}
              style={styles.orderCard}
              onPress={() => onOpenOrder?.(ord)}
            >
              <View style={styles.orderTop}>
                <Text style={styles.trackingId}>#{ord.trackingId}</Text>
                <View style={styles.statusBadge}>
                  <Text style={styles.statusText}>{ord.status}</Text>
                </View>
              </View>
              <Text style={styles.orderRoute} numberOfLines={1}>
                {ord.pickupLocation?.address?.split(',')[0] || 'Pickup'} → {ord.dropLocation?.address?.split(',')[0] || 'Drop'}
              </Text>
              <View style={styles.orderFooter}>
                <Text style={styles.orderDate}>{new Date(ord.createdAt).toLocaleDateString()}</Text>
                <Text style={styles.orderAmount}>₹{ord.pricing?.total || ord.pricing?.totalAmount || 0}</Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Blue Floating Notification Bell (Home Page Only, Above Bottom Nav) */}
      <TouchableOpacity
        style={styles.notifFab}
        onPress={() => setShowNotifs(true)}
        activeOpacity={0.85}
      >
        <Ionicons name="notifications" size={22} color="#FFFFFF" />
        {unreadCount > 0 && (
          <View style={styles.notifBadge}>
            <Text style={styles.notifBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Full-Page Notifications Modal */}
      <Modal visible={showNotifs} animationType="slide">
        <View style={styles.notifScreen}>
          <View style={styles.notifHeader}>
            <TouchableOpacity onPress={() => setShowNotifs(false)} style={{ padding: 4 }}>
              <Ionicons name="arrow-back" size={22} color="#0F172A" />
            </TouchableOpacity>
            <Text style={styles.notifHeaderTitle}>Notifications</Text>
            {notifications.length > 0 ? (
              <TouchableOpacity onPress={markAllNotifsRead}>
                <Text style={styles.markReadText}>Mark read</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ width: 60 }} />
            )}
          </View>

          <FlatList
            data={notifications}
            keyExtractor={(item, i) => String(item.id || i)}
            contentContainerStyle={{ padding: 16, flexGrow: 1 }}
            ListEmptyComponent={
              <View style={styles.notifEmpty}>
                <Ionicons name="notifications-off-outline" size={44} color="#94A3B8" />
                <Text style={styles.emptyTitle}>No notifications yet</Text>
                <Text style={styles.emptySub}>Order updates and alerts will appear here.</Text>
              </View>
            }
            renderItem={({ item }) => (
              <View style={[styles.notifCard, item.unread && styles.notifCardUnread]}>
                <Text style={styles.notifTitle}>{item.title || 'ZyperGo Update'}</Text>
                <Text style={styles.notifBody}>{item.message || ''}</Text>
                {!!item.createdAt && (
                  <Text style={styles.notifDate}>{new Date(item.createdAt).toLocaleString()}</Text>
                )}
              </View>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 32 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: 10 },
  locPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  locText: { flex: 1, fontSize: 13, fontWeight: '800', color: '#0F172A' },
  bookHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0052CC',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  bookHeaderText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  bannerBox: {
    width: '100%',
    height: Math.round((SCREEN_W - 32) * 0.45),
    backgroundColor: '#E2E8F0',
    marginBottom: 16,
    overflow: 'hidden',
  },
  bannerImg: { width: '100%', height: '100%' },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A', marginBottom: 10 },
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 18 },
  actionCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  actionIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  actionLabel: { fontSize: 11, fontWeight: '800', color: '#334155', textAlign: 'center' },
  mapCard: {
    height: 190,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
    position: 'relative',
  },
  map: { flex: 1 },
  captainPin: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FF6B00',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  captainEmoji: { fontSize: 16 },
  nearbyBadge: {
    position: 'absolute',
    left: 12,
    top: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15,23,42,0.85)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  nearbyDot: { width: 7, height: 7, borderRadius: 4 },
  nearbyText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  locateFab: {
    position: 'absolute',
    right: 12,
    top: 12,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  mapBookBar: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    backgroundColor: '#0052CC',
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mapBookText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  ordersHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  viewAllText: { fontSize: 12, fontWeight: '800', color: '#0052CC' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: { fontSize: 14, fontWeight: '900', color: '#334155', marginTop: 8 },
  emptySub: { fontSize: 12, fontWeight: '600', color: '#94A3B8', marginTop: 2 },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  orderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  trackingId: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  statusBadge: { backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  statusText: { fontSize: 10, fontWeight: '800', color: '#0052CC' },
  orderRoute: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 8 },
  orderFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderDate: { fontSize: 11, fontWeight: '600', color: '#94A3B8' },
  orderAmount: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  notifFab: {
    position: 'absolute',
    right: 16,
    bottom: 18,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#0052CC',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#0052CC',
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  notifBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FF6B00',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  notifBadgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' },
  notifScreen: { flex: 1, backgroundColor: '#F8FAFC' },
  notifHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  notifHeaderTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  markReadText: { fontSize: 12, fontWeight: '800', color: '#0052CC' },
  notifEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 80 },
  notifCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  notifCardUnread: { borderColor: '#93C5FD', backgroundColor: '#EFF6FF' },
  notifTitle: { fontSize: 13.5, fontWeight: '900', color: '#0F172A' },
  notifBody: { fontSize: 12, fontWeight: '600', color: '#475569', marginTop: 4 },
  notifDate: { fontSize: 10.5, fontWeight: '600', color: '#94A3B8', marginTop: 6 },
  referBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 0,
    marginBottom: 14,
    gap: 8,
  },
  referIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFEDD5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  referInfo: { flex: 1 },
  referTitle: { fontSize: 13, fontWeight: '900', color: '#9A3412' },
  referSub: { fontSize: 11.5, fontWeight: '800', color: '#C2410C', marginTop: 1 },
  copyCodeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FDBA74',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
  },
  copyCodeText: { fontSize: 11.5, fontWeight: '800', color: '#EA580C' },
  referBtn: {
    backgroundColor: '#EA580C',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  referBtnText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
});
