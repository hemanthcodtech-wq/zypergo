import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function HistoryScreen() {
  const { user } = useAuth();
  const riderUid = user?._id || user?.id;
  const [orders, setOrders] = useState([]);
  const [rejectedOrders, setRejectedOrders] = useState([]);
  const [tab, setTab] = useState('all'); // 'all' | 'completed' | 'active' | 'rejected'
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    if (!riderUid) return;
    try {
      const [res, rejRaw] = await Promise.allSettled([
        api.get('/admin/bookings'),
        AsyncStorage.getItem(`zypergo_rejected_orders_${riderUid}`),
      ]);
      if (res.status === 'fulfilled' && res.value?.data?.success && Array.isArray(res.value.data.data)) {
        const mine = res.value.data.data.filter(
          (b) =>
            String(b.assignedRider?._id || b.assignedRider || '') === String(riderUid) ||
            String(b.currentRider?._id || b.currentRider || '') === String(riderUid)
        );
        setOrders(mine);
      }
      if (rejRaw.status === 'fulfilled' && rejRaw.value) {
        const parsed = JSON.parse(rejRaw.value);
        if (Array.isArray(parsed)) setRejectedOrders(parsed);
      }
    } catch {}
  };

  useEffect(() => {
    load();
  }, [riderUid]);

  const activeStatuses = ['Rider Assigned', 'Rider On the Way', 'Arrived at Pickup', 'Picked Up', 'In Transit', 'Out for Delivery'];
  const displayed =
    tab === 'rejected'
      ? rejectedOrders
      : tab === 'completed'
      ? orders.filter((o) => o.status === 'Delivered')
      : tab === 'active'
      ? orders.filter((o) => activeStatuses.includes(o.status))
      : orders;

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Text style={styles.title}>My Orders</Text>
        <View style={styles.tabRow}>
          {[
            { id: 'all', label: `All (${orders.length})` },
            { id: 'active', label: 'Active' },
            { id: 'completed', label: 'Completed' },
            { id: 'rejected', label: `Rejected (${rejectedOrders.length})` },
          ].map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabPill, tab === t.id && styles.tabPillActive]}
              onPress={() => setTab(t.id)}
            >
              <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={displayed}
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
        ListEmptyComponent={<Text style={styles.empty}>No {tab === 'all' ? '' : tab + ' '}orders found.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.trackId}>#{item.trackingId}</Text>
              <Text style={[styles.status, item.status === 'Rejected' && { color: '#DC2626' }]}>
                {item.status}
              </Text>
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
  topBar: { backgroundColor: '#FFFFFF', padding: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  title: { fontSize: 18, fontWeight: '900', color: '#0F172A', marginBottom: 10 },
  tabRow: { flexDirection: 'row', gap: 6 },
  tabPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  tabPillActive: { backgroundColor: '#006D77' },
  tabText: { fontSize: 10.5, fontWeight: '800', color: '#475569' },
  tabTextActive: { color: '#FFFFFF' },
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
