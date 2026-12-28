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
  Linking,
  Alert,
} from 'react-native';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import api, { SERVER_ORIGIN } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function LoginScreen({ onSwitchToSignup }) {
  const { loginWithSession } = useAuth();
  const [phone, setPhone] = useState('');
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

  const cleanPhone = phone.replace(/\D/g, '').slice(-10);

  const handleSendOtp = async () => {
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit mobile number');
      return;
    }
    setOtpLoading(true);
    setError('');
    setNotRegisteredError(false);
    setResendSuccess('');
    try {
      await api.post('/auth/send-otp', { role: 'Customer', phone: cleanPhone });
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
    setResending(true);
    setError('');
    setResendSuccess('');
    try {
      await api.post('/auth/send-otp', { role: 'Customer', phone: cleanPhone });
      setOtp('');
      setCooldown(30);
      setResendSuccess('Fresh OTP sent to your mobile number!');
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
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/verify-otp', { otp, role: 'Customer', phone: cleanPhone });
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
      const res = await api.post('/auth/google', { token: idToken, role: 'Customer', isSignup: false });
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

  const openHelp = () => {
    Linking.openURL('mailto:zypergo2026@gmail.com?subject=ZyperGo%20Customer%20Help').catch(() =>
      Alert.alert('Help & Support', 'Email us at zypergo2026@gmail.com')
    );
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Top Brand + Help & Support */}
        <View style={styles.topHeader}>
          <View>
            <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" fadeDuration={0} />
            <Text style={styles.tagline}>— Moving Beyond Boundaries —</Text>
          </View>
          <TouchableOpacity style={styles.helpBtn} onPress={openHelp}>
            <Ionicons name="headset-outline" size={15} color="#0047BA" />
            <Text style={styles.helpText}>Help & Support</Text>
          </TouchableOpacity>
        </View>

        {/* Hero Section: Deliver Anything, Anywhere + Delivery Partner Image */}
        <View style={styles.heroWrap}>
          <View style={styles.heroLeft}>
            <Text style={styles.heroTitle}>Deliver{'\n'}Anything,{'\n'}Anywhere.</Text>
            <View style={styles.heroUnderline} />
            <Text style={styles.heroSub}>
              Book pickups, send parcels and track deliveries with ease.
            </Text>
          </View>
          <Image
            source={require('../../assets/customer_login_hero.jpg')}
            style={styles.heroImg}
            resizeMode="cover"
            fadeDuration={0}
          />
        </View>

        {/* 4 Feature Pills Strip */}
        <View style={styles.featureStrip}>
          <View style={styles.featureItem}>
            <MaterialCommunityIcons name="truck-fast-outline" size={20} color="#0052CC" />
            <Text style={styles.featureLabel}>Parcel{'\n'}Delivery</Text>
          </View>
          <View style={styles.featureDivider} />
          <View style={styles.featureItem}>
            <Ionicons name="cube-outline" size={20} color="#EA580C" />
            <Text style={styles.featureLabel}>Intercity{'\n'}Shipping</Text>
          </View>
          <View style={styles.featureDivider} />
          <View style={styles.featureItem}>
            <MaterialCommunityIcons name="warehouse" size={20} color="#0052CC" />
            <Text style={styles.featureLabel}>Hub &{'\n'}Warehousing</Text>
          </View>
          <View style={styles.featureDivider} />
          <View style={styles.featureItem}>
            <Ionicons name="location-outline" size={20} color="#EA580C" />
            <Text style={styles.featureLabel}>Real-time{'\n'}Tracking</Text>
          </View>
        </View>

        {/* Login Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Login to Your Account</Text>
          <Text style={styles.cardSub}>Enter your mobile number to get started.</Text>

          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
              {notRegisteredError && (
                <TouchableOpacity style={styles.signUpNowBtn} onPress={onSwitchToSignup}>
                  <Text style={styles.signUpNowText}>Create New Account →</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {step === 'input' ? (
            <>
              <View style={styles.phoneRow}>
                <View style={styles.countryBox}>
                  <Text style={styles.flag}>🇮🇳</Text>
                  <Text style={styles.code}>+91</Text>
                  <Ionicons name="chevron-down" size={13} color="#64748B" />
                </View>
                <View style={styles.phoneInputWrap}>
                  <Ionicons name="call-outline" size={16} color="#64748B" />
                  <TextInput
                    style={styles.phoneInput}
                    placeholder="Enter 10-digit mobile number"
                    placeholderTextColor="#94A3B8"
                    value={phone}
                    onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
                    keyboardType="number-pad"
                    maxLength={10}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.primaryBtn, (otpLoading || googleLoading || cleanPhone.length !== 10) && { opacity: 0.65 }]}
                onPress={handleSendOtp}
                disabled={otpLoading || googleLoading || cleanPhone.length !== 10}
              >
                {otpLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <View style={styles.btnInner}>
                    <Text style={styles.primaryBtnText}>Continue with Mobile Number</Text>
                    <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                  </View>
                )}
              </TouchableOpacity>

              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>OR</Text>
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
                    <Ionicons name="logo-google" size={17} color="#EA4335" />
                    <Text style={styles.googleBtnText}>Continue with Google</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.newAccBox} onPress={onSwitchToSignup}>
                <Ionicons name="person-add-outline" size={20} color="#EA580C" />
                <View>
                  <Text style={styles.newAccPrompt}>New to ZyperGo?</Text>
                  <Text style={styles.newAccLink}>Create New Account →</Text>
                </View>
              </TouchableOpacity>
            </>
          ) : (
            <View style={{ gap: 12 }}>
              <Text style={styles.otpInfo}>Enter 4-digit OTP sent to +91 {cleanPhone}</Text>

              {!!resendSuccess && (
                <View style={styles.successBox}>
                  <Text style={styles.successText}>{resendSuccess}</Text>
                </View>
              )}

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
                <TouchableOpacity onPress={() => { setStep('input'); setError(''); setResendSuccess(''); }}>
                  <Text style={styles.changeDetails}>← Change Number</Text>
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
                style={[styles.primaryBtn, (loading || otp.length !== 4) && { opacity: 0.65 }]}
                onPress={handleVerifyOtp}
                disabled={loading || otp.length !== 4}
              >
                {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Verify & Login</Text>}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Bottom Terms & Privacy */}
        <View style={styles.footerRow}>
          <View style={styles.footerItem}>
            <Ionicons name="shield-checkmark-outline" size={14} color="#64748B" />
            <Text style={styles.footerText}>Terms & Conditions</Text>
          </View>
          <Text style={styles.footerSep}>|</Text>
          <View style={styles.footerItem}>
            <Ionicons name="lock-closed-outline" size={14} color="#64748B" />
            <Text style={styles.footerText}>Privacy Policy</Text>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Skyline & Curved Wave Accent (Always visible at bottom without scrolling) */}
      <View style={styles.bottomWaveWrap} pointerEvents="none">
        <Image
          source={require('../../assets/customer_footer_skyline.jpg')}
          style={styles.skylineImg}
          resizeMode="cover"
          fadeDuration={0}
        />
        <View style={styles.waveOrange} />
        <View style={styles.waveBlue} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7FB' },
  scroll: { flexGrow: 1, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 8 },
  topHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 6 },
  logo: { width: 155, height: 46 },
  tagline: { fontSize: 10, fontWeight: '600', color: '#64748B', marginTop: 1, marginLeft: 4 },
  helpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 99,
    marginTop: 4,
  },
  helpText: { fontSize: 11.5, fontWeight: '800', color: '#0F172A' },
  heroWrap: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 6 },
  heroLeft: { flex: 1.05, paddingRight: 4 },
  heroTitle: { fontSize: 21, fontWeight: '900', color: '#0B2447', lineHeight: 25 },
  heroUnderline: { width: 76, height: 3, backgroundColor: '#FF7A00', borderRadius: 99, marginVertical: 5 },
  heroSub: { fontSize: 10.5, fontWeight: '600', color: '#334155', lineHeight: 15 },
  heroImg: { width: 155, height: 132, borderRadius: 16 },
  featureStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 6,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  featureItem: { flex: 1, alignItems: 'center', gap: 3 },
  featureLabel: { fontSize: 9.5, fontWeight: '700', color: '#1E293B', textAlign: 'center', lineHeight: 12 },
  featureDivider: { width: 1, height: 26, backgroundColor: '#E2E8F0' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  cardTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  cardSub: { fontSize: 11, fontWeight: '600', color: '#64748B', marginTop: 2, marginBottom: 10 },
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
  signUpNowBtn: { marginTop: 8, backgroundColor: '#EA580C', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  signUpNowText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  phoneRow: { flexDirection: 'row', gap: 7, marginBottom: 12 },
  countryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 11,
  },
  flag: { fontSize: 15 },
  code: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  phoneInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  phoneInput: { flex: 1, fontSize: 12, fontWeight: '700', color: '#0F172A', paddingVertical: 10 },
  primaryBtn: {
    backgroundColor: '#0047BA',
    borderRadius: 12,
    paddingVertical: 13.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 12 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  dividerText: { marginHorizontal: 10, fontSize: 11, fontWeight: '700', color: '#64748B' },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingVertical: 11.5,
    marginBottom: 12,
  },
  googleBtnText: { color: '#0F172A', fontSize: 13, fontWeight: '800' },
  newAccBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: '#FFF5EC',
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#FFE4CC',
  },
  newAccPrompt: { fontSize: 11, fontWeight: '600', color: '#475569' },
  newAccLink: { fontSize: 13.5, fontWeight: '900', color: '#C2410C', marginTop: 1 },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 10, marginBottom: 2 },
  footerItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footerText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  footerSep: { color: '#CBD5E1' },
  bottomWaveWrap: {
    width: '100%',
    height: 44,
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: '#F4F7FB',
  },
  skylineImg: {
    width: '100%',
    height: 46,
    opacity: 0.35,
  },
  waveOrange: {
    position: 'absolute',
    left: -20,
    bottom: -14,
    width: '65%',
    height: 26,
    backgroundColor: '#FF6B00',
    borderTopRightRadius: 40,
  },
  waveBlue: {
    position: 'absolute',
    right: -20,
    bottom: -14,
    width: '55%',
    height: 26,
    backgroundColor: '#0047BA',
    borderTopLeftRadius: 40,
  },
  otpInfo: { fontSize: 12.5, fontWeight: '700', color: '#334155', textAlign: 'center' },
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
  otpActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 },
  changeDetails: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  resendBtn: { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  resendText: { fontSize: 11.5, fontWeight: '800', color: '#B45309' },
});
