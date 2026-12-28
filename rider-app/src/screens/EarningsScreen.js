import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function EarningsScreen() {
  const { user } = useAuth();
  const riderUid = user?._id || user?.id;
  const isHelper = user?.riderDetails?.partnerMode === 'Helper';
  const [earnings, setEarnings] = useState({ totalEarned: 0, totalOrders: 0, walletBalance: 0 });
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    if (!riderUid) return;
    try {
      const res = await api.get('/admin/bookings');
      if (res.data?.success && Array.isArray(res.data.data)) {
        const mine = res.data.data.filter(
          (b) =>
            b.status === 'Delivered' &&
            (String(b.assignedRider?._id || b.assignedRider || '') === String(riderUid) ||
              String(b.currentRider?._id || b.currentRider || '') === String(riderUid))
        );
        const sum = mine.reduce((acc, b) => acc + (Number(b.pricing?.riderPayout) || 0), 0);
        setEarnings({
          totalEarned: sum,
          totalOrders: mine.length,
          walletBalance: Number(user?.walletBalance) || 0,
        });
      }
    } catch {}
  };

  useEffect(() => {
    load();
  }, [riderUid]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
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
    >
      <Text style={styles.title}>Earnings Summary</Text>

      <View style={styles.heroCard}>
        <Text style={styles.heroLabel}>TOTAL EARNINGS</Text>
        <Text style={styles.heroVal}>₹{earnings.totalEarned}</Text>
      </View>

      <View style={styles.row}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>{isHelper ? 'TOTAL ORDERS' : 'TOTAL TRIPS'}</Text>
          <Text style={styles.statVal}>{earnings.totalOrders}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>WALLET</Text>
          <Text style={styles.statVal}>₹{earnings.walletBalance}</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16 },
  title: { fontSize: 18, fontWeight: '900', color: '#0F172A', marginBottom: 14 },
  heroCard: {
    backgroundColor: '#006D77',
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
  },
  heroLabel: { fontSize: 11, fontWeight: '800', color: '#CCFBF1' },
  heroVal: { fontSize: 32, fontWeight: '900', color: '#FFFFFF', marginTop: 6 },
  row: { flexDirection: 'row', gap: 10 },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statLabel: { fontSize: 10, fontWeight: '800', color: '#64748B', marginBottom: 4 },
  statVal: { fontSize: 22, fontWeight: '900', color: '#0F172A' },
});
