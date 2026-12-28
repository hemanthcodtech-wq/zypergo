import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
  Linking,
  Animated,
  Alert,
  RefreshControl,
} from 'react-native';
import { io } from 'socket.io-client';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import api, { SOCKET_URL } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  startBackgroundLocationTracking,
  stopBackgroundLocationTracking,
} from '../services/backgroundLocationService';

export default function DashboardScreen({ onRequestBackgroundDisclosure }) {
  const { user, updateUser } = useAuth();
  const riderUid = user?._id || user?.id;
  const isHelper = user?.riderDetails?.partnerMode === 'Helper';

  const [isOnline, setIsOnline] = useState(Boolean(user?.riderDetails?.isOnline));
  const [availableJobs, setAvailableJobs] = useState([]);
  const [activeJob, setActiveJob] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const pulseAnim = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.6, duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const fetchJobs = async () => {
    if (!riderUid) return;
    try {
      const [allRes, availRes] = await Promise.all([
        api.get('/admin/bookings'),
        api.get('/rider/jobs', { params: { userId: riderUid } }),
      ]);

      if (allRes.data?.success && Array.isArray(allRes.data.data)) {
        const active = allRes.data.data.find((b) => {
          const isMine =
            String(b.assignedRider?._id || b.assignedRider || '') === String(riderUid) ||
            String(b.currentRider?._id || b.currentRider || '') === String(riderUid);
          return (
            isMine &&
            ['Rider Assigned', 'Rider On the Way', 'Arrived at Pickup', 'Picked Up', 'In Transit', 'Out for Delivery'].includes(b.status)
          );
        });
        setActiveJob(active || null);
      }

      if (availRes.data?.success && Array.isArray(availRes.data.data)) {
        setAvailableJobs(availRes.data.data);
      }
    } catch {}
  };

  useEffect(() => {
    fetchJobs();
    const timer = setInterval(fetchJobs, 10000);

    const socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      if (riderUid) socket.emit('join_rider', { riderId: riderUid });
    });
    socket.on('new_booking_available', fetchJobs);
    socket.on('new_job_available', fetchJobs);
    socket.on('booking_accepted_by_other', fetchJobs);
    socket.on('booking_cancelled', fetchJobs);

    // Broadcast live Captain GPS to backend when online so Customer Home map shows nearby vehicles
    const pushGps = async () => {
      if (!isOnline || !riderUid) return;
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== 'granted') return;
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (pos?.coords) {
          await api.post('/rider/location', {
            userId: riderUid,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        }
      } catch {}
    };
    if (isOnline) pushGps();
    const gpsTimer = setInterval(pushGps, 12000);

    return () => {
      clearInterval(timer);
      clearInterval(gpsTimer);
      socket.disconnect();
    };
  }, [riderUid, isOnline]);

  const handleToggleOnline = async (nextVal) => {
    if (nextVal) {
      const allowed = await onRequestBackgroundDisclosure?.();
      if (!allowed) return;
      startBackgroundLocationTracking(activeJob ? [activeJob._id] : []);
    } else {
      stopBackgroundLocationTracking();
    }

    setIsOnline(nextVal);
    try {
      await api.post('/rider/shift', { userId: riderUid, isOnline: nextVal, isOnShift: nextVal });
      await updateUser({
        riderDetails: { ...(user?.riderDetails || {}), isOnline: nextVal, isOnShift: nextVal },
      });
      fetchJobs();
    } catch {}
  };

  const handleAcceptJob = async (job) => {
    try {
      const res = await api.post(`/rider/jobs/${job._id}/accept`, {
        userId: riderUid,
        riderId: riderUid,
      });
      if (res.data?.success) {
        await fetchJobs();
      } else {
        Alert.alert('Unavailable', res.data?.error || 'Order already accepted.');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Could not accept order.');
    }
  };

  const handleAdvanceStatus = async (nextStatus) => {
    if (!activeJob) return;
    try {
      const res = await api.post(`/rider/jobs/${activeJob._id}/update-status`, {
        status: nextStatus,
        userId: riderUid,
      });
      if (res.data?.success) {
        await fetchJobs();
      }
    } catch {
      Alert.alert('Error', 'Failed to update status.');
    }
  };

  const openGoogleMaps = (loc) => {
    if (!loc) return;
    const dest = loc.lat && loc.lng ? `${loc.lat},${loc.lng}` : encodeURIComponent(loc.address || '');
    const navUrl = `google.navigation:q=${dest}&mode=d`;
    Linking.openURL(navUrl).catch(() =>
      Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${dest}`).catch(() => {})
    );
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchJobs();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#006D77" />}
    >
      {/* Online Duty Card */}
      <View style={styles.dutyCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.dutyTitle}>{isOnline ? 'You are Online' : 'You are Offline'}</Text>
          <Text style={styles.dutySub}>
            {isHelper ? 'Receiving Load & Unload requests' : 'Receiving nearby delivery orders'}
          </Text>
        </View>
        <Switch
          value={isOnline}
          onValueChange={handleToggleOnline}
          trackColor={{ false: '#CBD5E1', true: '#10B981' }}
          thumbColor="#FFFFFF"
        />
      </View>

      {/* Active Mission */}
      {activeJob && (
        <View style={styles.activeCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.activeBadge}>ACTIVE MISSION #{activeJob.trackingId}</Text>
            <Text style={styles.activeStatus}>{activeJob.status}</Text>
          </View>

          <Text style={styles.addrLabel}>PICKUP</Text>
          <Text style={styles.addrVal}>{activeJob.pickupLocation?.address}</Text>

          <Text style={styles.addrLabel}>DROP</Text>
          <Text style={styles.addrVal}>{activeJob.dropLocation?.address}</Text>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.navBtn}
              onPress={() => {
                const isPickupPhase = ['Rider Assigned', 'Rider On the Way', 'Arrived at Pickup'].includes(activeJob.status);
                openGoogleMaps(isPickupPhase ? activeJob.pickupLocation : activeJob.dropLocation);
              }}
            >
              <Ionicons name="navigate" size={16} color="#FFFFFF" />
              <Text style={styles.navBtnText}>Open Google Maps</Text>
            </TouchableOpacity>

            {['Rider Assigned', 'Rider On the Way'].includes(activeJob.status) && (
              <TouchableOpacity style={styles.nextBtn} onPress={() => handleAdvanceStatus('Arrived at Pickup')}>
                <Text style={styles.nextBtnText}>Arrived</Text>
              </TouchableOpacity>
            )}
            {activeJob.status === 'Arrived at Pickup' && (
              <TouchableOpacity style={styles.nextBtn} onPress={() => handleAdvanceStatus('Picked Up')}>
                <Text style={styles.nextBtnText}>Mark Picked Up</Text>
              </TouchableOpacity>
            )}
            {['Picked Up', 'In Transit', 'Out for Delivery'].includes(activeJob.status) && (
              <TouchableOpacity style={[styles.nextBtn, { backgroundColor: '#16A34A' }]} onPress={() => handleAdvanceStatus('Delivered')}>
                <Text style={styles.nextBtnText}>Complete Delivery</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Available Orders Queue */}
      <Text style={styles.sectionTitle}>
        {isHelper ? 'Load & Unload Queue' : 'Available Orders Nearby'}
      </Text>

      {availableJobs.length === 0 ? (
        <View style={styles.searchingCard}>
          <Animated.View style={[styles.pulseCircle, { opacity: pulseAnim }]}>
            <Ionicons name="radio" size={28} color="#EA580C" />
          </Animated.View>
          <Text style={styles.searchingTitle}>
            {isOnline ? 'Searching for job orders...' : 'Go Online to receive orders'}
          </Text>
          <Text style={styles.searchingSub}>
            New nearby requests will appear here automatically.
          </Text>
        </View>
      ) : (
        availableJobs.map((job) => (
          <View key={job._id} style={styles.jobCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.jobId}>#{job.trackingId}</Text>
              <Text style={styles.jobPayout}>
                ₹{job.pricing?.riderPayout || job.pricing?.total || 0}
              </Text>
            </View>
            <Text style={styles.jobAddr} numberOfLines={2}>
              Pickup: {job.pickupLocation?.address}
            </Text>
            <Text style={styles.jobAddr} numberOfLines={2}>
              Drop: {job.dropLocation?.address}
            </Text>
            <TouchableOpacity style={styles.acceptBtn} onPress={() => handleAcceptJob(job)}>
              <Text style={styles.acceptText}>Accept Order</Text>
            </TouchableOpacity>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 36 },
  dutyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  dutyTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  dutySub: { fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 2 },
  activeCard: {
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 16,
    marginBottom: 18,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  activeBadge: { fontSize: 11, fontWeight: '900', color: '#38BDF8' },
  activeStatus: { fontSize: 11, fontWeight: '800', color: '#FACC15' },
  addrLabel: { fontSize: 10, fontWeight: '800', color: '#94A3B8', marginTop: 10 },
  addrVal: { fontSize: 13, fontWeight: '700', color: '#FFFFFF', marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  navBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0052CC',
    borderRadius: 12,
    paddingVertical: 12,
  },
  navBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  nextBtn: {
    flex: 1,
    backgroundColor: '#EA580C',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A', marginBottom: 10 },
  searchingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  pulseCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFF7ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  searchingTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  searchingSub: { fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 4, textAlign: 'center' },
  jobCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  jobId: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  jobPayout: { fontSize: 16, fontWeight: '900', color: '#16A34A' },
  jobAddr: { fontSize: 12, fontWeight: '600', color: '#475569', marginTop: 4 },
  acceptBtn: {
    marginTop: 12,
    backgroundColor: '#006D77',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  acceptText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
});
