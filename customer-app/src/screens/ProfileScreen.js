import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  Linking,
  Modal,
  Alert,
  TextInput,
  Share,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import api, { getImageUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ProfileScreen() {
  const { user, updateUser, refreshProfile, logout } = useAuth();
  const [walletBalance, setWalletBalance] = useState(Number(user?.walletBalance) || 0);
  const [walletTransactions, setWalletTransactions] = useState([]);
  const [referralCode, setReferralCode] = useState(user?.referralCode || '');
  const [referralCount, setReferralCount] = useState(0);
  const [faqs, setFaqs] = useState([]);
  const [expandedFaq, setExpandedFaq] = useState(null);
  const [vehicles, setVehicles] = useState([]);

  // Modals
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [showRateCardModal, setShowRateCardModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState(user?.name || '');
  const [editEmail, setEditEmail] = useState(user?.email || '');
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    refreshProfile();
    api.get('/referrals/me')
      .then((res) => {
        if (res.data?.success && res.data?.data) {
          setWalletBalance(Number(res.data.data.walletBalance) || 0);
          setWalletTransactions(res.data.data.transactions || []);
          if (res.data.data.referralCode) setReferralCode(res.data.data.referralCode);
          if (typeof res.data.data.totalReferrals === 'number') setReferralCount(res.data.data.totalReferrals);
        }
      })
      .catch(() => {});

    api.get('/support/faqs')
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          setFaqs(res.data.data);
        }
      })
      .catch(() => {});

    api.get('/pricing/public-vehicles')
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          setVehicles(res.data.data.filter((v) => v.isActive !== false));
        }
      })
      .catch(() => {});
  }, []);

  const handlePickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') {
      Alert.alert('Permission Required', 'Allow photo library access to update your profile picture.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const dataUri = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
    await updateUser({ photoUrl: dataUri });

    try {
      const uid = user?._id || user?.id;
      if (uid) {
        await api.put('/users/profile', { userId: uid, photoUrl: dataUri });
      }
    } catch {}
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert('Required', 'Name cannot be empty.');
      return;
    }
    setSavingEdit(true);
    try {
      const uid = user?._id || user?.id;
      await api.put('/users/profile', {
        userId: uid,
        name: editName.trim(),
        email: editEmail.trim() || undefined,
      });
      await updateUser({ name: editName.trim(), email: editEmail.trim() });
      setShowEditModal(false);
    } catch {
      Alert.alert('Error', 'Failed to update profile.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleShareReferral = async () => {
    const code = referralCode || user?.referralCode || 'ZYPERGO';
    try {
      await Share.share({
        message: `Send parcels fast with ZyperGo! Use my referral code ${code} when signing up and earn wallet rewards. Download now: https://zypergo.com`,
      });
    } catch {}
  };

  const handleSupportEmail = () => {
    Linking.openURL('mailto:zypergo2026@gmail.com?subject=ZyperGo%20Customer%20Support').catch(() => {
      Alert.alert('Support Email', 'Please email us at zypergo2026@gmail.com');
    });
  };

  const photoSrc = getImageUrl(user?.photoUrl);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* User Card */}
      <View style={styles.profileCard}>
        <TouchableOpacity onPress={handlePickPhoto} style={styles.avatarWrap}>
          {photoSrc ? (
            <Image source={{ uri: photoSrc }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarInitial}>{(user?.name || 'C').charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <View style={styles.camBadge}>
            <Ionicons name="camera" size={12} color="#FFFFFF" />
          </View>
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{user?.name || 'Customer'}</Text>
          <Text style={styles.meta}>{user?.phone || 'No mobile'}</Text>
          {!!user?.email && <Text style={styles.meta}>{user.email}</Text>}
        </View>

        <TouchableOpacity
          style={styles.editIconBtn}
          onPress={() => {
            setEditName(user?.name || '');
            setEditEmail(user?.email || '');
            setShowEditModal(true);
          }}
        >
          <Ionicons name="create-outline" size={18} color="#0052CC" />
        </TouchableOpacity>
      </View>

      {/* Wallet & Pickup OTP */}
      <View style={styles.statsRow}>
        <TouchableOpacity style={styles.statCard} onPress={() => setShowWalletModal(true)}>
          <Text style={styles.statLabel}>WALLET BALANCE</Text>
          <Text style={styles.statVal}>₹{walletBalance}</Text>
          <Text style={styles.statSub}>Tap for history →</Text>
        </TouchableOpacity>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>PERMANENT PICKUP OTP</Text>
          <Text style={[styles.statVal, { color: '#0052CC' }]}>{user?.pickupOtp || '----'}</Text>
          <Text style={styles.statSub}>Share with Captain</Text>
        </View>
      </View>

      {/* Refer & Earn Card */}
      <View style={styles.referCard}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={styles.referIcon}>
              <Ionicons name="gift" size={20} color="#EA580C" />
            </View>
            <View>
              <Text style={styles.referTitle}>Refer & Earn Rewards</Text>
              <Text style={styles.referSub}>Invite friends & earn ZyperGo Wallet cash</Text>
            </View>
          </View>
          <Text style={styles.referCount}>{referralCount} Invited</Text>
        </View>

        <View style={styles.codeRow}>
          <View style={styles.codeBox}>
            <Text style={styles.codeLabel}>YOUR CODE</Text>
            <Text style={styles.codeValue}>{referralCode || user?.referralCode || 'ZYP2026'}</Text>
          </View>
          <TouchableOpacity style={styles.shareBtn} onPress={handleShareReferral}>
            <Ionicons name="share-social" size={16} color="#FFFFFF" />
            <Text style={styles.shareBtnText}>Invite & Earn</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Quick Menu (Rate Card, Privacy) */}
      <View style={styles.sectionCard}>
        <TouchableOpacity style={styles.menuRow} onPress={() => setShowRateCardModal(true)}>
          <View style={styles.menuLeft}>
            <Ionicons name="pricetag" size={18} color="#0052CC" />
            <Text style={styles.menuText}>Vehicle Rate Card</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
        </TouchableOpacity>

        <TouchableOpacity style={[styles.menuRow, { borderBottomWidth: 0 }]} onPress={() => setShowPrivacyModal(true)}>
          <View style={styles.menuLeft}>
            <Ionicons name="shield-checkmark" size={18} color="#0052CC" />
            <Text style={styles.menuText}>Privacy Policy & Location Data</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
        </TouchableOpacity>
      </View>

      {/* Support & Help (Email Only + Popular Queries) */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Support & Help</Text>
        <TouchableOpacity style={styles.emailBtn} onPress={handleSupportEmail}>
          <Ionicons name="mail" size={18} color="#FFFFFF" />
          <Text style={styles.emailBtnText}>Email Support (zypergo2026@gmail.com)</Text>
        </TouchableOpacity>

        {faqs.length > 0 && (
          <View style={{ marginTop: 14 }}>
            <Text style={styles.faqHeading}>Popular Queries</Text>
            {faqs.map((q, idx) => {
              const isOpen = expandedFaq === idx;
              return (
                <TouchableOpacity
                  key={q._id || idx}
                  style={styles.faqItem}
                  onPress={() => setExpandedFaq(isOpen ? null : idx)}
                >
                  <View style={styles.faqTop}>
                    <Text style={styles.faqQ}>{q.question}</Text>
                    <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color="#64748B" />
                  </View>
                  {isOpen && <Text style={styles.faqA}>{q.answer}</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Ionicons name="log-out" size={18} color="#DC2626" />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>

      {/* Wallet Modal */}
      <Modal visible={showWalletModal} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>ZyperGo Wallet • ₹{walletBalance}</Text>
            <ScrollView style={{ maxHeight: 260, marginBottom: 14 }}>
              {walletTransactions.length === 0 ? (
                <Text style={{ color: '#64748B', fontSize: 13 }}>No wallet transactions yet.</Text>
              ) : (
                walletTransactions.map((tx, i) => (
                  <View key={i} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A' }}>{tx.description || tx.type}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: tx.type === 'credit' ? '#16A34A' : '#DC2626' }}>
                      {tx.type === 'credit' ? '+' : '-'}₹{tx.amount}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setShowWalletModal(false)}>
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Rate Card Modal */}
      <Modal visible={showRateCardModal} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Vehicle Rate Card</Text>
            <ScrollView style={{ maxHeight: 320, marginBottom: 14 }}>
              {vehicles.map((v) => (
                <View key={v.vehicleType} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
                  <Text style={{ fontSize: 14, fontWeight: '900', color: '#0F172A' }}>{v.displayName} (Up to {v.maxWeight} kg)</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#0052CC', marginTop: 2 }}>
                    Base ₹{v.baseFare} (up to {v.baseKm} km) • +₹{v.perKm}/km
                  </Text>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setShowRateCardModal(false)}>
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Edit Profile Modal */}
      <Modal visible={showEditModal} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <Text style={styles.editLabel}>Full Name</Text>
            <TextInput style={styles.editInput} value={editName} onChangeText={setEditName} />
            <Text style={styles.editLabel}>Email</Text>
            <TextInput style={styles.editInput} value={editEmail} onChangeText={setEditEmail} autoCapitalize="none" />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={[styles.closeBtn, { flex: 1, backgroundColor: '#E2E8F0' }]} onPress={() => setShowEditModal(false)}>
                <Text style={[styles.closeBtnText, { color: '#334155' }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.closeBtn, { flex: 1 }]} onPress={handleSaveProfile} disabled={savingEdit}>
                <Text style={styles.closeBtnText}>{savingEdit ? 'Saving...' : 'Save'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Privacy Policy Modal */}
      <Modal visible={showPrivacyModal} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Privacy Policy</Text>
            <Text style={styles.modalBody}>
              ZyperGo collects foreground GPS location only when you tap Locate Me or select pickup/drop locations while using the app. Location data is used strictly for address detection, route distance calculation, and order delivery.
            </Text>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setShowPrivacyModal(false)}>
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 36 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  avatarWrap: { position: 'relative' },
  avatar: { width: 64, height: 64, borderRadius: 32 },
  avatarPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#0052CC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: '#FFFFFF', fontSize: 24, fontWeight: '900' },
  camBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  name: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  meta: { fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 2 },
  editIconBtn: { padding: 8, backgroundColor: '#EFF6FF', borderRadius: 12 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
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
  statSub: { fontSize: 10.5, fontWeight: '700', color: '#0052CC', marginTop: 4 },
  referCard: {
    backgroundColor: '#FFF7ED',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FED7AA',
    marginBottom: 14,
  },
  referIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  referTitle: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  referSub: { fontSize: 11, fontWeight: '600', color: '#9A3412' },
  referCount: { fontSize: 11, fontWeight: '900', color: '#EA580C' },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  codeBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#FDBA74',
  },
  codeLabel: { fontSize: 9, fontWeight: '800', color: '#9A3412' },
  codeValue: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EA580C',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
  },
  shareBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 14, fontWeight: '900', color: '#0F172A', marginBottom: 12 },
  emailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0052CC',
    borderRadius: 14,
    paddingVertical: 13,
  },
  emailBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  faqHeading: { fontSize: 12, fontWeight: '800', color: '#475569', marginBottom: 8 },
  faqItem: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingVertical: 10 },
  faqTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  faqQ: { flex: 1, fontSize: 12, fontWeight: '800', color: '#0F172A', paddingRight: 8 },
  faqA: { fontSize: 12, fontWeight: '500', color: '#475569', marginTop: 6, lineHeight: 18 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  menuText: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutText: { color: '#DC2626', fontSize: 14, fontWeight: '900' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.65)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A', marginBottom: 12 },
  modalBody: { fontSize: 13, fontWeight: '500', color: '#475569', lineHeight: 20, marginBottom: 16 },
  editLabel: { fontSize: 11, fontWeight: '800', color: '#64748B', marginBottom: 4 },
  editInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
  },
  closeBtn: { backgroundColor: '#0052CC', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  closeBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
});
