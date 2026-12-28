import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl } from 'react-native';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function HistoryScreen() {
  const { user } = useAuth();
  const riderUid = user?._id || user?.id;
  const [orders, setOrders] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    if (!riderUid) return;
    try {
      const res = await api.get('/admin/bookings');
      if (res.data?.success && Array.isArray(res.data.data)) {
        const mine = res.data.data.filter(
          (b) =>
            String(b.assignedRider?._id || b.assignedRider || '') === String(riderUid) ||
            String(b.currentRider?._id || b.currentRider || '') === String(riderUid)
        );
        setOrders(mine);
      }
    } catch {}
  };

  useEffect(() => {
    load();
  }, [riderUid]);

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Text style={styles.title}>My Orders</Text>
      </View>
      <FlatList
        data={orders}
        keyExtractor={(item, i) => String(item._id || i)}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        ListEmptyComponent={<Text style={styles.empty}>No orders completed yet.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.trackId}>#{item.trackingId}</Text>
              <Text style={styles.status}>{item.status}</Text>
            </View>
            <Text style={styles.addr} numberOfLines={1}>
              {item.pickupLocation?.address?.split(',')[0]} → {item.dropLocation?.address?.split(',')[0]}
            </Text>
            <Text style={styles.payout}>₹{item.pricing?.riderPayout || item.pricing?.total || 0}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: { backgroundColor: '#FFFFFF', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  title: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  list: { padding: 16 },
  empty: { textAlign: 'center', marginTop: 48, color: '#94A3B8', fontWeight: '700' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  trackId: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  status: { fontSize: 11, fontWeight: '800', color: '#006D77' },
  addr: { fontSize: 12, fontWeight: '600', color: '#475569' },
  payout: { fontSize: 15, fontWeight: '900', color: '#16A34A', marginTop: 6 },
});
