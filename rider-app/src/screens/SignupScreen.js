import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import api, { SERVER_ORIGIN } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function SignupScreen({ initialMode = 'Captain', onSwitchToLogin }) {
  const { loginWithSession } = useAuth();
  const [partnerMode, setPartnerMode] = useState(initialMode); // 'Captain' | 'Helper'
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [vehicleType, setVehicleType] = useState('Scooter');
  const [vehicleReg, setVehicleReg] = useState('');
  const [helperWorkType, setHelperWorkType] = useState('Load & Unload');
  const [aadhaarUrl, setAadhaarUrl] = useState('');
  const [panUrl, setPanUrl] = useState('');
  const [dlUrl, setDlUrl] = useState('');
  const [rcUrl, setRcUrl] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [loading, setLoading] = useState(false);

  const pickDoc = async (setter) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') {
      Alert.alert('Permission Required', 'Allow photo access to upload KYC documents.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.5,
      base64: true,
    });
    if (!res.canceled && res.assets?.[0]) {
      const a = res.assets[0];
      setter(a.base64 ? `data:image/jpeg;base64,${a.base64}` : a.uri);
    }
  };

  const handleSubmit = async () => {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (!name.trim() || cleanPhone.length !== 10) {
      Alert.alert('Required', 'Full Name and 10-digit Mobile Number are required.');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        name: name.trim(),
        phone: cleanPhone,
        email: email.trim() || undefined,
        partnerMode,
        ...(partnerMode === 'Helper'
          ? { helperWorkType }
          : {
              vehicleType,
              vehicleRegistration: vehicleReg.trim(),
              drivingLicenseUrl: dlUrl,
              rcUrl,
            }),
        aadhaarCardUrl: aadhaarUrl,
        panCardUrl: panUrl,
        bankDetails: {
          accountHolderName: accountHolder.trim(),
          accountNumber: accountNumber.trim(),
          ifscCode: ifsc.trim().toUpperCase(),
        },
      };

      const res = await api.post('/auth/rider-apply', payload);
      if (res.data?.success) {
        if (res.data.token && res.data.data && partnerMode === 'Helper') {
          await loginWithSession(res.data.token, res.data.data);
        } else {
          Alert.alert(
            'Application Submitted',
            'Your Captain application is pending Admin approval. You will be notified once approved.',
            [{ text: 'OK', onPress: onSwitchToLogin }]
          );
        }
      } else {
        Alert.alert('Error', res.data?.error || 'Registration failed.');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Could not submit registration.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={onSwitchToLogin} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Image source={require('../../assets/logo.png')} style={{ width: 110, height: 34 }} resizeMode="contain" fadeDuration={0} />
        <Text style={styles.title}>
          {partnerMode === 'Helper' ? 'Helper Signup' : 'Captain Signup'}
        </Text>
      </View>

      <View style={styles.segRow}>
        {['Captain', 'Helper'].map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.segBtn, partnerMode === m && styles.segBtnActive]}
            onPress={() => setPartnerMode(m)}
          >
            <Text style={[styles.segText, partnerMode === m && styles.segTextActive]}>
              {m === 'Helper' ? 'Loader / Unloader' : 'Captain (Rider)'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Full Name *</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Full Name" placeholderTextColor="#94A3B8" />

      <Text style={styles.label}>Mobile Number *</Text>
      <TextInput
        style={styles.input}
        value={phone}
        onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
        placeholder="10-digit mobile"
        placeholderTextColor="#94A3B8"
        keyboardType="number-pad"
        maxLength={10}
      />

      <Text style={styles.label}>Email Address</Text>
      <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="email@example.com" placeholderTextColor="#94A3B8" autoCapitalize="none" />

      {partnerMode === 'Captain' ? (
        <>
          <Text style={styles.label}>Vehicle Type</Text>
          <View style={styles.chipRow}>
            {['Scooter', 'Mini 3W', '3 Wheeler', 'Tata Ace', 'Pickup 8ft'].map((vt) => (
              <TouchableOpacity
                key={vt}
                style={[styles.chip, vehicleType === vt && styles.chipActive]}
                onPress={() => setVehicleType(vt)}
              >
                <Text style={[styles.chipText, vehicleType === vt && styles.chipTextActive]}>{vt}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Vehicle Registration Number</Text>
          <TextInput style={styles.input} value={vehicleReg} onChangeText={setVehicleReg} placeholder="TS09AB1234" placeholderTextColor="#94A3B8" autoCapitalize="characters" />
        </>
      ) : (
        <>
          <Text style={styles.label}>Work Scope</Text>
          <View style={styles.chipRow}>
            {['Load Only', 'Unload Only', 'Load & Unload'].map((w) => (
              <TouchableOpacity
                key={w}
                style={[styles.chip, helperWorkType === w && styles.chipActive]}
                onPress={() => setHelperWorkType(w)}
              >
                <Text style={[styles.chipText, helperWorkType === w && styles.chipTextActive]}>{w}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      <Text style={styles.label}>KYC Documents</Text>
      <View style={styles.docGrid}>
        <TouchableOpacity style={styles.docBtn} onPress={() => pickDoc(setAadhaarUrl)}>
          <Text style={styles.docBtnText}>{aadhaarUrl ? '✓ Aadhaar Selected' : '+ Aadhaar Card'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.docBtn} onPress={() => pickDoc(setPanUrl)}>
          <Text style={styles.docBtnText}>{panUrl ? '✓ PAN Selected' : '+ PAN Card'}</Text>
        </TouchableOpacity>
        {partnerMode === 'Captain' && (
          <>
            <TouchableOpacity style={styles.docBtn} onPress={() => pickDoc(setDlUrl)}>
              <Text style={styles.docBtnText}>{dlUrl ? '✓ DL Selected' : '+ Driving License'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.docBtn} onPress={() => pickDoc(setRcUrl)}>
              <Text style={styles.docBtnText}>{rcUrl ? '✓ RC Selected' : '+ RC Book'}</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      <Text style={styles.label}>Bank Account Details (For Payouts)</Text>
      <TextInput style={styles.input} value={accountHolder} onChangeText={setAccountHolder} placeholder="Account Holder Name" placeholderTextColor="#94A3B8" />
      <TextInput style={styles.input} value={accountNumber} onChangeText={setAccountNumber} placeholder="Account Number" placeholderTextColor="#94A3B8" keyboardType="number-pad" />
      <TextInput style={styles.input} value={ifsc} onChangeText={setIfsc} placeholder="IFSC Code" placeholderTextColor="#94A3B8" autoCapitalize="characters" />

      <TouchableOpacity style={styles.primaryBtn} onPress={handleSubmit} disabled={loading}>
        {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Submit Registration</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scroll: { padding: 18, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  segRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  segBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, backgroundColor: '#E2E8F0', alignItems: 'center' },
  segBtnActive: { backgroundColor: '#006D77' },
  segText: { fontSize: 12, fontWeight: '800', color: '#475569' },
  segTextActive: { color: '#FFFFFF' },
  label: { fontSize: 11, fontWeight: '800', color: '#475569', textTransform: 'uppercase', marginBottom: 6 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' },
  chipActive: { backgroundColor: '#006D77', borderColor: '#006D77' },
  chipText: { fontSize: 12, fontWeight: '800', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },
  docGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  docBtn: { width: '48%', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#94A3B8', borderStyle: 'dashed', borderRadius: 12, padding: 12, alignItems: 'center' },
  docBtnText: { fontSize: 12, fontWeight: '800', color: '#006D77' },
  primaryBtn: { backgroundColor: '#006D77', borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
});
