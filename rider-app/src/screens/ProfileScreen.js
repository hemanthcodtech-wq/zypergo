import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  Switch,
  Linking,
  Alert,
  Vibration,
} from 'react-native';
import { Audio } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import api, { getImageUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';

const BUZZER_ASSET = require('../../assets/order_buzzer.wav');

export default function ProfileScreen() {
  const { user, updateUser, refreshProfile, logout } = useAuth();
  const riderUid = user?._id || user?.id;
  const isHelper = user?.riderDetails?.partnerMode === 'Helper';
  const [localAndHubOnly, setLocalAndHubOnly] = useState(Boolean(user?.riderDetails?.localAndHubOnly));
  const [onMyWayToHome, setOnMyWayToHome] = useState(Boolean(user?.riderDetails?.onMyWayToHome));
  const [testingSound, setTestingSound] = useState(false);

  useEffect(() => {
    refreshProfile();
  }, []);

  const handlePickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    const dataUri = a.base64 ? `data:image/jpeg;base64,${a.base64}` : a.uri;
    await updateUser({ photoUrl: dataUri });
    try {
      if (riderUid) {
        await api.put('/users/profile', { userId: riderUid, photoUrl: dataUri });
      }
    } catch {}
  };

  const togglePref = async (key, val) => {
    if (key === 'localAndHubOnly') setLocalAndHubOnly(val);
    if (key === 'onMyWayToHome') setOnMyWayToHome(val);
    try {
      await api.post('/rider/shift', { userId: riderUid, [key]: val });
      await updateUser({ riderDetails: { ...(user?.riderDetails || {}), [key]: val } });
    } catch {}
  };

  const handleTestBuzzer = async () => {
    if (testingSound) return;
    setTestingSound(true);
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      const { sound } = await Audio.Sound.createAsync(BUZZER_ASSET, { shouldPlay: true, volume: 1.0 });
      try { Vibration.vibrate([0, 400, 200, 400]); } catch {}
      setTimeout(async () => {
        try {
          await sound.stopAsync();
          await sound.unloadAsync();
        } catch {}
        setTestingSound(false);
      }, 2500);
    } catch {
      setTestingSound(false);
      Alert.alert('Sound Error', 'Could not play buzzer test sound.');
    }
  };

  const photoSrc = getImageUrl(user?.photoUrl);
  const rd = user?.riderDetails || {};
  const bank = rd.bankDetails || {};

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Profile Hero */}
      <View style={styles.card}>
        <TouchableOpacity onPress={handlePickPhoto} style={styles.avatarWrap}>
          {photoSrc ? (
            <Image source={{ uri: photoSrc }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarInitial}>{(user?.name || 'P').charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <View style={styles.camBadge}>
            <Ionicons name="camera" size={11} color="#FFFFFF" />
          </View>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{user?.name || 'Partner'}</Text>
          <Text style={styles.meta}>{user?.phone || ''}</Text>
          {!!user?.email && <Text style={styles.meta}>{user.email}</Text>}
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
            <Text style={styles.roleBadge}>
              {isHelper ? `Helper • ${rd.helperWorkType || 'Load & Unload'}` : rd.vehicleType || 'Captain'}
            </Text>
            <Text style={[styles.roleBadge, { backgroundColor: '#DCFCE7', color: '#15803D' }]}>
              {rd.approvalStatus || 'Approved'}
            </Text>
          </View>
        </View>
      </View>

      {/* Vehicle & Documents Info */}
      <View style={styles.cardCol}>
        <Text style={styles.sectionTitle}>{isHelper ? 'Partner Details' : 'Vehicle & Documents'}</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Mode</Text>
          <Text style={styles.infoVal}>{isHelper ? 'Helper / Loader' : 'Captain (Delivery Partner)'}</Text>
        </View>
        {!isHelper && (
          <>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Vehicle Type</Text>
              <Text style={styles.infoVal}>{rd.vehicleType || '—'}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Vehicle Number</Text>
              <Text style={styles.infoVal}>{rd.vehicleNumber || '—'}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>License Number</Text>
              <Text style={styles.infoVal}>{rd.drivingLicenseNumber || rd.licenseNumber || '—'}</Text>
            </View>
          </>
        )}
      </View>

      {/* Saved Bank / UPI */}
      <View style={styles.cardCol}>
        <Text style={styles.sectionTitle}>Bank & UPI Details</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>UPI ID</Text>
          <Text style={styles.infoVal}>{bank.upiId || 'Not added'}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Bank Account</Text>
          <Text style={styles.infoVal}>
            {bank.accountNumber ? `••••${bank.accountNumber.slice(-4)}` : 'Not added'}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>IFSC Code</Text>
          <Text style={styles.infoVal}>{bank.ifscCode || '—'}</Text>
        </View>
      </View>

      {/* Trip Preferences (Captains only, removed for Helpers) */}
      {!isHelper && (
        <View style={styles.cardCol}>
          <Text style={styles.sectionTitle}>Trip Preferences</Text>
          <View style={styles.prefRow}>
            <Text style={styles.prefLabel}>Local & Hub Trips Only</Text>
            <Switch value={localAndHubOnly} onValueChange={(v) => togglePref('localAndHubOnly', v)} />
          </View>
          <View style={styles.prefRow}>
            <Text style={styles.prefLabel}>On My Way to Home</Text>
            <Switch value={onMyWayToHome} onValueChange={(v) => togglePref('onMyWayToHome', v)} />
          </View>
        </View>
      )}

      {/* Buzzer Test */}
      <View style={styles.cardCol}>
        <Text style={styles.sectionTitle}>Order Alert Sound</Text>
        <TouchableOpacity style={styles.buzzerBtn} onPress={handleTestBuzzer} disabled={testingSound}>
          <Ionicons name="volume-high" size={18} color="#EA580C" />
          <Text style={styles.buzzerBtnText}>
            {testingSound ? 'Playing Buzzer Alert...' : 'Test Order Buzzer Sound'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Support & Help */}
      <View style={styles.cardCol}>
        <Text style={styles.sectionTitle}>Support & Help</Text>
        <TouchableOpacity
          style={styles.emailBtn}
          onPress={() =>
            Linking.openURL('mailto:zypergo2026@gmail.com?subject=ZyperGo%20Partner%20Support').catch(() =>
              Alert.alert('Support Email', 'zypergo2026@gmail.com')
            )
          }
        >
          <Ionicons name="mail" size={18} color="#FFFFFF" />
          <Text style={styles.emailBtnText}>Email Support (zypergo2026@gmail.com)</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Ionicons name="log-out" size={18} color="#DC2626" />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 36 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  avatarWrap: { position: 'relative' },
  avatar: { width: 62, height: 62, borderRadius: 31 },
  avatarPlaceholder: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#006D77',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  camBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#006D77',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  name: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  meta: { fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 2 },
  roleBadge: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#006D77',
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: 'hidden',
  },
  cardCol: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 14, fontWeight: '900', color: '#0F172A', marginBottom: 10 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  infoLabel: { fontSize: 12.5, fontWeight: '700', color: '#64748B' },
  infoVal: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  prefRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  prefLabel: { fontSize: 13, fontWeight: '700', color: '#334155' },
  buzzerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 12,
    paddingVertical: 12,
  },
  buzzerBtnText: { color: '#EA580C', fontSize: 13, fontWeight: '900' },
  emailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#006D77',
    borderRadius: 12,
    paddingVertical: 12,
  },
  emailBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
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
});
