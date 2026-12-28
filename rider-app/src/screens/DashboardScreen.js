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
  Modal,
  TextInput,
  Vibration,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio } from 'expo-av';
import { io } from 'socket.io-client';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import api, { SOCKET_URL } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  startBackgroundLocationTracking,
  stopBackgroundLocationTracking,
} from '../services/backgroundLocationService';

const BUZZER_ASSET = require('../../assets/order_buzzer.wav');

export default function DashboardScreen({ onRequestBackgroundDisclosure }) {
  const { user, updateUser } = useAuth();
  const riderUid = user?._id || user?.id;
  const isHelper = user?.riderDetails?.partnerMode === 'Helper';

  const [isOnline, setIsOnline] = useState(Boolean(user?.riderDetails?.isOnline));
  const [dashboardMode, setDashboardMode] = useState('instant'); // 'instant' | 'scheduled'
  const [availableJobs, setAvailableJobs] = useState([]);
  const [scheduledJobs, setScheduledJobs] = useState([]);
  const [rejectedIds, setRejectedIds] = useState([]);
  const [activeJob, setActiveJob] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [otpModal, setOtpModal] = useState({ visible: false, targetStatus: '' });
  const [otpInput, setOtpInput] = useState('');
  const [submittingStatus, setSubmittingStatus] = useState(false);
  const [buzzerPlaying, setBuzzerPlaying] = useState(false);
  const [mutedJobIds, setMutedJobIds] = useState({});

  const soundRef = useRef(null);
  const pulseAnim = useRef(new Animated.Value(0.6)).current;
  const radar1 = useRef(new Animated.Value(0)).current;
  const radar2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 850, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.6, duration: 850, useNativeDriver: true }),
      ])
    );
    const r1Loop = Animated.loop(
      Animated.timing(radar1, { toValue: 1, duration: 1800, useNativeDriver: true })
    );
    const r2Loop = Animated.loop(
      Animated.sequence([
        Animated.delay(900),
        Animated.timing(radar2, { toValue: 1, duration: 1800, useNativeDriver: true }),
      ])
    );
    pulseLoop.start();
    r1Loop.start();
    r2Loop.start();
    return () => {
      pulseLoop.stop();
      r1Loop.stop();
      r2Loop.stop();
    };
  }, []);

  // Load rejected orders list from AsyncStorage
  useEffect(() => {
    if (!riderUid) return;
    AsyncStorage.getItem(`zypergo_rejected_orders_${riderUid}`)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setRejectedIds(parsed.map((item) => String(item._id || item.id)));
          }
        }
      })
      .catch(() => {});
  }, [riderUid]);

  const stopBuzzer = async () => {
    try {
      Vibration.cancel();
    } catch {}
    setBuzzerPlaying(false);
    if (soundRef.current) {
      try {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
      } catch {}
      soundRef.current = null;
    }
  };

  const startBuzzer = async () => {
    if (soundRef.current) return;
    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: false,
      });
      const { sound } = await Audio.Sound.createAsync(BUZZER_ASSET, {
        shouldPlay: true,
        isLooping: true,
        volume: 1.0,
      });
      soundRef.current = sound;
      setBuzzerPlaying(true);
      try {
        Vibration.vibrate([0, 600, 300, 600], true);
      } catch {}
    } catch {}
  };

  // Automatically play/stop buzzer when new unmuted jobs arrive
  useEffect(() => {
    const unmutedJobs = availableJobs.filter(
      (j) => !rejectedIds.includes(String(j._id)) && !mutedJobIds[String(j._id)]
    );
    if (isOnline && !activeJob && unmutedJobs.length > 0) {
      startBuzzer();
    } else {
      stopBuzzer();
    }
    return () => {};
  }, [isOnline, activeJob, availableJobs, rejectedIds, mutedJobIds]);

  // Cleanup buzzer on unmount
  useEffect(() => {
    return () => {
      stopBuzzer();
    };
  }, []);

  const fetchJobs = async () => {
    if (!riderUid) return;
    try {
      const [allRes, availRes, schedRes] = await Promise.allSettled([
        api.get('/admin/bookings'),
        api.get('/rider/jobs', { params: { userId: riderUid } }),
        api.get('/rider/scheduled-jobs', { params: { userId: riderUid } }),
      ]);

      if (allRes.status === 'fulfilled' && allRes.value?.data?.success && Array.isArray(allRes.value.data.data)) {
        const active = allRes.value.data.data.find((b) => {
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

      if (availRes.status === 'fulfilled' && availRes.value?.data?.success && Array.isArray(availRes.value.data.data)) {
        setAvailableJobs(availRes.value.data.data);
      }

      if (schedRes.status === 'fulfilled' && schedRes.value?.data?.success && Array.isArray(schedRes.value.data.data)) {
        setScheduledJobs(schedRes.value.data.data);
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

  // Automatically sync active order ID with native background GPS tracking (broadcasts live Socket.IO updates)
  useEffect(() => {
    if (isOnline && activeJob?._id) {
      startBackgroundLocationTracking([activeJob._id]);
    } else if (!activeJob?._id) {
      stopBackgroundLocationTracking();
    }
  }, [isOnline, activeJob?._id]);

  const handleToggleOnline = async (nextVal) => {
    if (nextVal) {
      const allowed = await onRequestBackgroundDisclosure?.();
      if (!allowed) return;
      startBackgroundLocationTracking(activeJob ? [activeJob._id] : []);
    } else {
      stopBackgroundLocationTracking();
      stopBuzzer();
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
    await stopBuzzer();
    try {
      const res = await api.post(`/rider/jobs/${job._id}/accept`, {
        userId: riderUid,
        riderId: riderUid,
      });
      if (res.data?.success) {
        Alert.alert('Order Accepted!', `Navigate to pickup for #${job.trackingId || ''}`);
        await fetchJobs();
      } else {
        Alert.alert('Unavailable', res.data?.error || 'Order already accepted.');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Could not accept order.');
    }
  };

  const handleRejectJob = async (job) => {
    await stopBuzzer();
    const idStr = String(job._id);
    const updatedIds = [...new Set([...rejectedIds, idStr])];
    setRejectedIds(updatedIds);
    try {
      const key = `zypergo_rejected_orders_${riderUid}`;
      const raw = await AsyncStorage.getItem(key);
      const list = raw ? JSON.parse(raw) : [];
      if (!list.some((item) => String(item._id) === idStr)) {
        list.unshift({
          ...job,
          rejectedAt: new Date().toISOString(),
          status: 'Rejected',
        });
        await AsyncStorage.setItem(key, JSON.stringify(list.slice(0, 50)));
      }
    } catch {}
  };

  const handleReserveScheduled = async (job) => {
    try {
      const res = await api.post(`/rider/jobs/${job._id}/reserve-scheduled`, {
        userId: riderUid,
        riderId: riderUid,
      });
      if (res.data?.success) {
        Alert.alert('Mission Reserved!', `Scheduled order #${job.trackingId} is assigned to you.`);
        await fetchJobs();
        setDashboardMode('instant');
      } else {
        Alert.alert('Unavailable', res.data?.error || 'Could not reserve scheduled order.');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to reserve scheduled order.');
    }
  };

  const handleAdvanceStatus = async (nextStatus, otpCode = '') => {
    if (!activeJob) return;
    setSubmittingStatus(true);
    try {
      const payload = {
        status: nextStatus,
        userId: riderUid,
      };
      if (otpCode) payload.otp = otpCode.trim();
      if (nextStatus === 'Picked Up' || nextStatus === 'Delivered') {
        payload.photoUrl = 'https://zypergo.com/images/default-delivery.png';
        try {
          const last = await Location.getLastKnownPositionAsync();
          if (last?.coords) {
            payload.gpsLocation = { lat: last.coords.latitude, lng: last.coords.longitude };
          }
        } catch {}
      }

      const res = await api.post(`/rider/jobs/${activeJob._id}/update-status`, payload);
      if (res.data?.success) {
        setOtpModal({ visible: false, targetStatus: '' });
        setOtpInput('');
        await fetchJobs();
        if (nextStatus === 'Delivered') {
          Alert.alert('Delivery Completed!', 'Trip marked as Delivered and earnings updated.');
        }
      } else {
        Alert.alert('Error', res.data?.error || 'Failed to update status.');
      }
    } catch (err) {
      Alert.alert('Update Failed', err.response?.data?.error || 'Failed to update status.');
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (!activeJob) return;
    setSubmittingStatus(true);
    try {
      const isPickupPhase = ['Rider Assigned', 'Rider On the Way', 'Arrived at Pickup'].includes(activeJob.status);
      const res = await api.post(`/rider/jobs/${activeJob._id}/confirm-payment`, {
        stage: isPickupPhase ? 'PICKUP' : 'DELIVERY',
        method: 'CASH',
        riderId: riderUid,
      });
      if (res.data?.success) {
        Alert.alert('Payment Confirmed', 'Cash collection confirmed. You can now complete the step.');
        await fetchJobs();
      } else {
        Alert.alert('Error', res.data?.error || 'Failed to confirm payment.');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to confirm payment.');
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handleCancelActiveJob = () => {
    Alert.alert('Cancel Mission', 'Are you sure you want to cancel this assigned order?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: () => handleAdvanceStatus('Cancelled'),
      },
    ]);
  };

  const openGoogleMaps = async (loc) => {
    const lat = Number(loc?.lat);
    const lng = Number(loc?.lng);
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
    const addr = (loc?.address || '').trim();
    if (!hasCoords && !addr) {
      Alert.alert('Location Missing', 'Coordinates or address are not available for this stop.');
      return;
    }
    const dest = hasCoords ? `${lat},${lng}` : encodeURIComponent(addr);
    const webDirUrl = `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`;
    const geoUrl = `geo:0,0?q=${dest}`;
    try {
      await Linking.openURL(webDirUrl);
    } catch {
      try {
        await Linking.openURL(geoUrl);
      } catch {
        Alert.alert('Maps Error', 'Could not open Google Maps on this device.');
      }
    }
  };

  const visibleJobs = availableJobs.filter((j) => !rejectedIds.includes(String(j._id)));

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
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={[styles.statusDot, { backgroundColor: isOnline ? '#10B981' : '#94A3B8' }]} />
            <Text style={styles.dutyTitle}>{isOnline ? 'You are Online' : 'You are Offline'}</Text>
          </View>
          <Text style={styles.dutySub}>
            {isHelper ? 'Receiving Load & Unload requests' : 'Receiving nearby delivery orders with buzzer alert'}
          </Text>
        </View>
        <Switch
          value={isOnline}
          onValueChange={handleToggleOnline}
          trackColor={{ false: '#CBD5E1', true: '#10B981' }}
          thumbColor="#FFFFFF"
        />
      </View>

      {/* Buzzer Active Banner */}
      {buzzerPlaying && (
        <View style={styles.buzzerBanner}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Ionicons name="volume-high" size={20} color="#FFFFFF" />
            <Text style={styles.buzzerBannerText}>New Order Alert! Buzzer Active</Text>
          </View>
          <TouchableOpacity
            style={styles.muteBtn}
            onPress={() => {
              const map = { ...mutedJobIds };
              visibleJobs.forEach((j) => {
                map[String(j._id)] = true;
              });
              setMutedJobIds(map);
              stopBuzzer();
            }}
          >
            <Text style={styles.muteBtnText}>Mute</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Active Mission */}
      {activeJob && (
        <View style={styles.activeCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.activeBadge}>ACTIVE MISSION #{activeJob.trackingId}</Text>
            <View style={styles.activeStatusPill}>
              <Text style={styles.activeStatus}>{activeJob.status}</Text>
            </View>
          </View>

          <Text style={styles.addrLabel}>PICKUP</Text>
          <Text style={styles.addrVal}>{activeJob.pickupLocation?.address}</Text>

          <Text style={styles.addrLabel}>DROP</Text>
          <Text style={styles.addrVal}>{activeJob.dropLocation?.address}</Text>

          <View style={styles.metaStrip}>
            <Text style={styles.metaText}>
              Payout: ₹{activeJob.pricing?.riderPayout || activeJob.pricing?.total || 0}
            </Text>
            {!!(activeJob.receiver?.phone || activeJob.senderDetails?.phone) && (
              <TouchableOpacity
                style={styles.callBtn}
                onPress={() => {
                  const isPickupPhase = ['Rider Assigned', 'Rider On the Way', 'Arrived at Pickup'].includes(activeJob.status);
                  const phone = isPickupPhase
                    ? activeJob.senderDetails?.phone || activeJob.sender?.phone
                    : activeJob.receiver?.phone;
                  if (phone) Linking.openURL(`tel:${phone}`).catch(() => {});
                }}
              >
                <Ionicons name="call" size={13} color="#0F172A" />
                <Text style={styles.callBtnText}>Call</Text>
              </TouchableOpacity>
            )}
          </View>

          {((activeJob.paymentFlow?.payment_mode === 'TO_PAY' &&
            (activeJob.paymentFlow?.shipment_charge || 0) > 0 &&
            activeJob.paymentFlow?.shipment_payment?.status !== 'PAID') ||
            ((Number(activeJob.paymentFlow?.last_mile_charge) || 0) > 0 &&
              activeJob.paymentFlow?.last_mile_payment?.status !== 'PAID')) && (
            <TouchableOpacity style={styles.payConfirmBtn} onPress={handleConfirmPayment} disabled={submittingStatus}>
              <Ionicons name="cash-outline" size={16} color="#0F172A" />
              <Text style={styles.payConfirmText}>Confirm Cash Collected</Text>
            </TouchableOpacity>
          )}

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
              <TouchableOpacity
                style={styles.nextBtn}
                onPress={() => handleAdvanceStatus('Arrived at Pickup')}
                disabled={submittingStatus}
              >
                <Text style={styles.nextBtnText}>Arrived</Text>
              </TouchableOpacity>
            )}
            {activeJob.status === 'Arrived at Pickup' && (
              <TouchableOpacity
                style={styles.nextBtn}
                onPress={() => {
                  setOtpInput('');
                  setOtpModal({ visible: true, targetStatus: 'Picked Up' });
                }}
                disabled={submittingStatus}
              >
                <Text style={styles.nextBtnText}>Mark Picked Up</Text>
              </TouchableOpacity>
            )}
            {['Picked Up', 'In Transit', 'Out for Delivery'].includes(activeJob.status) && (
              <TouchableOpacity
                style={[styles.nextBtn, { backgroundColor: '#16A34A' }]}
                onPress={() => {
                  setOtpInput('');
                  setOtpModal({ visible: true, targetStatus: 'Delivered' });
                }}
                disabled={submittingStatus}
              >
                <Text style={styles.nextBtnText}>Complete Delivery</Text>
              </TouchableOpacity>
            )}
          </View>

          {['Rider Assigned', 'Rider On the Way'].includes(activeJob.status) && (
            <TouchableOpacity style={styles.cancelMissionBtn} onPress={handleCancelActiveJob}>
              <Text style={styles.cancelMissionText}>Cancel Job</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Mode Switch: Instant vs Scheduled */}
      {!isHelper && (
        <View style={styles.modeTabs}>
          <TouchableOpacity
            style={[styles.modeTab, dashboardMode === 'instant' && styles.modeTabActive]}
            onPress={() => setDashboardMode('instant')}
          >
            <Ionicons name="flash" size={14} color={dashboardMode === 'instant' ? '#FFFFFF' : '#64748B'} />
            <Text style={[styles.modeTabText, dashboardMode === 'instant' && styles.modeTabTextActive]}>
              Instant Orders ({visibleJobs.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeTab, dashboardMode === 'scheduled' && styles.modeTabActive]}
            onPress={() => setDashboardMode('scheduled')}
          >
            <Ionicons name="calendar" size={14} color={dashboardMode === 'scheduled' ? '#FFFFFF' : '#64748B'} />
            <Text style={[styles.modeTabText, dashboardMode === 'scheduled' && styles.modeTabTextActive]}>
              Scheduled ({scheduledJobs.length})
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Available Orders Queue */}
      {dashboardMode === 'instant' ? (
        <>
          <Text style={styles.sectionTitle}>
            {isHelper ? 'Load & Unload Queue' : 'Available Orders Nearby'}
          </Text>

          {visibleJobs.length === 0 ? (
            <View style={styles.searchingCard}>
              <View style={styles.radarWrap}>
                {isOnline && (
                  <>
                    <Animated.View
                      style={[
                        styles.radarRing,
                        {
                          opacity: radar1.interpolate({ inputRange: [0, 1], outputRange: [0.65, 0] }),
                          transform: [{ scale: radar1.interpolate({ inputRange: [0, 1], outputRange: [0.7, 2.1] }) }],
                        },
                      ]}
                    />
                    <Animated.View
                      style={[
                        styles.radarRing,
                        {
                          opacity: radar2.interpolate({ inputRange: [0, 1], outputRange: [0.65, 0] }),
                          transform: [{ scale: radar2.interpolate({ inputRange: [0, 1], outputRange: [0.7, 2.1] }) }],
                        },
                      ]}
                    />
                  </>
                )}
                <Animated.View style={[styles.pulseCircle, { opacity: isOnline ? pulseAnim : 0.5 }]}>
                  <Ionicons name={isOnline ? 'radio' : 'moon-outline'} size={28} color={isOnline ? '#EA580C' : '#64748B'} />
                </Animated.View>
              </View>
              <Text style={styles.searchingTitle}>
                {isOnline ? 'Searching for job orders...' : 'You are currently Offline'}
              </Text>
              <Text style={styles.searchingSub}>
                {isOnline
                  ? 'Scanning nearby pickup points. You will hear a buzzer alert when a new order arrives.'
                  : 'Turn on the Online toggle above to start receiving nearby delivery requests.'}
              </Text>
            </View>
          ) : (
            visibleJobs.map((job) => (
              <View key={job._id} style={styles.jobCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.jobId}>#{job.trackingId}</Text>
                  <Text style={styles.jobPayout}>
                    ₹{job.pricing?.riderPayout || job.pricing?.total || 0}
                  </Text>
                </View>
                <View style={styles.jobMetaRow}>
                  <Text style={styles.jobMetaPill}>{job.vehicleType || job.metadata?.vehicleType || 'Vehicle'}</Text>
                  {!!(job.distanceKm || job.metadata?.distanceKm) && (
                    <Text style={styles.jobMetaPill}>
                      {job.distanceKm || job.metadata?.distanceKm} km
                    </Text>
                  )}
                  <Text style={styles.jobMetaPill}>
                    {job.packageDetails?.weight || 1} kg • {job.packageDetails?.category || 'Parcel'}
                  </Text>
                </View>
                <Text style={styles.jobAddr} numberOfLines={2}>
                  <Text style={{ fontWeight: '900', color: '#16A34A' }}>PICKUP: </Text>
                  {job.pickupLocation?.address}
                </Text>
                <Text style={styles.jobAddr} numberOfLines={2}>
                  <Text style={{ fontWeight: '900', color: '#DC2626' }}>DROP: </Text>
                  {job.dropLocation?.address}
                </Text>
                <View style={styles.jobBtnRow}>
                  <TouchableOpacity style={styles.rejectBtn} onPress={() => handleRejectJob(job)}>
                    <Text style={styles.rejectText}>REJECT</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.acceptBtn} onPress={() => handleAcceptJob(job)}>
                    <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
                    <Text style={styles.acceptText}>ACCEPT ORDER</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </>
      ) : (
        <>
          <Text style={styles.sectionTitle}>Scheduled Missions</Text>
          {scheduledJobs.length === 0 ? (
            <View style={styles.searchingCard}>
              <Ionicons name="calendar-outline" size={32} color="#94A3B8" style={{ marginBottom: 8 }} />
              <Text style={styles.searchingTitle}>No scheduled missions</Text>
              <Text style={styles.searchingSub}>Upcoming scheduled pickups will appear here.</Text>
            </View>
          ) : (
            scheduledJobs.map((job) => (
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
                <TouchableOpacity style={[styles.acceptBtn, { marginTop: 10 }]} onPress={() => handleReserveScheduled(job)}>
                  <Text style={styles.acceptText}>RESERVE MISSION</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </>
      )}

      {/* Pickup / Delivery OTP Modal */}
      <Modal
        visible={otpModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setOtpModal({ visible: false, targetStatus: '' })}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {otpModal.targetStatus === 'Picked Up' ? 'Pickup Verification OTP' : 'Complete Delivery OTP'}
            </Text>
            <Text style={styles.modalSub}>
              {otpModal.targetStatus === 'Picked Up'
                ? 'Ask the sender for the 4-digit Pickup OTP.'
                : 'Enter the 4-digit Delivery OTP from the receiver (or leave blank if not provided).'}
            </Text>
            <TextInput
              style={styles.otpInput}
              placeholder="Enter 4-digit OTP"
              placeholderTextColor="#94A3B8"
              value={otpInput}
              onChangeText={(t) => setOtpInput(t.replace(/\D/g, '').slice(0, 4))}
              keyboardType="number-pad"
              maxLength={4}
            />
            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setOtpModal({ visible: false, targetStatus: '' })}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmitBtn, submittingStatus && { opacity: 0.6 }]}
                disabled={submittingStatus}
                onPress={() => {
                  if (otpModal.targetStatus === 'Picked Up' && otpInput.trim().length < 4) {
                    Alert.alert('OTP Required', 'Please enter the 4-digit Pickup OTP.');
                    return;
                  }
                  handleAdvanceStatus(otpModal.targetStatus, otpInput);
                }}
              >
                <Text style={styles.modalSubmitText}>
                  {submittingStatus ? 'Updating...' : 'Confirm'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    marginBottom: 14,
  },
  statusDot: { width: 9, height: 9, borderRadius: 5 },
  dutyTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  dutySub: { fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 2 },
  buzzerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EA580C',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
  buzzerBannerText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  muteBtn: { backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 99 },
  muteBtnText: { color: '#EA580C', fontSize: 11.5, fontWeight: '900' },
  activeCard: {
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  activeBadge: { fontSize: 11, fontWeight: '900', color: '#38BDF8' },
  activeStatusPill: { backgroundColor: 'rgba(250, 204, 21, 0.18)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  activeStatus: { fontSize: 10.5, fontWeight: '900', color: '#FACC15' },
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
  cancelMissionBtn: { alignSelf: 'center', marginTop: 10, paddingHorizontal: 14, paddingVertical: 6 },
  cancelMissionText: { color: '#F87171', fontSize: 11.5, fontWeight: '800' },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  modeTabActive: { backgroundColor: '#006D77' },
  modeTabText: { fontSize: 12, fontWeight: '800', color: '#475569' },
  modeTabTextActive: { color: '#FFFFFF' },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A', marginBottom: 10 },
  searchingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  radarWrap: {
    width: 110,
    height: 110,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  radarRing: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2.5,
    borderColor: '#FB923C',
    backgroundColor: 'rgba(251, 146, 60, 0.14)',
  },
  pulseCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFF7ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchingTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  searchingSub: { fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 4, textAlign: 'center' },
  jobCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#FDBA74',
  },
  jobId: { fontSize: 13.5, fontWeight: '900', color: '#0F172A' },
  jobPayout: { fontSize: 18, fontWeight: '900', color: '#16A34A' },
  jobMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, marginBottom: 6 },
  jobMetaPill: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#334155',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  jobAddr: { fontSize: 12, fontWeight: '600', color: '#475569', marginTop: 4 },
  jobBtnRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  rejectBtn: {
    flex: 0.42,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectText: { color: '#DC2626', fontSize: 12.5, fontWeight: '900' },
  acceptBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#006D77',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  metaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  metaText: { fontSize: 13, fontWeight: '900', color: '#4ADE80' },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FACC15',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
  },
  callBtnText: { fontSize: 11.5, fontWeight: '900', color: '#0F172A' },
  payConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FDE047',
    borderRadius: 12,
    paddingVertical: 10,
    marginTop: 12,
  },
  payConfirmText: { fontSize: 12.5, fontWeight: '900', color: '#0F172A' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  modalSub: { fontSize: 12.5, fontWeight: '600', color: '#64748B', marginTop: 4, marginBottom: 14 },
  otpInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 6,
    textAlign: 'center',
    color: '#0F172A',
    marginBottom: 16,
  },
  modalBtnRow: { flexDirection: 'row', gap: 10 },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalCancelText: { fontSize: 13, fontWeight: '800', color: '#475569' },
  modalSubmitBtn: {
    flex: 1,
    backgroundColor: '#16A34A',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalSubmitText: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
});
