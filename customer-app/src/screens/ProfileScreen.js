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
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import api, { getImageUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ProfileScreen() {
  const { user, updateUser, refreshProfile, logout } = useAuth();
  const [walletBalance, setWalletBalance] = useState(Number(user?.walletBalance) || 0);
  const [faqs, setFaqs] = useState([]);
  const [expandedFaq, setExpandedFaq] = useState(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  useEffect(() => {
    refreshProfile();
    api.get('/referrals/me')
      .then((res) => {
        if (res.data?.success && res.data?.data) {
          setWalletBalance(Number(res.data.data.walletBalance) || 0);
        }
      })
      .catch(() => {});

    api.get('/support/queries')
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          setFaqs(res.data.data);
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
      </View>

      {/* Wallet & Pickup OTP */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>WALLET BALANCE</Text>
          <Text style={styles.statVal}>₹{walletBalance}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>PICKUP OTP</Text>
          <Text style={[styles.statVal, { color: '#0052CC' }]}>{user?.pickupOtp || '----'}</Text>
        </View>
      </View>

      {/* Support & Help (Email Only) */}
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

      {/* Privacy & Account */}
      <View style={styles.sectionCard}>
        <TouchableOpacity style={styles.menuRow} onPress={() => setShowPrivacyModal(true)}>
          <View style={styles.menuLeft}>
            <Ionicons name="shield-checkmark" size={18} color="#0052CC" />
            <Text style={styles.menuText}>Privacy Policy & Location Data</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
        </TouchableOpacity>

        <TouchableOpacity style={[styles.menuRow, { borderBottomWidth: 0 }]} onPress={logout}>
          <View style={styles.menuLeft}>
            <Ionicons name="log-out" size={18} color="#DC2626" />
            <Text style={[styles.menuText, { color: '#DC2626' }]}>Logout</Text>
          </View>
        </TouchableOpacity>
      </View>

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
  faqItem: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingVertical: 10,
  },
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A', marginBottom: 10 },
  modalBody: { fontSize: 13, fontWeight: '500', color: '#475569', lineHeight: 20, marginBottom: 16 },
  closeBtn: { backgroundColor: '#0052CC', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  closeBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
});
