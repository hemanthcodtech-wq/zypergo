import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
  Linking,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api, { SERVER_ORIGIN } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function SignupScreen({ initialReferralCode = '', onSwitchToLogin }) {
  const { loginWithSession } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [referralCode, setReferralCode] = useState(initialReferralCode || '');

  React.useEffect(() => {
    if (initialReferralCode) {
      setReferralCode(initialReferralCode);
    }
  }, [initialReferralCode]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSignup = async () => {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (cleanPhone.length !== 10 && !email.trim()) {
      setError('Enter a valid 10-digit mobile number or email.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/register', {
        name: name.trim(),
        phone: cleanPhone || undefined,
        email: email.trim() || undefined,
        referralCode: referralCode.trim() || undefined,
        role: 'Customer',
      });
      if (res.data?.success && res.data?.token && res.data?.data) {
        await loginWithSession(res.data.token, res.data.data);
      } else {
        setError(res.data?.error || 'Could not create account.');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Signup failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Top Brand Header */}
        <View style={styles.topHeader}>
          <TouchableOpacity onPress={onSwitchToLogin} style={styles.backIconBtn}>
            <Ionicons name="arrow-back" size={20} color="#0F172A" />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" fadeDuration={0} />
            <Text style={styles.tagline}>— Moving Beyond Boundaries —</Text>
          </View>
          <TouchableOpacity
            style={styles.helpBtn}
            onPress={() =>
              Linking.openURL('mailto:zypergo2026@gmail.com?subject=ZyperGo%20Signup%20Help').catch(() =>
                Alert.alert('Help & Support', 'Email us at zypergo2026@gmail.com')
              )
            }
          >
            <Ionicons name="headset-outline" size={16} color="#0047BA" />
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Create Customer Account</Text>
          <Text style={styles.subtitle}>Send parcels across city & intercity</Text>

          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Text style={styles.label}>Full Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your name"
            placeholderTextColor="#94A3B8"
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.label}>Mobile Number *</Text>
          <TextInput
            style={styles.input}
            placeholder="10-digit mobile number"
            placeholderTextColor="#94A3B8"
            value={phone}
            onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
            keyboardType="number-pad"
            maxLength={10}
          />

          <Text style={styles.label}>Email (Optional)</Text>
          <TextInput
            style={styles.input}
            placeholder="email@example.com"
            placeholderTextColor="#94A3B8"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <Text style={styles.label}>Referral Code (Optional)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. ZYP1234"
            placeholderTextColor="#94A3B8"
            value={referralCode}
            onChangeText={setReferralCode}
            autoCapitalize="characters"
          />

          <TouchableOpacity style={styles.primaryBtn} onPress={handleSignup} disabled={loading}>
            {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Create Account</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.loginRow} onPress={onSwitchToLogin}>
            <Text style={styles.loginPrompt}>Already have an account? </Text>
            <Text style={styles.loginLink}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scroll: { flexGrow: 1, padding: 16, paddingTop: 18, paddingBottom: 32 },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  backIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { width: 148, height: 46 },
  tagline: { fontSize: 9.5, fontWeight: '600', color: '#64748B' },
  helpBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 3,
  },
  title: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
  subtitle: { fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 4, marginBottom: 16 },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { color: '#B91C1C', fontSize: 12, fontWeight: '700' },
  label: { fontSize: 11, fontWeight: '800', color: '#475569', textTransform: 'uppercase', marginBottom: 6 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 14,
  },
  primaryBtn: {
    backgroundColor: '#0052CC',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  loginRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 18 },
  loginPrompt: { fontSize: 13, color: '#64748B', fontWeight: '600' },
  loginLink: { fontSize: 13, color: '#0052CC', fontWeight: '900' },
});
