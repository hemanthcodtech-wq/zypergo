import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function EarningsScreen() {
  const { user } = useAuth();
  const riderUid = user?._id || user?.id;
  const isHelper = user?.riderDetails?.partnerMode === 'Helper';

  const [earnings, setEarnings] = useState({
    totalEarnings: 0,
    walletBalance: 0,
    cashCollected: 0,
    totalOrders: 0,
  });
  const [history, setHistory] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  // Withdrawal Form State
  const savedBank = user?.riderDetails?.bankDetails || {};
  const [payoutMethod, setPayoutMethod] = useState('UPI'); // 'UPI' | 'BANK' | 'QR'
  const [amount, setAmount] = useState('');
  const [upiId, setUpiId] = useState(savedBank.upiId || '');
  const [accountHolderName, setAccountHolderName] = useState(savedBank.accountHolderName || user?.name || '');
  const [bankName, setBankName] = useState(savedBank.bankName || '');
  const [accountNumber, setAccountNumber] = useState(savedBank.accountNumber || '');
  const [ifscCode, setIfscCode] = useState(savedBank.ifscCode || '');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [uploadingQr, setUploadingQr] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!riderUid) return;
    try {
      const [meRes, histRes, wdRes] = await Promise.allSettled([
        api.get(`/rider/me?userId=${riderUid}`),
        api.get(`/rider/history?userId=${riderUid}`),
        api.get(`/rider/withdrawals?userId=${riderUid}`),
      ]);

      let liveEarn = null;
      if (meRes.status === 'fulfilled' && meRes.value?.data?.success) {
        const u = meRes.value.data.data;
        liveEarn = u?.riderDetails?.earnings || null;
        const b = u?.riderDetails?.bankDetails;
        if (b) {
          if (!upiId && b.upiId) setUpiId(b.upiId);
          if (!accountNumber && b.accountNumber) setAccountNumber(b.accountNumber);
          if (!ifscCode && b.ifscCode) setIfscCode(b.ifscCode);
          if (!bankName && b.bankName) setBankName(b.bankName);
          if (!accountHolderName && b.accountHolderName) setAccountHolderName(b.accountHolderName);
        }
      }

      let histList = [];
      if (histRes.status === 'fulfilled' && histRes.value?.data?.success && Array.isArray(histRes.value.data.data)) {
        histList = histRes.value.data.data;
        setHistory(histList);
      }

      if (wdRes.status === 'fulfilled' && wdRes.value?.data?.success && Array.isArray(wdRes.value.data.data)) {
        setWithdrawals(wdRes.value.data.data);
      }

      setEarnings({
        totalEarnings: Number(liveEarn?.totalEarnings ?? user?.riderDetails?.earnings?.totalEarnings ?? 0),
        walletBalance: Number(liveEarn?.walletBalance ?? user?.riderDetails?.earnings?.walletBalance ?? 0),
        cashCollected: Number(liveEarn?.cashCollected ?? user?.riderDetails?.earnings?.cashCollected ?? 0),
        totalOrders: histList.length,
      });
    } catch {}
  };

  useEffect(() => {
    load();
  }, [riderUid]);

  const handlePickQr = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') {
      Alert.alert('Permission Required', 'Please allow gallery access to upload your Payment QR.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
    });
    if (res.canceled || !res.assets?.[0]) return;

    setUploadingQr(true);
    try {
      const asset = res.assets[0];
      const fd = new FormData();
      fd.append('file', {
        uri: asset.uri,
        name: asset.fileName || 'qr_code.jpg',
        type: asset.mimeType || 'image/jpeg',
      });
      const up = await api.post('/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (up.data?.success && up.data?.url) {
        setQrCodeUrl(up.data.url);
      } else {
        Alert.alert('Upload Failed', 'Could not upload QR image.');
      }
    } catch {
      Alert.alert('Upload Failed', 'Could not upload QR image. Please try again.');
    } finally {
      setUploadingQr(false);
    }
  };

  const handleWithdraw = async () => {
    const amt = Number(amount);
    if (!amount || Number.isNaN(amt) || amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid withdrawal amount.');
      return;
    }
    if (amt > earnings.walletBalance) {
      Alert.alert('Insufficient Balance', 'Amount exceeds your available wallet balance.');
      return;
    }
    if (payoutMethod === 'UPI' && !upiId.trim()) {
      Alert.alert('UPI Required', 'Please enter your UPI ID (e.g. name@ybl).');
      return;
    }
    if (payoutMethod === 'BANK' && (!accountNumber.trim() || !ifscCode.trim() || !accountHolderName.trim())) {
      Alert.alert('Bank Details Required', 'Please enter Account Holder Name, Account Number, and IFSC Code.');
      return;
    }
    if (payoutMethod === 'QR' && !qrCodeUrl) {
      Alert.alert('QR Required', 'Please upload your Payment QR Code image.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/rider/withdraw', {
        userId: riderUid,
        amount: amt,
        payoutMethod,
        upiId: payoutMethod === 'UPI' ? upiId.trim() : '',
        vpa: payoutMethod === 'UPI' ? upiId.trim() : '',
        accountHolderName: payoutMethod === 'BANK' ? accountHolderName.trim() : user?.name || '',
        bankName: payoutMethod === 'BANK' ? bankName.trim() : '',
        accountNumber: payoutMethod === 'BANK' ? accountNumber.trim() : '',
        ifscCode: payoutMethod === 'BANK' ? ifscCode.toUpperCase().trim() : '',
        qrCodeUrl: payoutMethod === 'QR' ? qrCodeUrl : '',
      });
      if (res.data?.success) {
        Alert.alert(
          'Withdrawal Requested',
          res.data.message || `Withdrawal request of ₹${amt} submitted to Admin.`
        );
        setAmount('');
        if (payoutMethod === 'QR') setQrCodeUrl('');
        await load();
      } else {
        Alert.alert('Failed', res.data?.error || 'Could not submit withdrawal request.');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to submit withdrawal request.');
    } finally {
      setSubmitting(false);
    }
  };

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
      <Text style={styles.title}>Earnings & Payouts</Text>

      {/* Hero Wallet Card */}
      <View style={styles.heroCard}>
        <Text style={styles.heroLabel}>AVAILABLE FOR WITHDRAWAL</Text>
        <Text style={styles.heroVal}>₹{earnings.walletBalance}</Text>
        <View style={styles.heroSubRow}>
          <Text style={styles.heroSubText}>Total Earned: ₹{earnings.totalEarnings}</Text>
          <Text style={styles.heroSubText}>Cash Collected: ₹{earnings.cashCollected}</Text>
        </View>
      </View>

      {/* Stats Row */}
      <View style={styles.row}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>{isHelper ? 'TOTAL ORDERS' : 'TOTAL TRIPS'}</Text>
          <Text style={styles.statVal}>{earnings.totalOrders}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>PENDING PAYOUTS</Text>
          <Text style={styles.statVal}>
            {withdrawals.filter((w) => w.status === 'Pending').length}
          </Text>
        </View>
      </View>

      {/* Withdraw Section */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Withdraw to Bank / UPI</Text>

        {/* Payout Method Tabs */}
        <View style={styles.methodRow}>
          {[
            { id: 'UPI', label: 'UPI ID', icon: 'phone-portrait-outline' },
            { id: 'BANK', label: 'Bank', icon: 'business-outline' },
            { id: 'QR', label: 'Upload QR', icon: 'qr-code-outline' },
          ].map((m) => {
            const active = payoutMethod === m.id;
            return (
              <TouchableOpacity
                key={m.id}
                style={[styles.methodTab, active && styles.methodTabActive]}
                onPress={() => setPayoutMethod(m.id)}
              >
                <Ionicons name={m.icon} size={15} color={active ? '#006D77' : '#64748B'} />
                <Text style={[styles.methodTabText, active && styles.methodTabTextActive]}>{m.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Amount Input + Max */}
        <View style={styles.amountRow}>
          <Text style={styles.rupeePrefix}>₹</Text>
          <TextInput
            style={styles.amountInput}
            placeholder="Enter withdrawal amount"
            placeholderTextColor="#94A3B8"
            value={amount}
            onChangeText={(t) => setAmount(t.replace(/[^\d]/g, ''))}
            keyboardType="number-pad"
          />
          {earnings.walletBalance > 0 && (
            <TouchableOpacity
              style={styles.maxBtn}
              onPress={() => setAmount(String(Math.floor(earnings.walletBalance)))}
            >
              <Text style={styles.maxBtnText}>MAX</Text>
            </TouchableOpacity>
          )}
        </View>

        {payoutMethod === 'UPI' && (
          <TextInput
            style={styles.input}
            placeholder="Enter UPI ID (e.g. name@ybl)"
            placeholderTextColor="#94A3B8"
            value={upiId}
            onChangeText={setUpiId}
            autoCapitalize="none"
          />
        )}

        {payoutMethod === 'BANK' && (
          <View style={{ gap: 8 }}>
            <TextInput
              style={styles.input}
              placeholder="Account Holder Name *"
              placeholderTextColor="#94A3B8"
              value={accountHolderName}
              onChangeText={setAccountHolderName}
            />
            <TextInput
              style={styles.input}
              placeholder="Bank Name (Optional)"
              placeholderTextColor="#94A3B8"
              value={bankName}
              onChangeText={setBankName}
            />
            <TextInput
              style={styles.input}
              placeholder="Account Number *"
              placeholderTextColor="#94A3B8"
              value={accountNumber}
              onChangeText={setAccountNumber}
              keyboardType="number-pad"
            />
            <TextInput
              style={styles.input}
              placeholder="IFSC Code *"
              placeholderTextColor="#94A3B8"
              value={ifscCode}
              onChangeText={(t) => setIfscCode(t.toUpperCase())}
              autoCapitalize="characters"
            />
          </View>
        )}

        {payoutMethod === 'QR' && (
          <View>
            <TouchableOpacity style={styles.qrUploadBtn} onPress={handlePickQr} disabled={uploadingQr}>
              {uploadingQr ? (
                <ActivityIndicator size="small" color="#006D77" />
              ) : (
                <>
                  <Ionicons name="cloud-upload-outline" size={18} color="#006D77" />
                  <Text style={styles.qrUploadText}>
                    {qrCodeUrl ? 'QR Code Uploaded (Tap to change)' : 'Upload Payment QR Code'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
            {!!qrCodeUrl && (
              <Image source={{ uri: qrCodeUrl }} style={styles.qrPreview} resizeMode="contain" />
            )}
          </View>
        )}

        <TouchableOpacity
          style={[styles.withdrawBtn, (submitting || uploadingQr) && { opacity: 0.6 }]}
          onPress={handleWithdraw}
          disabled={submitting || uploadingQr}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.withdrawBtnText}>Request Withdrawal</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Withdrawal History */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Withdrawal Requests</Text>
        {withdrawals.length === 0 ? (
          <Text style={styles.emptyText}>No withdrawal requests yet.</Text>
        ) : (
          withdrawals.slice(0, 10).map((w) => {
            const badgeBg =
              w.status === 'Approved' ? '#DCFCE7' : w.status === 'Rejected' ? '#FEE2E2' : '#FEF3C7';
            const badgeColor =
              w.status === 'Approved' ? '#15803D' : w.status === 'Rejected' ? '#B91C1C' : '#B45309';
            return (
              <View key={w._id} style={styles.listItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listTitle}>
                    ₹{w.amount} • {w.payoutMethod || 'UPI'}
                  </Text>
                  <Text style={styles.listSub}>
                    {new Date(w.createdAt).toLocaleDateString('en-IN')}
                  </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: badgeBg }]}>
                  <Text style={[styles.badgeText, { color: badgeColor }]}>{w.status}</Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Recent Trip Payouts */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Recent Trip Payouts</Text>
        {history.length === 0 ? (
          <Text style={styles.emptyText}>No completed trips yet.</Text>
        ) : (
          history.slice(0, 10).map((h) => (
            <View key={h._id} style={styles.listItem}>
              <View style={{ flex: 1 }}>
                <Text style={styles.listTitle}>#{h.trackingId || h._id?.slice(-6)}</Text>
                <Text style={styles.listSub} numberOfLines={1}>
                  {h.dropLocation?.address || 'Delivered'}
                </Text>
              </View>
              <Text style={styles.creditText}>+₹{h.pricing?.riderPayout || h.pricing?.total || 0}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 18, fontWeight: '900', color: '#0F172A', marginBottom: 14 },
  heroCard: {
    backgroundColor: '#006D77',
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
  },
  heroLabel: { fontSize: 11, fontWeight: '800', color: '#CCFBF1' },
  heroVal: { fontSize: 32, fontWeight: '900', color: '#FFFFFF', marginTop: 6 },
  heroSubRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  heroSubText: { fontSize: 12, fontWeight: '700', color: '#E2E8F0' },
  row: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statLabel: { fontSize: 10, fontWeight: '800', color: '#64748B', marginBottom: 4 },
  statVal: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 14.5, fontWeight: '900', color: '#0F172A', marginBottom: 12 },
  methodRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  methodTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  methodTabActive: { backgroundColor: '#CCFBF1', borderColor: '#006D77' },
  methodTabText: { fontSize: 11.5, fontWeight: '800', color: '#64748B' },
  methodTabTextActive: { color: '#006D77' },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  rupeePrefix: { fontSize: 16, fontWeight: '900', color: '#0F172A', marginRight: 6 },
  amountInput: { flex: 1, paddingVertical: 11, fontSize: 14, fontWeight: '800', color: '#0F172A' },
  maxBtn: { backgroundColor: '#E0F2FE', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  maxBtnText: { fontSize: 11, fontWeight: '900', color: '#0284C7' },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },
  qrUploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F0FDFA',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#006D77',
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: 10,
  },
  qrUploadText: { fontSize: 12.5, fontWeight: '800', color: '#006D77' },
  qrPreview: { width: 120, height: 120, alignSelf: 'center', marginBottom: 10, borderRadius: 10 },
  withdrawBtn: {
    backgroundColor: '#006D77',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 6,
  },
  withdrawBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  emptyText: { fontSize: 12, fontWeight: '600', color: '#94A3B8', textAlign: 'center', paddingVertical: 10 },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  listTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  listSub: { fontSize: 11, fontWeight: '600', color: '#64748B', marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  badgeText: { fontSize: 11, fontWeight: '900' },
  creditText: { fontSize: 14, fontWeight: '900', color: '#16A34A' },
});
