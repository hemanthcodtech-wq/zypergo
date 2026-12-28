import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { getCachedShipments, setCachedShipments } from '../services/customerCache';

export default function ShipmentsScreen({ onOpenOrder }) {
  const { user } = useAuth();
  const userId = user?._id || user?.id || user?.phone;

  const [shipments, setShipments] = useState([]);
  const [filter, setFilter] = useState('all'); // 'all' | 'active' | 'delivered'
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadShipments = async () => {
    const cached = await getCachedShipments(userId);
    if (cached.hit) {
      setShipments(cached.data);
    }
    try {
      const res = await api.get('/bookings/my-shipments');
      if (res.data?.success && Array.isArray(res.data.data)) {
        await setCachedShipments(userId, res.data.data);
        setShipments(res.data.data);
      }
    } catch {}
  };

  useEffect(() => {
    loadShipments();
  }, [userId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadShipments();
    setRefreshing(false);
  };

  const filtered = shipments.filter((item) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      String(item.trackingId || '').toLowerCase().includes(q) ||
      String(item.pickupLocation?.address || '').toLowerCase().includes(q) ||
      String(item.dropLocation?.address || '').toLowerCase().includes(q);
    if (!matchesSearch) return false;

    if (filter === 'active') {
      return !['Delivered', 'Cancelled', 'Failed'].includes(item.status);
    }
    if (filter === 'delivered') {
      return item.status === 'Delivered';
    }
    return true;
  });

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Text style={styles.headerTitle}>My Orders</Text>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search tracking ID or city..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
          />
        </View>

        <View style={styles.filterRow}>
          {[
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'delivered', label: 'Delivered' },
          ].map((f) => (
            <TouchableOpacity
              key={f.id}
              style={[styles.filterPill, filter === f.id && styles.filterPillActive]}
              onPress={() => setFilter(f.id)}
            >
              <Text style={[styles.filterText, filter === f.id && styles.filterTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item, idx) => String(item._id || item.trackingId || idx)}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0052CC" />}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="cube-outline" size={40} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No orders found</Text>
            <Text style={styles.emptySub}>Your booked shipments will appear here.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => onOpenOrder?.(item)}>
            <View style={styles.cardTop}>
              <Text style={styles.trackingId}>#{item.trackingId}</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{item.status}</Text>
              </View>
            </View>
            <Text style={styles.addrText} numberOfLines={1}>
              From: {item.pickupLocation?.address || 'Pickup'}
            </Text>
            <Text style={styles.addrText} numberOfLines={1}>
              To: {item.dropLocation?.address || 'Drop'}
            </Text>
            <View style={styles.cardBottom}>
              <Text style={styles.dateText}>{new Date(item.createdAt).toLocaleString()}</Text>
              <Text style={styles.amountText}>₹{item.pricing?.total || item.pricing?.totalAmount || 0}</Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A', marginBottom: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 13, fontWeight: '600', color: '#0F172A', padding: 0 },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: '#F1F5F9',
  },
  filterPillActive: { backgroundColor: '#0052CC' },
  filterText: { fontSize: 12, fontWeight: '800', color: '#475569' },
  filterTextActive: { color: '#FFFFFF' },
  listContent: { padding: 16, paddingBottom: 32 },
  emptyBox: { alignItems: 'center', marginTop: 60 },
  emptyTitle: { fontSize: 15, fontWeight: '900', color: '#334155', marginTop: 10 },
  emptySub: { fontSize: 12, fontWeight: '600', color: '#94A3B8', marginTop: 4 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  trackingId: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  badge: { backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  badgeText: { fontSize: 10, fontWeight: '800', color: '#0052CC' },
  addrText: { fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 3 },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  dateText: { fontSize: 11, fontWeight: '600', color: '#94A3B8' },
  amountText: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
});
