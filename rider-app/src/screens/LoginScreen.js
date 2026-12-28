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
} from 'react-native';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { Ionicons } from '@expo/vector-icons';
import api, { SERVER_ORIGIN } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function LoginScreen({ onSwitchToSignup }) {
  const { loginWithSession } = useAuth();
  const [loginMode, setLoginMode] = useState('captain'); // 'captain' | 'helper'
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

  const isHelperLogin = loginMode === 'helper';
  const isEmail = identifier.includes('@');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleSendOtp = async () => {
    const clean = identifier.trim();
    if (clean.length < 4) {
      setError('Please enter a valid mobile number or email');
      return;
    }
    setOtpLoading(true);
    setError('');
    setNotRegisteredError(false);
    setResendSuccess('');
    try {
      const payload = {
        role: 'Rider',
        loginMode,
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
        role: 'Rider',
        loginMode,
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
        role: 'Rider',
        loginMode,
        ...(isEmail ? { email: clean } : { phone: clean.replace(/\D/g, '').slice(-10) || clean }),
      };
      const res = await api.post('/auth/verify-otp', payload);
      if (res.data?.token && res.data?.data) {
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
        role: 'Rider',
        isSignup: false,
        loginMode,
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
        {/* Top Full-Bleed Logistics Hero */}
        <View style={styles.heroWrap}>
          <Image
            source={{ uri: `${SERVER_ORIGIN}/images/captain_login_hero.jpg` }}
            style={styles.heroImg}
            resizeMode="cover"
          />
          <View style={styles.heroLogoBadge}>
            <Image source={require('../../assets/splash-logo.png')} style={styles.heroLogo} resizeMode="contain" />
          </View>
        </View>

        {/* White Sheet Content */}
        <View style={styles.sheet}>
          {/* Captain Login / Helper Login Pill Toggle */}
          <View style={styles.modeToggleRow}>
            <TouchableOpacity
              style={styles.modeCol}
              onPress={() => {
                setLoginMode('captain');
                setStep('input');
                setError('');
              }}
            >
              <View style={[styles.modePill, !isHelperLogin && styles.modePillActive]}>
                <Ionicons name="bicycle" size={15} color={!isHelperLogin ? '#FFFFFF' : '#334155'} />
                <Text style={[styles.modeText, !isHelperLogin && styles.modeTextActive]}>Captain Login</Text>
              </View>
              {!isHelperLogin && <View style={styles.modeUnderline} />}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modeCol}
              onPress={() => {
                setLoginMode('helper');
                setStep('input');
                setError('');
              }}
            >
              <View style={[styles.modePill, isHelperLogin && styles.modePillActive]}>
                <Ionicons name="people" size={15} color={isHelperLogin ? '#FFFFFF' : '#334155'} />
                <Text style={[styles.modeText, isHelperLogin && styles.modeTextActive]}>Helper Login</Text>
              </View>
              {isHelperLogin && <View style={styles.modeUnderline} />}
            </TouchableOpacity>
          </View>

          {/* Title & Subtitle */}
          <View style={styles.titleBlock}>
            <Text style={styles.title}>
              {isHelperLogin ? 'Login into Helper' : 'Login into Captain'}
            </Text>
            <Text style={styles.subtitle}>
              Get your trips, pickups and deliveries on the go.
            </Text>
          </View>

          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
              {notRegisteredError && (
                <TouchableOpacity
                  style={styles.signUpNowBtn}
                  onPress={() => onSwitchToSignup(isHelperLogin ? 'Helper' : 'Captain')}
                >
                  <Text style={styles.signUpNowText}>Sign Up Now →</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {step === 'input' ? (
            <>
              <View style={styles.inputRow}>
                <Ionicons name="call-outline" size={17} color="#64748B" />
                <TextInput
                  style={styles.input}
                  placeholder="Enter mobile number or email"
                  placeholderTextColor="#94A3B8"
                  value={identifier}
                  onChangeText={setIdentifier}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              <TouchableOpacity
                style={[styles.orangeBtn, (otpLoading || googleLoading || identifier.trim().length < 4) && { opacity: 0.55 }]}
                onPress={handleSendOtp}
                disabled={otpLoading || googleLoading || identifier.trim().length < 4}
              >
                {otpLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <View style={styles.btnInner}>
                    <Text style={styles.orangeBtnText}>Send OTP</Text>
                    <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
                  </View>
                )}
              </TouchableOpacity>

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
                    <Text style={styles.googleBtnText}>Sign in with Google</Text>
                  </>
                )}
              </TouchableOpacity>

              {/* New to ZyperGo Fleet? Card */}
              <View style={styles.fleetCard}>
                <View style={styles.fleetRow}>
                  <View style={styles.fleetLeft}>
                    <View style={styles.fleetIconBox}>
                      <Ionicons name="person-add" size={18} color="#EA580C" />
                    </View>
                    <View style={styles.fleetSep} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fleetTitle}>New to ZyperGo Fleet?</Text>
                      <Text style={styles.fleetSub}>
                        {isHelperLogin ? 'Join as a Helper and start earning!' : 'Join as a Captain and start earning!'}
                      </Text>
                    </View>
                  </View>
                  <Image
                    source={{ uri: `${SERVER_ORIGIN}/images/captain_scooter_badge.jpg` }}
                    style={styles.scooterBadge}
                    resizeMode="contain"
                  />
                </View>

                <TouchableOpacity
                  style={styles.blueApplyBtn}
                  onPress={() => onSwitchToSignup(isHelperLogin ? 'Helper' : 'Captain')}
                >
                  <Text style={styles.blueApplyText}>
                    {isHelperLogin ? 'Register as New Helper' : 'Apply as New Captain'}
                  </Text>
                  <Ionicons name="arrow-forward" size={15} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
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

              <Text style={styles.otpLabel}>ENTER 4-DIGIT SMS / EMAIL OTP</Text>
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
                style={[styles.orangeBtn, (loading || otp.length !== 4) && { opacity: 0.55 }]}
                onPress={handleVerifyOtp}
                disabled={loading || otp.length !== 4}
              >
                {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.orangeBtnText}>Verify & Login</Text>}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { flexGrow: 1, backgroundColor: '#FFFFFF' },
  heroWrap: {
    width: '100%',
    height: 185,
    backgroundColor: '#062E70',
    position: 'relative',
  },
  heroImg: { width: '100%', height: '100%' },
  heroLogoBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  heroLogo: { width: 88, height: 26 },
  sheet: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
    padding: 18,
    paddingBottom: 28,
  },
  modeToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 99,
    padding: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    gap: 4,
  },
  modeCol: { flex: 1, alignItems: 'center' },
  modePill: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 99,
  },
  modePillActive: {
    backgroundColor: '#0052CC',
    elevation: 2,
  },
  modeText: { fontSize: 12, fontWeight: '800', color: '#334155' },
  modeTextActive: { color: '#FFFFFF' },
  modeUnderline: { width: 40, height: 3, backgroundColor: '#FF7A00', borderRadius: 99, marginTop: 4 },
  titleBlock: { alignItems: 'center', marginBottom: 14 },
  title: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 11.5, fontWeight: '600', color: '#64748B', marginTop: 3 },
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
  signUpNowBtn: { marginTop: 8, backgroundColor: '#FF6B00', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  signUpNowText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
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
  orangeBtn: {
    backgroundColor: '#FF6B00',
    borderRadius: 99,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  btnInner: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  orangeBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  dividerText: { marginHorizontal: 10, fontSize: 11, fontWeight: '600', color: '#64748B' },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 99,
    paddingVertical: 12,
    marginBottom: 16,
  },
  googleBtnText: { color: '#1E293B', fontSize: 12.5, fontWeight: '800' },
  fleetCard: {
    backgroundColor: '#FFF5EC',
    borderWidth: 1,
    borderColor: '#FFE2CC',
    borderRadius: 16,
    padding: 12,
  },
  fleetRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  fleetLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  fleetIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FFD8B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fleetSep: { width: 1, height: 34, backgroundColor: '#FFD8B8' },
  fleetTitle: { fontSize: 13, fontWeight: '900', fontStyle: 'italic', color: '#0F172A' },
  fleetSub: { fontSize: 10.5, fontWeight: '600', color: '#475569', marginTop: 2 },
  scooterBadge: { width: 52, height: 42, borderRadius: 8 },
  blueApplyBtn: {
    marginTop: 10,
    backgroundColor: '#0044AA',
    borderRadius: 99,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  blueApplyText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  otpInfo: { fontSize: 12, fontWeight: '700', color: '#334155' },
  otpTarget: { fontSize: 13, fontWeight: '900', color: '#0052CC', marginTop: 2 },
  successBox: { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', borderRadius: 10, padding: 8 },
  successText: { color: '#047857', fontSize: 11.5, fontWeight: '700', textAlign: 'center' },
  otpLabel: { fontSize: 10.5, fontWeight: '900', color: '#64748B', textAlign: 'center' },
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
