import React, { useState, useEffect } from 'react';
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
import api, { SERVER_ORIGIN } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function LoginScreen({ onSwitchToSignup }) {
  const { loginWithSession } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('input'); // 'input' | 'otp'
  const [otpLoading, setOtpLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resendSuccess, setResendSuccess] = useState('');
  const [error, setError] = useState('');
  const [notRegisteredError, setNotRegisteredError] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const isEmail = identifier.includes('@');

  const handleSendOtp = async () => {
    const clean = identifier.trim();
    if (clean.length < 5) {
      setError('Please enter a valid email or phone number');
      return;
    }
    setOtpLoading(true);
    setError('');
    setNotRegisteredError(false);
    setResendSuccess('');
    try {
      const payload = {
        role: 'Customer',
        ...(isEmail ? { email: clean } : { phone: clean.replace(/\D/g, '').slice(-10) || clean }),
      };
      await api.post('/auth/send-otp', payload);
      setOtp('');
      setCooldown(30);
      setStep('otp');
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Failed to send OTP');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resending || cooldown > 0) return;
    const clean = identifier.trim();
    setResending(true);
    setError('');
    setResendSuccess('');
    try {
      const payload = {
        role: 'Customer',
        ...(isEmail ? { email: clean } : { phone: clean.replace(/\D/g, '').slice(-10) || clean }),
      };
      await api.post('/auth/send-otp', payload);
      setOtp('');
      setCooldown(30);
      setResendSuccess('Fresh OTP sent to your registered phone/email!');
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Failed to resend OTP.');
    } finally {
      setResending(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length !== 4) {
      setError('Please enter the 4-digit OTP');
      return;
    }
    const clean = identifier.trim();
    setLoading(true);
    setError('');
    try {
      const payload = {
        otp,
        role: 'Customer',
        ...(isEmail ? { email: clean } : { phone: clean.replace(/\D/g, '').slice(-10) || clean }),
      };
      const res = await api.post('/auth/verify-otp', payload);
      if (res.data?.token && res.data?.data) {
        await loginWithSession(res.data.token, res.data.data);
      } else {
        setError(res.data?.error || 'Invalid OTP.');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setNotRegisteredError(false);
    setGoogleLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      try {
        await GoogleSignin.signOut();
      } catch {}
      const userInfo = await GoogleSignin.signIn();
      const idToken = userInfo?.data?.idToken || userInfo?.idToken;
      if (!idToken) {
        setError('Google Sign-In did not return a token.');
        setGoogleLoading(false);
        return;
      }
      const res = await api.post('/auth/google', {
        token: idToken,
        role: 'Customer',
        isSignup: false,
      });
      if (res.data?.token && res.data?.data) {
        await loginWithSession(res.data.token, res.data.data);
      } else {
        setError(res.data?.error || 'Google login failed.');
      }
    } catch (err) {
      if (err?.code !== statusCodes.SIGN_IN_CANCELLED) {
        const errorMsg = err.response?.data?.error || err?.message || 'Google login failed';
        setError(errorMsg);
        if (err.response?.data?.notRegistered) {
          setNotRegisteredError(true);
        }
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Top Brand + Role Badge */}
        <View style={styles.topHeader}>
          <Image source={require('../../assets/splash-logo.png')} style={styles.logo} resizeMode="contain" />
          <View style={styles.rolePill}>
            <View style={styles.roleDot} />
            <Text style={styles.rolePillText}>Customer Login</Text>
          </View>
        </View>

        {/* Title & Subtitle */}
        <Text style={styles.heroTitle}>
          Customer Login{' '}
          <Text style={{ color: '#006D77' }}>Sign In & Track Orders</Text>
        </Text>
        <Text style={styles.heroSub}>
          Book parcels, calculate delivery rates, and track orders live in real time.
        </Text>

        {/* 3 Badges + Fleet Illustration Side-by-Side (Exact Match to Original UI) */}
        <View style={styles.heroRow}>
          <View style={styles.badgesCol}>
            <View style={[styles.badgeBox, { backgroundColor: '#F0FDFA', borderColor: '#CCFBF1' }]}>
              <Ionicons name="shield-checkmark" size={15} color="#006D77" />
              <Text style={styles.badgeTitle}>Secure</Text>
              <Text style={styles.badgeSub}>100% Insured & Safe</Text>
            </View>
            <View style={[styles.badgeBox, { backgroundColor: '#FFF7ED', borderColor: '#FFEDD5' }]}>
              <Ionicons name="flash" size={15} color="#FF6B00" />
              <Text style={styles.badgeTitle}>Express</Text>
              <Text style={styles.badgeSub}>Instant Door Pickup</Text>
            </View>
            <View style={[styles.badgeBox, { backgroundColor: '#ECFDF5', borderColor: '#D1FAE5' }]}>
              <Ionicons name="star" size={15} color="#059669" />
              <Text style={styles.badgeTitle}>Reliable</Text>
              <Text style={styles.badgeSub}>Live GPS Tracking</Text>
            </View>
          </View>

          <View style={styles.fleetBox}>
            <Image
              source={{ uri: `${SERVER_ORIGIN}/images/fleet_hero.jpg` }}
              style={styles.fleetImg}
              resizeMode="contain"
            />
          </View>
        </View>

        {/* Main Auth Card */}
        <View style={styles.card}>
          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
              {notRegisteredError && (
                <TouchableOpacity style={styles.signUpNowBtn} onPress={onSwitchToSignup}>
                  <Text style={styles.signUpNowText}>Sign Up Now →</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {step === 'input' ? (
            <>
              <Text style={styles.label}>Mobile Number or Email</Text>
              <View style={styles.inputRow}>
                <Ionicons name="call-outline" size={17} color="#94A3B8" />
                <TextInput
                  style={styles.input}
                  placeholder="Enter email or phone number"
                  placeholderTextColor="#94A3B8"
                  value={identifier}
                  onChangeText={setIdentifier}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              <TouchableOpacity
                style={[styles.primaryBtn, (otpLoading || googleLoading || identifier.trim().length < 4) && { opacity: 0.55 }]}
                onPress={handleSendOtp}
                disabled={otpLoading || googleLoading || identifier.trim().length < 4}
              >
                {otpLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <View style={styles.btnInner}>
                    <Text style={styles.primaryBtnText}>SEND OTP</Text>
                    <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                  </View>
                )}
              </TouchableOpacity>

              {/* Divider */}
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or continue with</Text>
                <View style={styles.dividerLine} />
              </View>

              <TouchableOpacity
                style={styles.googleBtn}
                onPress={handleGoogleLogin}
                disabled={googleLoading || otpLoading}
              >
                {googleLoading ? (
                  <ActivityIndicator color="#0F172A" />
                ) : (
                  <>
                    <Ionicons name="logo-google" size={17} color="#0F172A" />
                    <Text style={styles.googleBtnText}>Continue with Google</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.signupRow} onPress={onSwitchToSignup}>
                <Text style={styles.signupPrompt}>New to ZyperGo? </Text>
                <Text style={styles.signupLink}>New Customer Sign Up</Text>
              </TouchableOpacity>
            </>
          ) : (
            <View style={{ gap: 12 }}>
              <View style={{ alignItems: 'center' }}>
                <Text style={styles.otpInfo}>Enter OTP sent to</Text>
                <Text style={styles.otpTarget}>{identifier}</Text>
              </View>

              {!!resendSuccess && (
                <View style={styles.successBox}>
                  <Text style={styles.successText}>{resendSuccess}</Text>
                </View>
              )}

              <Text style={[styles.label, { textAlign: 'center', marginBottom: 0 }]}>
                Enter 4-Digit SMS / Email OTP
              </Text>
              <TextInput
                style={styles.otpInput}
                placeholder="••••"
                placeholderTextColor="#94A3B8"
                value={otp}
                onChangeText={(t) => setOtp(t.replace(/\D/g, '').slice(0, 4))}
                keyboardType="number-pad"
                maxLength={4}
              />

              <View style={styles.otpActions}>
                <TouchableOpacity
                  onPress={() => {
                    setStep('input');
                    setError('');
                    setResendSuccess('');
                  }}
                >
                  <Text style={styles.changeDetails}>← Change details</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleResendOtp}
                  disabled={resending || cooldown > 0}
                  style={[styles.resendBtn, (resending || cooldown > 0) && { opacity: 0.55 }]}
                >
                  <Text style={styles.resendText}>
                    {resending ? 'Sending...' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.primaryBtn, (loading || otp.length !== 4) && { opacity: 0.55 }]}
                onPress={handleVerifyOtp}
                disabled={loading || otp.length !== 4}
              >
                {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>VERIFY & LOGIN</Text>}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scroll: { flexGrow: 1, padding: 16, paddingTop: 22, paddingBottom: 32 },
  topHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  logo: { width: 112, height: 36 },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  roleDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#006D77' },
  rolePillText: { fontSize: 11, fontWeight: '800', color: '#006D77' },
  heroTitle: { fontSize: 20, fontWeight: '900', color: '#0F172A', lineHeight: 26 },
  heroSub: { fontSize: 11.5, fontWeight: '600', color: '#64748B', marginTop: 4, marginBottom: 12 },
  heroRow: { flexDirection: 'row', gap: 10, marginBottom: 14, alignItems: 'stretch' },
  badgesCol: { width: '43%', gap: 7 },
  badgeBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 7,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  badgeTitle: { fontSize: 10.5, fontWeight: '900', color: '#1E293B', marginTop: 2 },
  badgeSub: { fontSize: 8.5, fontWeight: '600', color: '#64748B', marginTop: 1 },
  fleetBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  fleetImg: { width: '100%', height: 170 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
    alignItems: 'center',
  },
  errorText: { color: '#DC2626', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  signUpNowBtn: {
    marginTop: 8,
    backgroundColor: '#FF6B00',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  signUpNowText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  label: { fontSize: 11, fontWeight: '900', color: '#475569', textTransform: 'uppercase', marginBottom: 6 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 14,
  },
  input: { flex: 1, fontSize: 13, fontWeight: '700', color: '#0F172A', paddingVertical: 10 },
  primaryBtn: {
    backgroundColor: '#006D77',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnInner: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  dividerText: { marginHorizontal: 10, fontSize: 11, fontWeight: '600', color: '#94A3B8' },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 12,
  },
  googleBtnText: { color: '#1E293B', fontSize: 12.5, fontWeight: '800' },
  signupRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 16 },
  signupPrompt: { fontSize: 12.5, color: '#64748B', fontWeight: '600' },
  signupLink: { fontSize: 12.5, color: '#006D77', fontWeight: '900' },
  otpInfo: { fontSize: 12, fontWeight: '700', color: '#334155' },
  otpTarget: { fontSize: 13, fontWeight: '900', color: '#006D77', marginTop: 2 },
  successBox: { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', borderRadius: 10, padding: 8 },
  successText: { color: '#047857', fontSize: 11.5, fontWeight: '700', textAlign: 'center' },
  otpInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingVertical: 12,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 10,
    color: '#0F172A',
  },
  otpActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  changeDetails: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  resendBtn: { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  resendText: { fontSize: 11.5, fontWeight: '800', color: '#B45309' },
});
