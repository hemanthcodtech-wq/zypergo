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
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import api, { getImageUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ProfileScreen() {
  const { user, updateUser, refreshProfile, logout } = useAuth();
  const riderUid = user?._id || user?.id;
  const isHelper = user?.riderDetails?.partnerMode === 'Helper';
  const [localAndHubOnly, setLocalAndHubOnly] = useState(Boolean(user?.riderDetails?.localAndHubOnly));
  const [onMyWayToHome, setOnMyWayToHome] = useState(Boolean(user?.riderDetails?.onMyWayToHome));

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
      await api.post('/riders/shift', { userId: riderUid, [key]: val });
      await updateUser({ riderDetails: { ...(user?.riderDetails || {}), [key]: val } });
    } catch {}
  };

  const photoSrc = getImageUrl(user?.photoUrl);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <TouchableOpacity onPress={handlePickPhoto} style={styles.avatarWrap}>
          {photoSrc ? (
            <Image source={{ uri: photoSrc }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarInitial}>{(user?.name || 'P').charAt(0).toUpperCase()}</Text>
            </View>
          )}
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{user?.name || 'Partner'}</Text>
          <Text style={styles.meta}>{user?.phone || ''}</Text>
          <Text style={styles.roleBadge}>
            {isHelper ? `Helper • ${user?.riderDetails?.helperWorkType || 'Load & Unload'}` : user?.riderDetails?.vehicleType || 'Captain'}
          </Text>
        </View>
      </View>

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
  avatarWrap: {},
  avatar: { width: 60, height: 60, borderRadius: 30 },
  avatarPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#006D77',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  name: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  meta: { fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 2 },
  roleBadge: { fontSize: 11, fontWeight: '800', color: '#006D77', marginTop: 4 },
  cardCol: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 14, fontWeight: '900', color: '#0F172A', marginBottom: 10 },
  prefRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  prefLabel: { fontSize: 13, fontWeight: '700', color: '#334155' },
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
