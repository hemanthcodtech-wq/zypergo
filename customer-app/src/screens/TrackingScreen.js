import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Alert,
} from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { io } from 'socket.io-client';
import { Ionicons } from '@expo/vector-icons';
import api, { SOCKET_URL } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { getCachedShipments, setCachedShipments } from '../services/customerCache';
import { getGoogleRouteDistance } from '../services/locationService';

export default function TrackingScreen({ initialBooking = null, onBack }) {
  const { user } = useAuth();
  const userId = user?._id || user?.id || user?.phone;

  const [booking, setBooking] = useState(initialBooking);
  const [activeList, setActiveList] = useState([]);
  const [riderCoords, setRiderCoords] = useState(null);
  const [routeCoords, setRouteCoords] = useState([]);
  const [roadInfo, setRoadInfo] = useState(null);
  const socketRef = useRef(null);

  useEffect(() => {
    setBooking(initialBooking);
  }, [initialBooking?._id, initialBooking?.trackingId]);

  useEffect(() => {
    if (booking) return;
    (async () => {
      const cached = await getCachedShipments(userId);
      if (cached.hit) {
        setActiveList(cached.data.filter((b) => !['Delivered', 'Cancelled', 'Failed'].includes(b.status)));
      }
      try {
        const res = await api.get('/bookings/my-shipments');
        if (res.data?.success && Array.isArray(res.data.data)) {
          await setCachedShipments(userId, res.data.data);
          setActiveList(res.data.data.filter((b) => !['Delivered', 'Cancelled', 'Failed'].includes(b.status)));
        }
      } catch {}
    })();
  }, [booking, userId]);

  useEffect(() => {
    const id = booking?.trackingId || booking?._id;
    if (!id) return;

    const fetchLatest = () => {
      api.get(`/bookings/${id}`)
        .then((res) => {
          if (res.data?.data) {
            const b = res.data.data;
            setBooking(b);
            const rObj = b.currentRider || b.assignedRider;
            if (rObj?.riderDetails?.currentLocation?.lat) {
              setRiderCoords({
                latitude: Number(rObj.riderDetails.currentLocation.lat),
                longitude: Number(rObj.riderDetails.currentLocation.lng),
              });
            }
          }
        })
        .catch(() => {});
    };

    fetchLatest();
    const timer = setInterval(fetchLatest, 4000);

    const socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    socket.on('connect', () => {
      socket.emit('join_track', { trackingId: booking.trackingId });
      if (booking._id) socket.emit('join_order', { orderId: String(booking._id) });
    });

    const onCoords = (data) => {
      const lat = Number(data?.lat);
      const lng = Number(data?.lng ?? data?.lon);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        setRiderCoords({ latitude: lat, longitude: lng });
      }
    };
    socket.on('rider_location', onCoords);
    socket.on('captain_location_changed', onCoords);
    socket.on('order_status_update', () => fetchLatest());

    return () => {
      clearInterval(timer);
      socket.disconnect();
    };
  }, [booking?.trackingId, booking?._id]);

  useEffect(() => {
    if (!booking) return;
    const isPickup = ['Pending', 'Booking Confirmed', 'Rider Assigned', 'Rider On the Way', 'Arrived at Pickup'].includes(booking.status);
    const target = isPickup ? booking.pickupLocation : booking.dropLocation;
    const startLat = riderCoords?.latitude || booking.pickupLocation?.lat;
    const startLng = riderCoords?.longitude || booking.pickupLocation?.lng;

    if (!startLat || !startLng || !target?.lat || !target?.lng) return;

    getGoogleRouteDistance(startLat, startLng, target.lat, target.lng, true).then((res) => {
      if (res) {
        setRoadInfo(res);
        if (Array.isArray(res.coordinates)) {
          setRouteCoords(res.coordinates.map(([lat, lng]) => ({ latitude: lat, longitude: lng })));
        }
      }
    });
  }, [booking?.status, riderCoords?.latitude, riderCoords?.longitude]);

  if (!booking) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.title}>Track Active Orders</Text>
        {activeList.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="navigate-outline" size={40} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No active deliveries</Text>
            <Text style={styles.emptySub}>When you book a parcel, live tracking appears here.</Text>
          </View>
        ) : (
          activeList.map((item) => (
            <TouchableOpacity key={item._id || item.trackingId} style={styles.listCard} onPress={() => setBooking(item)}>
              <View style={styles.rowBetween}>
                <Text style={styles.trackId}>#{item.trackingId}</Text>
                <Text style={styles.statusPill}>{item.status}</Text>
              </View>
              <Text style={styles.routeTxt} numberOfLines={1}>
                {item.pickupLocation?.address?.split(',')[0]} → {item.dropLocation?.address?.split(',')[0]}
              </Text>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    );
  }

  const pLat = Number(booking.pickupLocation?.lat) || 17.385;
  const pLng = Number(booking.pickupLocation?.lng) || 78.4867;
  const dLat = Number(booking.dropLocation?.lat) || pLat;
  const dLng = Number(booking.dropLocation?.lng) || pLng;
  const rider = booking.currentRider || booking.assignedRider;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => (onBack ? onBack() : setBooking(null))} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Track #{booking.trackingId}</Text>
        <View style={{ width: 28 }} />
      </View>

      <MapView
        style={styles.map}
        region={{
          latitude: riderCoords?.latitude || pLat,
          longitude: riderCoords?.longitude || pLng,
          latitudeDelta: 0.04,
          longitudeDelta: 0.04,
        }}
      >
        <Marker coordinate={{ latitude: pLat, longitude: pLng }} title="Pickup" pinColor="#16A34A" />
        <Marker coordinate={{ latitude: dLat, longitude: dLng }} title="Drop" pinColor="#DC2626" />
        {riderCoords && <Marker coordinate={riderCoords} title="Captain" pinColor="#FF6B00" />}
        {routeCoords.length > 1 && <Polyline coordinates={routeCoords} strokeColor="#0052CC" strokeWidth={4} />}
      </MapView>

      <View style={styles.sheet}>
        <View style={styles.rowBetween}>
          <Text style={styles.statusMain}>{booking.status}</Text>
          {roadInfo?.distanceKm != null && (
            <Text style={styles.etaBadge}>
              {roadInfo.durationMin ? `${roadInfo.durationMin} min • ` : ''}{roadInfo.distanceKm} km away
            </Text>
          )}
        </View>

        {booking.sender?.pickupOtp && (
          <Text style={styles.otpText}>Pickup OTP: {booking.sender.pickupOtp}</Text>
        )}

        {rider?.name && (
          <View style={styles.captainRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.capName}>{rider.name}</Text>
              <Text style={styles.capMeta}>{rider.riderDetails?.vehicleType || 'Captain'}</Text>
            </View>
            {rider.phone && (
              <TouchableOpacity
                style={styles.callBtn}
                onPress={() => Linking.openURL(`tel:${rider.phone}`).catch(() => {})}
              >
                <Ionicons name="call" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            )}
          </View>
        )}

        {['Pending', 'Booking Confirmed'].includes(booking.status) && (
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => {
              Alert.alert('Cancel Order', 'Are you sure you want to cancel this order?', [
                { text: 'No', style: 'cancel' },
                {
                  text: 'Yes, Cancel',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await api.post(`/bookings/${booking._id}/cancel`);
                      setBooking((prev) => ({ ...prev, status: 'Cancelled' }));
                    } catch {}
                  },
                },
              ]);
            }}
          >
            <Text style={styles.cancelText}>Cancel Booking</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16 },
  title: { fontSize: 18, fontWeight: '900', color: '#0F172A', marginBottom: 14 },
  emptyBox: { alignItems: 'center', marginTop: 60 },
  emptyTitle: { fontSize: 15, fontWeight: '900', color: '#334155', marginTop: 10 },
  emptySub: { fontSize: 12, fontWeight: '600', color: '#94A3B8', marginTop: 4 },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  trackId: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  statusPill: { fontSize: 11, fontWeight: '800', color: '#0052CC' },
  routeTxt: { fontSize: 12, fontWeight: '600', color: '#475569', marginTop: 6 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  map: { flex: 1 },
  sheet: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  statusMain: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  etaBadge: { fontSize: 12, fontWeight: '800', color: '#0052CC' },
  otpText: { fontSize: 13, fontWeight: '800', color: '#EA580C', marginTop: 6 },
  captainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  capName: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  capMeta: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  callBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    marginTop: 12,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelText: { color: '#DC2626', fontSize: 13, fontWeight: '800' },
});
