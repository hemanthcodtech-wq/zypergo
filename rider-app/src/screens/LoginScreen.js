import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function LoginScreen({ onSwitchToSignup }) {
  const { loginWithSession } = useAuth();
  const [loginMethod, setLoginMethod] = useState('otp');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSendOtp = async () => {
    const clean = identifier.trim();
    if (!clean) {
      setError('Enter your registered mobile number or email.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const payload = clean.includes('@')
        ? { email: clean, role: 'Rider' }
        : { phone: clean.replace(/\D/g, '').slice(-10), role: 'Rider' };
      const res = await api.post('/auth/send-otp', payload);
      if (res.data?.success) {
        setOtpSent(true);
      } else {
        setError(res.data?.error || 'Failed to send OTP.');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const clean = identifier.trim();
    if (!otp.trim() || otp.trim().length < 4) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const payload = clean.includes('@')
        ? { email: clean, otp: otp.trim(), role: 'Rider' }
        : { phone: clean.replace(/\D/g, '').slice(-10), otp: otp.trim(), role: 'Rider' };
      const res = await api.post('/auth/verify-otp', payload);
      if (res.data?.success && res.data?.token && res.data?.data) {
        await loginWithSession(res.data.token, res.data.data);
      } else {
        setError(res.data?.error || 'Invalid OTP or pending approval.');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async () => {
    const clean = identifier.trim();
    if (!clean || !password) {
      setError('Enter mobile/email and password.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login-password', {
        identifier: clean,
        password,
        role: 'Rider',
      });
      if (res.data?.success && res.data?.token && res.data?.data) {
        await loginWithSession(res.data.token, res.data.data);
      } else {
        setError(res.data?.error || 'Invalid credentials.');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      try {
        await GoogleSignin.signOut();
      } catch {}
      const userInfo = await GoogleSignin.signIn();
      const idToken = userInfo?.data?.idToken || userInfo?.idToken;
      if (!idToken) {
        setError('Google Sign-In did not return a token.');
        setLoading(false);
        return;
      }
      const res = await api.post('/auth/google', { token: idToken, role: 'Rider', isSignup: false });
      if (res.data?.success && res.data?.token && res.data?.data) {
        await loginWithSession(res.data.token, res.data.data);
      } else {
        setError(res.data?.error || 'Google Sign-In failed.');
      }
    } catch (err) {
      if (err?.code !== statusCodes.SIGN_IN_CANCELLED) {
        Alert.alert('Google Sign-In', err?.message || 'Unable to sign in with Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.logoWrap}>
          <Image source={require('../../assets/splash-logo.png')} style={styles.logo} resizeMode="contain" />
          <Text style={styles.title}>ZyperGo Partner</Text>
          <Text style={styles.subtitle}>Captain & Loader / Unloader Portal</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabBtn, loginMethod === 'otp' && styles.tabBtnActive]}
              onPress={() => { setLoginMethod('otp'); setError(''); }}
            >
              <Text style={[styles.tabText, loginMethod === 'otp' && styles.tabTextActive]}>OTP Login</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabBtn, loginMethod === 'password' && styles.tabBtnActive]}
              onPress={() => { setLoginMethod('password'); setError(''); }}
            >
              <Text style={[styles.tabText, loginMethod === 'password' && styles.tabTextActive]}>Password</Text>
            </TouchableOpacity>
          </View>

          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Text style={styles.label}>Mobile Number or Email</Text>
          <TextInput
            style={styles.input}
            placeholder="10-digit mobile or email"
            placeholderTextColor="#94A3B8"
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!otpSent || loginMethod === 'password'}
          />

          {loginMethod === 'otp' ? (
            <>
              {otpSent && (
                <>
                  <Text style={styles.label}>Enter OTP</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="6-digit OTP"
                    placeholderTextColor="#94A3B8"
                    value={otp}
                    onChangeText={(t) => setOtp(t.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="number-pad"
                    maxLength={6}
                  />
                </>
              )}

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={otpSent ? handleVerifyOtp : handleSendOtp}
                disabled={loading}
              >
                {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>{otpSent ? 'Verify & Login' : 'Send OTP'}</Text>}
              </TouchableOpacity>

              {otpSent && (
                <TouchableOpacity onPress={() => { setOtpSent(false); setOtp(''); }} style={styles.linkBtn}>
                  <Text style={styles.linkText}>Change Mobile / Email</Text>
                </TouchableOpacity>
              )}
            </>
          ) : (
            <>
              <Text style={styles.label}>Password</Text>
              <View style={styles.passwordRow}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0, borderWidth: 0 }]}
                  placeholder="Enter password"
                  placeholderTextColor="#94A3B8"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                />
                <TouchableOpacity onPress={() => setShowPassword((s) => !s)} style={styles.eyeBtn}>
                  <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={18} color="#64748B" />
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.primaryBtn} onPress={handlePasswordLogin} disabled={loading}>
                {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Sign In</Text>}
              </TouchableOpacity>
            </>
          )}

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity style={styles.googleBtn} onPress={handleGoogleLogin} disabled={loading}>
            <Ionicons name="logo-google" size={18} color="#0F172A" />
            <Text style={styles.googleBtnText}>Continue with Google</Text>
          </TouchableOpacity>

          <View style={styles.signupRow}>
            <TouchableOpacity style={styles.signupBtn} onPress={() => onSwitchToSignup('Captain')}>
              <Text style={styles.signupBtnText}>Register as Captain</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.signupBtn, { backgroundColor: '#F0FDFA', borderColor: '#99F6E4' }]} onPress={() => onSwitchToSignup('Helper')}>
              <Text style={[styles.signupBtnText, { color: '#006D77' }]}>Register as Loader/Unloader</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  logoWrap: { alignItems: 'center', marginBottom: 20 },
  logo: { width: 140, height: 50, marginBottom: 8 },
  title: { fontSize: 22, fontWeight: '900', color: '#0F172A' },
  subtitle: { fontSize: 12, fontWeight: '700', color: '#64748B', marginTop: 2 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 3,
  },
  tabRow: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 14, padding: 4, marginBottom: 16 },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center' },
  tabBtnActive: { backgroundColor: '#FFFFFF', elevation: 1 },
  tabText: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  tabTextActive: { color: '#006D77', fontWeight: '900' },
  errorBox: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 12, padding: 10, marginBottom: 12 },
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
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    marginBottom: 16,
  },
  eyeBtn: { paddingHorizontal: 12 },
  primaryBtn: { backgroundColor: '#006D77', borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  linkBtn: { marginTop: 12, alignItems: 'center' },
  linkText: { color: '#006D77', fontSize: 12, fontWeight: '800' },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  dividerText: { marginHorizontal: 10, fontSize: 11, fontWeight: '800', color: '#94A3B8' },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingVertical: 12,
  },
  googleBtnText: { color: '#0F172A', fontSize: 13, fontWeight: '800' },
  signupRow: { marginTop: 16, gap: 8 },
  signupBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  signupBtnText: { fontSize: 12, fontWeight: '900', color: '#0052CC' },
});
