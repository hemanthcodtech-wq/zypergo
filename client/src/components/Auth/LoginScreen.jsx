import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ShieldCheck, Phone, KeyRound, ArrowRight, Eye, EyeOff,
  CheckCircle2, RefreshCw, Loader2, User, UserPlus, Mail, Headphones, Shield,
  Zap, Star, Lock, Award, Compass, Truck, Package, Handshake,
  Bike, Users, Calendar, IndianRupee, Building2, MapPin, ChevronDown
} from 'lucide-react';
import { useGoogleLogin } from '@react-oauth/google';
import api from '../../api';
import { ZYPERGO_LOGO } from '../../assets/logoDataUri';

const ROLE_CONFIGS = {
  customer: {
    portalName: 'Customer Portal',
    badgeText: 'Customer Login',
    badgeColor: 'bg-teal-50 text-[#006D77] border-teal-200/90',
    dotColor: 'bg-[#006D77]',
    titleHighlight: 'Customer Login',
    titleSuffix: 'Sign In & Track Orders',
    subtitle: 'Book parcels, calculate delivery rates, and track orders live in real time.',
    loginTabLabel: 'Customer Login',
    registerTabLabel: 'New Customer Sign Up',
    themeColor: '#006D77',
    btnClass: 'bg-[#006D77] hover:bg-[#005a63] text-white',
    activeTabClass: 'bg-[#006D77] text-white shadow-xs',
    activeMethodClass: 'text-[#006D77] border-[#006D77]',
    focusRingClass: 'focus:border-[#006D77] focus:ring-[#006D77]/20',
    badges: [
      { title: 'Secure', subtitle: '100% Insured & Safe', bg: 'bg-teal-50/80 border-teal-100/80', text: 'text-[#006D77]', icon: Shield },
      { title: 'Express', subtitle: 'Instant Door Pickup', bg: 'bg-orange-50/80 border-orange-100/80', text: 'text-[#FF6B00]', icon: Zap },
      { title: 'Reliable', subtitle: 'Live GPS Tracking', bg: 'bg-emerald-50/80 border-emerald-100/80', text: 'text-emerald-600', icon: Star },
    ]
  },
  rider: {
    portalName: 'Captain Partner Portal',
    badgeText: 'Captain Login',
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200/90',
    dotColor: 'bg-amber-500',
    titleHighlight: 'Captain Partner Login',
    titleSuffix: 'Driver Login & Tasks',
    subtitle: 'Accept pickup trips, manage your helpers, scan customer OTP handovers, and track payouts.',
    loginTabLabel: 'Captain Login',
    registerTabLabel: 'Join as Captain',
    themeColor: '#D97706',
    btnClass: 'bg-[#D97706] hover:bg-[#B45309] text-white',
    activeTabClass: 'bg-[#D97706] text-white shadow-xs',
    activeMethodClass: 'text-[#D97706] border-[#D97706]',
    focusRingClass: 'focus:border-[#D97706] focus:ring-[#D97706]/20',
    badges: [
      { title: 'Quick Trips', subtitle: 'Instant Trip Alerts', bg: 'bg-amber-50/80 border-amber-100/80', text: 'text-amber-600', icon: Zap },
      { title: 'OTP Safe', subtitle: 'Zero Dispute Handover', bg: 'bg-blue-50/80 border-blue-100/80', text: 'text-[#0052CC]', icon: ShieldCheck },
      { title: 'Payouts', subtitle: 'Direct Daily Bank Pay', bg: 'bg-emerald-50/80 border-emerald-100/80', text: 'text-emerald-600', icon: Star },
    ]
  },
  helper: {
    portalName: 'Helper Partner Portal',
    badgeText: 'Helper Login',
    badgeColor: 'bg-teal-50 text-[#006D77] border-teal-200/90',
    dotColor: 'bg-[#006D77]',
    titleHighlight: 'Helper Partner Login',
    titleSuffix: 'Load & Unload Panel',
    subtitle: 'Sign in with your Helper credentials for parcel loading, unloading, and hub dispatch support.',
    loginTabLabel: 'Helper Login',
    registerTabLabel: 'Register as Helper',
    themeColor: '#006D77',
    btnClass: 'bg-[#006D77] hover:bg-[#00555d] text-white',
    activeTabClass: 'bg-[#006D77] text-white shadow-xs',
    activeMethodClass: 'text-[#006D77] border-[#006D77]',
    focusRingClass: 'focus:border-[#006D77] focus:ring-[#006D77]/20',
    badges: [
      { title: 'Load Tasks', subtitle: 'Hub & Vehicle Loading', bg: 'bg-teal-50/80 border-teal-100/80', text: 'text-[#006D77]', icon: Package },
      { title: 'Unload Tasks', subtitle: 'Drop Point Unloading', bg: 'bg-amber-50/80 border-amber-100/80', text: 'text-amber-600', icon: Truck },
      { title: 'Captain Link', subtitle: 'Synced with Captain', bg: 'bg-emerald-50/80 border-emerald-100/80', text: 'text-emerald-600', icon: ShieldCheck },
    ]
  },
  hubmanager: {
    portalName: 'Hub Manager Portal',
    badgeText: 'Hub Manager Portal Login',
    badgeColor: 'bg-orange-50 text-orange-800 border-orange-200/90',
    dotColor: 'bg-[#EA580C]',
    titleHighlight: 'Hub Manager Login',
    titleSuffix: 'Operations Workspace',
    subtitle: 'High-speed parcel scanning, bag sorting, vehicle manifests, and hub dispatch control.',
    loginTabLabel: 'Hub Manager Login',
    registerTabLabel: 'New Manager Access',
    themeColor: '#EA580C',
    btnClass: 'bg-[#EA580C] hover:bg-[#C2410C] text-white',
    activeTabClass: 'bg-[#EA580C] text-white shadow-xs',
    activeMethodClass: 'text-[#EA580C] border-[#EA580C]',
    focusRingClass: 'focus:border-[#EA580C] focus:ring-[#EA580C]/20',
    badges: [
      { title: 'Scanner', subtitle: 'Camera & Barcode', bg: 'bg-orange-50/80 border-orange-100/80', text: 'text-[#EA580C]', icon: Zap },
      { title: 'Sorting', subtitle: 'Intelligent Route Bins', bg: 'bg-blue-50/80 border-blue-100/80', text: 'text-[#0052CC]', icon: Package },
      { title: 'Manifests', subtitle: 'Linehaul Handover', bg: 'bg-emerald-50/80 border-emerald-100/80', text: 'text-emerald-600', icon: Shield },
    ]
  },
  hub: {
    portalName: 'Hub Manager Portal',
    badgeText: 'Hub Manager Portal Login',
    badgeColor: 'bg-orange-50 text-orange-800 border-orange-200/90',
    dotColor: 'bg-[#EA580C]',
    titleHighlight: 'Hub Manager Login',
    titleSuffix: 'Operations Workspace',
    subtitle: 'High-speed parcel scanning, bag sorting, vehicle manifests, and hub dispatch control.',
    loginTabLabel: 'Hub Manager Login',
    registerTabLabel: 'New Manager Access',
    themeColor: '#EA580C',
    btnClass: 'bg-[#EA580C] hover:bg-[#C2410C] text-white',
    activeTabClass: 'bg-[#EA580C] text-white shadow-xs',
    activeMethodClass: 'text-[#EA580C] border-[#EA580C]',
    focusRingClass: 'focus:border-[#EA580C] focus:ring-[#EA580C]/20',
    badges: [
      { title: 'Scanner', subtitle: 'Camera & Barcode', bg: 'bg-orange-50/80 border-orange-100/80', text: 'text-[#EA580C]', icon: Zap },
      { title: 'Sorting', subtitle: 'Intelligent Route Bins', bg: 'bg-blue-50/80 border-blue-100/80', text: 'text-[#0052CC]', icon: Package },
      { title: 'Manifests', subtitle: 'Linehaul Handover', bg: 'bg-emerald-50/80 border-emerald-100/80', text: 'text-emerald-600', icon: Shield },
    ]
  },
  partner: {
    portalName: 'Hauler & Partner Portal',
    badgeText: 'Hauler & Fleet Portal',
    badgeColor: 'bg-blue-50 text-[#023E8A] border-blue-200/90',
    dotColor: 'bg-[#023E8A]',
    titleHighlight: 'Hauler & Fleet',
    titleSuffix: 'Partner Workspace',
    subtitle: 'Manage regional fleet vehicles, linehaul bulk manifests, driver assignments, and settlements.',
    loginTabLabel: 'Partner Login',
    registerTabLabel: 'Register Fleet',
    themeColor: '#023E8A',
    btnClass: 'bg-[#023E8A] hover:bg-[#002855] text-white',
    activeTabClass: 'bg-[#023E8A] text-white shadow-xs',
    activeMethodClass: 'text-[#023E8A] border-[#023E8A]',
    focusRingClass: 'focus:border-[#023E8A] focus:ring-[#023E8A]/20',
    badges: [
      { title: 'Fleet GPS', subtitle: 'Live Vehicle Telemetry', bg: 'bg-blue-50/80 border-blue-100/80', text: 'text-[#023E8A]', icon: Truck },
      { title: 'Linehaul', subtitle: 'Bulk Route Contracts', bg: 'bg-orange-50/80 border-orange-100/80', text: 'text-[#FF6B00]', icon: Zap },
      { title: 'Settlement', subtitle: 'Transparent Weekly Pay', bg: 'bg-emerald-50/80 border-emerald-100/80', text: 'text-emerald-600', icon: Star },
    ]
  },
  superadmin: {
    portalName: 'SuperAdmin Portal',
    badgeText: 'SuperAdmin Control Panel',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200/90',
    dotColor: 'bg-[#7C3AED]',
    titleHighlight: 'SuperAdmin',
    titleSuffix: 'Control Center',
    subtitle: 'Centralized administration for live rider dispatch, KYC verification, hub networks, and finances.',
    loginTabLabel: 'Admin Login',
    registerTabLabel: 'Admin Access',
    themeColor: '#7C3AED',
    btnClass: 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white',
    activeTabClass: 'bg-[#7C3AED] text-white shadow-xs',
    activeMethodClass: 'text-[#7C3AED] border-[#7C3AED]',
    focusRingClass: 'focus:border-[#7C3AED] focus:ring-[#7C3AED]/20',
    badges: [
      { title: 'Full Access', subtitle: 'Platform Governance', bg: 'bg-purple-50/80 border-purple-100/80', text: 'text-[#7C3AED]', icon: Shield },
      { title: 'Live Map', subtitle: 'Real-Time Dispatch', bg: 'bg-blue-50/80 border-blue-100/80', text: 'text-[#0052CC]', icon: Zap },
      { title: 'Security', subtitle: 'KYC & Audit Compliance', bg: 'bg-emerald-50/80 border-emerald-100/80', text: 'text-emerald-600', icon: Star },
    ]
  },
  admin: {
    portalName: 'SuperAdmin Portal',
    badgeText: 'SuperAdmin Control Panel',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200/90',
    dotColor: 'bg-[#7C3AED]',
    titleHighlight: 'SuperAdmin',
    titleSuffix: 'Control Center',
    subtitle: 'Centralized administration for live rider dispatch, KYC verification, hub networks, and finances.',
    loginTabLabel: 'Admin Login',
    registerTabLabel: 'Admin Access',
    themeColor: '#7C3AED',
    btnClass: 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white',
    activeTabClass: 'bg-[#7C3AED] text-white shadow-xs',
    activeMethodClass: 'text-[#7C3AED] border-[#7C3AED]',
    focusRingClass: 'focus:border-[#7C3AED] focus:ring-[#7C3AED]/20',
    badges: [
      { title: 'Full Access', subtitle: 'Platform Governance', bg: 'bg-purple-50/80 border-purple-100/80', text: 'text-[#7C3AED]', icon: Shield },
      { title: 'Live Map', subtitle: 'Real-Time Dispatch', bg: 'bg-blue-50/80 border-blue-100/80', text: 'text-[#0052CC]', icon: Zap },
      { title: 'Security', subtitle: 'KYC & Audit Compliance', bg: 'bg-emerald-50/80 border-emerald-100/80', text: 'text-emerald-600', icon: Star },
    ]
  }
};

export default function LoginScreen({ role = 'Customer', partnerMode = null, onLoginSuccess, hideSwitchRole = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const isAdminPortal = role === 'SuperAdmin' || role === 'Admin';
  const [activeTab, setActiveTab] = useState('login'); // 'login' or 'register'
  const [loginMethod, setLoginMethod] = useState(isAdminPortal ? 'password' : 'otp'); // 'otp' or 'password'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('input'); // 'input', 'otp', or 'forgot_password'
  const [forgotStep, setForgotStep] = useState('phone'); // 'phone', 'otp', 'new_password'
  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotResetToken, setForgotResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [error, setError] = useState('');
  const [notRegisteredError, setNotRegisteredError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState('');
  const [cooldown, setCooldown] = useState(30);

  useEffect(() => {
    let timer;
    if (step === 'otp' && cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [step, cooldown]);

  const searchParams = new URLSearchParams(location.search);
  const queryMode = (searchParams.get('mode') || '').toLowerCase();
  const isHelperLogin =
    role === 'Rider' &&
    (partnerMode === 'Helper' || queryMode === 'helper' || location.pathname.includes('/helper/'));
  const effectiveRiderLoginMode = role === 'Rider' ? (isHelperLogin ? 'helper' : 'captain') : undefined;

  const normalizedKey = isHelperLogin
    ? 'helper'
    : (role || 'Customer').toLowerCase().replace(/[^a-z]/g, '');
  const currentConfig = ROLE_CONFIGS[normalizedKey] || ROLE_CONFIGS.customer;

  const isPrefixCustomer = window.location.pathname.startsWith('/customer');
  const isPrefixRider = window.location.pathname.startsWith('/rider');
  const isPrefixHub = window.location.pathname.startsWith('/hub') || role === 'HubManager';
  const loginBasePath = isPrefixRider ? '/rider/login' : (isPrefixHub ? '/hub/login' : '/login');
  let signupUrl = '/signup';
  if (role === 'Rider') {
    signupUrl = `${isPrefixRider ? '/rider/signup' : '/signup'}?mode=${effectiveRiderLoginMode}`;
  } else if (role === 'HubManager' || isPrefixHub) {
    signupUrl = '/hub/signup';
  } else if (isPrefixCustomer) {
    signupUrl = '/customer/signup';
  }

  const shouldHideSwitchRole = hideSwitchRole || role === 'HubManager' || isPrefixHub || role === 'SuperAdmin';

  const isEmail = identifier.includes('@');

  const handleSwitchRole = () => {
    sessionStorage.removeItem('zypergo_portal');
    window.location.href = '/login?select=true';
  };

  const handleSendOtp = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (identifier.length < 5) {
      setError('Please enter a valid email or phone number');
      return;
    }

    setOtpLoading(true);
    setError('');
    setResendSuccess('');
    try {
      const payload = { role, ...(effectiveRiderLoginMode ? { loginMode: effectiveRiderLoginMode } : {}) };
      if (isEmail) payload.email = identifier;
      else payload.phone = identifier;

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

  const handleResendOtp = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (resending || cooldown > 0) return;

    setResending(true);
    setError('');
    setResendSuccess('');
    try {
      const payload = { role, ...(effectiveRiderLoginMode ? { loginMode: effectiveRiderLoginMode } : {}) };
      if (isEmail) payload.email = identifier;
      else payload.phone = identifier;

      await api.post('/auth/send-otp', payload);
      setOtp('');
      setCooldown(30);
      setResendSuccess('✓ Fresh OTP sent to your registered phone via MSG91 SMS!');
      setTimeout(() => setResendSuccess(''), 6000);
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Failed to resend OTP. Please try again.');
    } finally {
      setResending(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otp.length !== 4) {
      setError('Please enter the 4-digit OTP');
      return;
    }

    setVerifyLoading(true);
    setError('');
    try {
      const payload = { role, otp, name: name || undefined, ...(effectiveRiderLoginMode ? { loginMode: effectiveRiderLoginMode } : {}) };
      if (isEmail) payload.email = identifier;
      else payload.phone = identifier;

      const res = await api.post('/auth/verify-otp', payload);
      const data = res.data;

      localStorage.setItem('zypergo_token', data.token);
      localStorage.setItem('zypergo_user', JSON.stringify(data.data));
      if (onLoginSuccess) {
        onLoginSuccess(data.data);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Invalid OTP');
    } finally {
      setVerifyLoading(false);
    }
  };

  const handlePasswordAuth = async (e) => {
    e.preventDefault();
    if (identifier.length < 4 || !password) {
      setError('Please enter valid credentials');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const endpoint = activeTab === 'register' ? '/auth/register' : '/auth/login-password';
      const payload = activeTab === 'register'
        ? { name: name || identifier.split('@')[0], email: isEmail ? identifier : undefined, phone: !isEmail ? identifier : undefined, password, role }
        : { identifier, password, role, ...(effectiveRiderLoginMode ? { loginMode: effectiveRiderLoginMode } : {}) };

      const res = await api.post(endpoint, payload);
      const data = res.data;

      localStorage.setItem('zypergo_token', data.token);
      localStorage.setItem('zypergo_user', JSON.stringify(data.data));
      if (onLoginSuccess) {
        onLoginSuccess(data.data);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || (activeTab === 'register' ? 'Registration failed' : 'Invalid credentials'));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSendOtp = async (e) => {
    e.preventDefault();
    const raw = forgotPhone.trim();
    const isEmail = raw.includes('@');
    const clean = !isEmail ? raw.replace(/\D/g, '').slice(-10) : '';
    if (!isEmail && clean.length !== 10) {
      setError('Please enter a valid 10-digit mobile number or email address.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api.post('/auth/forgot-password-otp', { identifier: isEmail ? raw : clean, role });
      setForgotOtp('');
      setForgotStep('otp');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send OTP for password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotVerifyOtp = async (e) => {
    e.preventDefault();
    const raw = forgotPhone.trim();
    const isEmail = raw.includes('@');
    const clean = !isEmail ? raw.replace(/\D/g, '').slice(-10) : '';
    if (forgotOtp.trim().length < 4) {
      setError('Please enter the 4-digit OTP.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/verify-forgot-otp', {
        identifier: isEmail ? raw : clean,
        otp: forgotOtp.trim(),
        role
      });
      if (res.data?.success && res.data?.resetToken) {
        setForgotResetToken(res.data.resetToken);
        setNewPassword('');
        setConfirmNewPassword('');
        setForgotStep('new_password');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match. Please re-enter carefully.');
      return;
    }
    const raw = forgotPhone.trim();
    const isEmail = raw.includes('@');
    const clean = !isEmail ? raw.replace(/\D/g, '').slice(-10) : '';
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/reset-password-otp', {
        identifier: isEmail ? raw : clean,
        resetToken: forgotResetToken,
        password: newPassword,
        role
      });
      if (res.data?.success) {
        setIdentifier(isEmail ? raw : clean);
        setPassword('');
        setForgotSuccess('Password created/updated! Please sign in with your new password.');
        setStep('input');
        setLoginMethod('password');
        setForgotStep('phone');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!identifier || identifier.length < 5 || !isEmail) {
      setError('Please enter a valid email address');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await api.post('/auth/forgot-password', { email: identifier });
      alert('Password reset link has been sent to your email.');
      setStep('input');
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Failed to send reset link');
    } finally {
      setLoading(false);
    }
  };

  const submitGoogleToken = async ({ token, accessToken }) => {
    setGoogleLoading(true);
    setError('');
    setNotRegisteredError(false);
    try {
      const res = await api.post('/auth/google', {
        ...(token ? { token } : {}),
        ...(accessToken ? { accessToken } : {}),
        role,
        isSignup: false,
        ...(effectiveRiderLoginMode ? { loginMode: effectiveRiderLoginMode } : {})
      });
      const data = res.data;

      localStorage.setItem('zypergo_token', data.token);
      localStorage.setItem('zypergo_user', JSON.stringify(data.data));
      if (onLoginSuccess) {
        onLoginSuccess(data.data);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      const errorMsg = err.response?.data?.error || 'Google login failed';
      setError(errorMsg);
      if (err.response?.data?.notRegistered) {
        setNotRegisteredError(true);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  useEffect(() => {
    window.__onNativeGoogleAuthResult = (result) => {
      if (!result?.success) {
        setGoogleLoading(false);
        if (!result?.cancelled && result?.error) {
          setError(result.error);
        }
        return;
      }
      submitGoogleToken({
        token: result.idToken,
        accessToken: result.accessToken
      });
    };
    return () => {
      delete window.__onNativeGoogleAuthResult;
    };
  });

  const handleGoogleSignIn = () => {
    setError('');
    setNotRegisteredError(false);
    if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
      setGoogleLoading(true);
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'GOOGLE_SIGN_IN',
        role,
        loginMode: effectiveRiderLoginMode || ''
      }));
      return;
    }
    setGoogleLoading(true);
    loginWithGoogle();
  };

  const loginWithGoogle = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      await submitGoogleToken({ accessToken: tokenResponse.access_token });
    },
    onError: () => {
      setGoogleLoading(false);
      setError('Google Login was cancelled or failed');
    }
  });

  const renderOtpAndForgotSteps = () => {
    if (step === 'otp') {
      return (
        <form onSubmit={handleVerifyOtp} className="space-y-4 animate-in fade-in">
          <div className="text-center">
            <p className="text-xs font-bold text-slate-700">Enter OTP sent to</p>
            <p className="text-xs font-black mt-0.5" style={{ color: currentConfig.themeColor }}>{identifier}</p>
            <div className="mt-1">
              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${currentConfig.badgeColor}`}>
                {currentConfig.badgeText} Verification
              </span>
            </div>
          </div>

          <div>
            {resendSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-2.5 text-xs font-bold text-center mb-3 animate-in fade-in flex items-center justify-center gap-1.5">
                <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0" />
                <span>{resendSuccess}</span>
              </div>
            )}

            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-2 text-center">
              Enter 4-Digit SMS / Email OTP
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="text"
                maxLength="4"
                inputMode="numeric"
                pattern="[0-9]*"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                className={`w-full text-center py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white ${currentConfig.focusRingClass} outline-none font-mono font-bold text-xl tracking-widest text-slate-900 transition-all`}
                required
              />
            </div>
            <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setStep('input');
                  setError('');
                  setResendSuccess('');
                }}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 py-1.5 px-2 rounded-lg hover:bg-slate-100 transition-all cursor-pointer"
              >
                ← Change details
              </button>
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resending || cooldown > 0}
                className={`text-xs font-bold py-1.5 px-3 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${cooldown > 0 || resending
                    ? 'text-slate-400 bg-slate-100 cursor-not-allowed opacity-70'
                    : 'text-amber-700 bg-amber-50 border border-amber-200/80 hover:bg-amber-100 active:scale-95'
                  }`}
              >
                {resending ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : cooldown > 0 ? (
                  <span>Resend in {cooldown}s</span>
                ) : (
                  <>
                    <RefreshCw size={13} />
                    <span>Resend OTP</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={verifyLoading || otp.length !== 4}
            className={`w-full font-black py-3 rounded-xl shadow-md active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 text-sm transition-all ${currentConfig.btnClass}`}
          >
            {verifyLoading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Verifying...</span>
              </>
            ) : (
              <>
                <span>Verify &amp; Access {currentConfig.portalName}</span>
                <ShieldCheck size={18} />
              </>
            )}
          </button>
        </form>
      );
    }

    return (
      <form onSubmit={handleForgotPassword} className="space-y-4 animate-in fade-in">
        <div className="text-center">
          <h3 className="text-sm font-black text-slate-900">Reset Your Password</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">Enter your registered email address for {currentConfig.portalName}</p>
        </div>

        <div>
          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
            Email Address
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
            <input
              type="email"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="name@example.com"
              className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white ${currentConfig.focusRingClass} outline-none font-semibold text-xs text-slate-900 transition-all`}
              required
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || !identifier.includes('@')}
          className={`w-full font-black py-3 rounded-xl shadow-md active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 text-sm transition-all ${currentConfig.btnClass}`}
        >
          {loading ? 'Sending...' : 'Send Reset Link'}
          <ArrowRight size={17} />
        </button>

        <div className="text-center mt-2">
          <button
            type="button"
            onClick={() => setStep('input')}
            className="text-xs font-bold text-slate-500 hover:text-slate-800"
          >
            Back to Login
          </button>
        </div>
      </form>
    );
  };

  const googleButtonIcon = (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );

  // Dedicated Captain / Helper Login Screen (Desktop Full-Screen Website + Mobile App View)
  if (role === 'Rider') {
    const isPortApp = window.location.port === '8082' || window.location.port === '8002' || navigator.userAgent.includes('ZyperGoRider');

    const riderAuthContent = (
      <>
        {/* Captain Login / Helper Login Pill Toggle */}
        <div className="bg-[#F1F5F9] p-1 rounded-full grid grid-cols-2 gap-1 border border-slate-200/70 mb-4">
          <button
            type="button"
            onClick={() => {
              setStep('input');
              setError('');
              navigate(`${loginBasePath}?mode=captain`);
            }}
            className="flex flex-col items-center cursor-pointer"
          >
            <div className={`w-full py-2 px-3 rounded-full flex items-center justify-center gap-1.5 text-xs font-extrabold transition-all ${!isHelperLogin
                ? 'bg-gradient-to-r from-[#0052CC] to-[#003899] text-white shadow-md'
                : 'text-slate-700 hover:text-slate-900'
              }`}>
              <Bike size={15} />
              <span>Captain Login</span>
            </div>
            {!isHelperLogin && <span className="w-10 h-[3px] bg-[#FF7A00] rounded-full mt-1" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setStep('input');
              setError('');
              navigate(`${loginBasePath}?mode=helper`);
            }}
            className="flex flex-col items-center cursor-pointer"
          >
            <div className={`w-full py-2 px-3 rounded-full flex items-center justify-center gap-1.5 text-xs font-extrabold transition-all ${isHelperLogin
                ? 'bg-gradient-to-r from-[#0052CC] to-[#003899] text-white shadow-md'
                : 'text-slate-700 hover:text-slate-900'
              }`}>
              <Users size={15} />
              <span>Helper Login</span>
            </div>
            {isHelperLogin && <span className="w-10 h-[3px] bg-[#FF7A00] rounded-full mt-1" />}
          </button>
        </div>

        {/* Title */}
        <div className="text-center mb-4">
          <h2 className="text-[20px] font-bold text-slate-900 tracking-tight leading-tight">
            {isHelperLogin ? 'Login into Helper' : 'Login into Captain'}
          </h2>
          <p className="text-[11.5px] text-slate-500 font-medium mt-0.5">
            Get your trips, pickups and deliveries on the go.
          </p>
        </div>

        {forgotSuccess && (
          <div className="bg-emerald-50 text-emerald-700 p-3 rounded-xl text-xs font-bold text-center mb-3 border border-emerald-200 animate-in fade-in">
            {forgotSuccess}
          </div>
        )}

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-xl text-xs font-bold text-center mb-3 border border-red-200 animate-in fade-in flex flex-col items-center">
            <p>{error}</p>
            {notRegisteredError && (
              <button
                type="button"
                onClick={() => navigate(signupUrl)}
                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF6B00] text-white text-xs font-black shadow-xs hover:bg-[#e05e00] transition-colors cursor-pointer"
              >
                <span>Sign Up Now</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>
        )}

        {step === 'input' ? (
          <div className="flex-1 flex flex-col justify-between">
            <form onSubmit={handleSendOtp} className="space-y-3.5">
              <div className="relative flex items-center bg-[#F8FAFC] border border-slate-200 rounded-xl px-3.5 py-3 focus-within:bg-white focus-within:border-[#FF7A00] focus-within:ring-2 focus-within:ring-[#FF7A00]/20 transition-all">
                <Phone size={17} className="text-slate-500 mr-2.5 shrink-0" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter mobile number or email"
                  className="w-full bg-transparent outline-none font-semibold text-xs md:text-sm text-slate-900 placeholder:text-slate-400"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={otpLoading || googleLoading || identifier.length < 4}
                className="w-full py-3.5 px-4 rounded-full bg-gradient-to-r from-[#FF8A00] via-[#FF6B00] to-[#EA580C] hover:brightness-105 text-white font-black text-sm shadow-lg shadow-orange-500/25 active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {otpLoading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Sending OTP...</span>
                  </>
                ) : (
                  <>
                    <span>Send OTP</span>
                    <ArrowRight size={17} strokeWidth={2.5} />
                  </>
                )}
              </button>
            </form>

            <div className="mt-3.5 flex-1 flex flex-col gap-3.5">
              <div>
                <div className="relative flex items-center justify-center">
                  <div className="w-full border-t border-slate-200" />
                  <span className="bg-white px-3 text-[11px] font-semibold text-slate-500 absolute">or continue with</span>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={googleLoading || otpLoading}
                  className="mt-3 flex items-center justify-center gap-2.5 w-full py-3 px-4 border border-slate-200 rounded-full hover:bg-slate-50 transition-all bg-white shadow-xs font-bold text-xs text-slate-800 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                >
                  {googleLoading ? (
                    <>
                      <Loader2 size={16} className="animate-spin text-slate-600" />
                      <span>Signing in with Google...</span>
                    </>
                  ) : (
                    <>
                      {googleButtonIcon}
                      <span>Sign in with Google</span>
                    </>
                  )}
                </button>
              </div>

              {/* New to ZyperGo Fleet? Card */}
              <div className="bg-[#FFF5EC] border border-[#FFE2CC] rounded-2xl p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-white border border-[#FFD8B8] flex items-center justify-center text-[#EA580C] shrink-0 shadow-xs">
                      <UserPlus size={20} />
                    </div>
                    <div className="h-9 w-px bg-[#FFD8B8] shrink-0" />
                    <div>
                      <p className="text-[13px] font-black italic text-slate-900 leading-tight">New to ZyperGo Fleet?</p>
                      <p className="text-[10.5px] text-slate-600 font-medium mt-0.5 leading-snug">
                        {isHelperLogin ? 'Join as a Helper and start earning!' : 'Join as a Captain and start earning!'}
                      </p>
                    </div>
                  </div>
                  <img
                    src="/images/captain_scooter_badge.jpg"
                    alt="Captain"
                    className="w-14 h-11 object-contain rounded-lg mix-blend-multiply shrink-0"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => navigate(signupUrl)}
                  className="w-full mt-2.5 py-2.5 px-4 rounded-full bg-gradient-to-r from-[#0044AA] to-[#002D7A] hover:from-[#003899] hover:to-[#002266] text-white font-bold text-xs shadow-md flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer border border-blue-400/30"
                >
                  <span>{isHelperLogin ? 'Register as New Helper' : 'Apply as New Captain'}</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </div>
        ) : (
          renderOtpAndForgotSteps()
        )}
      </>
    );

    const mobileRiderView = (
      <div className={`${isPortApp ? 'w-full min-h-full flex justify-center' : 'md:hidden w-full min-h-full flex justify-center'} font-sans antialiased text-slate-900 bg-white`}>
        <div className="w-full max-w-md bg-white relative flex flex-col min-h-full overflow-x-hidden">
          {/* Top Full-Bleed Logistics Hero */}
          <div className="relative w-full overflow-hidden shrink-0 bg-[#062E70]">
            <img
              src="/images/captain_login_hero.jpg"
              alt="ZyperGo Captain"
              className="w-full h-auto block select-none"
            />
            {!shouldHideSwitchRole && window.location.port !== '8081' && window.location.port !== '8082' && (
              <button
                type="button"
                onClick={handleSwitchRole}
                className="absolute top-[7%] right-[4%] px-2.5 py-1 rounded-full border border-slate-200/80 bg-white/95 hover:bg-white text-slate-700 text-[10px] font-bold shadow-xs cursor-pointer"
                title="Switch Role"
              >
                Switch
              </button>
            )}
            {isHelperLogin && (
              <div className="absolute top-[7%] left-[37%] px-3 py-1 rounded-full bg-[#0044AA] text-white text-[11px] font-extrabold shadow-sm flex items-center gap-1">
                <Users size={12} />
                <span>Helper</span>
              </div>
            )}
          </div>

          {/* Overlapping White Auth Sheet */}
          <div className="relative z-20 -mt-5 bg-white rounded-t-[26px] px-4 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] flex-1 flex flex-col shadow-[0_-8px_24px_rgba(15,23,42,0.08)]">
            {riderAuthContent}

            {/* Bottom 4 Benefit Badges */}
            {step === 'input' && (
              <div className="mt-3.5 bg-[#F8FAFC] border border-slate-200/70 rounded-2xl py-2.5 px-2 grid grid-cols-4 gap-1">
                <div className="flex items-center gap-1 justify-center">
                  <div className="w-6 h-6 rounded-full border border-[#FDBA74] bg-white flex items-center justify-center text-[#EA580C] shrink-0">
                    <IndianRupee size={12} />
                  </div>
                  <span className="text-[9px] font-bold text-slate-700 leading-tight">Earn<br />More</span>
                </div>
                <div className="flex items-center gap-1 justify-center border-l border-slate-200/80 pl-1">
                  <div className="w-6 h-6 rounded-lg border border-[#FDBA74] bg-white flex items-center justify-center text-[#EA580C] shrink-0">
                    <Calendar size={12} />
                  </div>
                  <span className="text-[9px] font-bold text-slate-700 leading-tight">Flexible<br />Hours</span>
                </div>
                <div className="flex items-center gap-1 justify-center border-l border-slate-200/80 pl-1">
                  <div className="w-6 h-6 rounded-full border border-[#FDBA74] bg-white flex items-center justify-center text-[#EA580C] shrink-0">
                    <Star size={12} />
                  </div>
                  <span className="text-[9px] font-bold text-slate-700 leading-tight">Be Your<br />Own Boss</span>
                </div>
                <div className="flex items-center gap-1 justify-center border-l border-slate-200/80 pl-1">
                  <div className="w-6 h-6 rounded-full border border-[#FDBA74] bg-white flex items-center justify-center text-[#EA580C] shrink-0">
                    <ShieldCheck size={12} />
                  </div>
                  <span className="text-[9px] font-bold text-slate-700 leading-tight">Trusted<br />Platform</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );

    if (isPortApp) {
      return mobileRiderView;
    }

    return (
      <>
        {mobileRiderView}

        {/* Full-Screen Desktop Website View */}
        <div className="hidden md:flex min-h-screen w-full flex-col justify-between bg-gradient-to-br from-slate-50 via-white to-orange-50/40 font-sans antialiased text-slate-900">
          {/* Desktop Top Navbar */}
          <header className="w-full bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-8 py-3.5 flex items-center justify-between sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <img src={ZYPERGO_LOGO} alt="ZyperGo" loading="eager" decoding="sync" className="h-9 object-contain" />
              <span className="h-5 w-px bg-slate-200" />
              <span className="text-xs font-bold text-[#0044AA] tracking-wide uppercase">Captain &amp; Helper Fleet Portal</span>
            </div>
            <div className="flex items-center gap-3">
              {!shouldHideSwitchRole && (
                <button
                  type="button"
                  onClick={handleSwitchRole}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Compass size={14} className="text-slate-500" />
                  <span>Switch Portal</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/support')}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                <Headphones size={14} className="text-slate-500" />
                <span>Help &amp; Support</span>
              </button>
            </div>
          </header>

          {/* Desktop Main Content */}
          <main className="flex-1 flex items-center justify-center px-8 py-10">
            <div className="max-w-6xl w-full grid grid-cols-12 gap-10 items-center">
              {/* Left Hero Column */}
              <div className="col-span-7 space-y-6">
                <div>
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-50 border border-orange-200 text-[#EA580C] text-xs font-bold mb-4">
                    <span className="w-2 h-2 rounded-full bg-[#EA580C]" />
                    ZyperGo Captain &amp; Helper Network
                  </span>
                  <h1 className="text-4xl lg:text-5xl leading-[1.1] font-black text-[#0B2253] tracking-tight">
                    Drive, Deliver &amp;<br />Earn on Your Schedule.
                  </h1>
                  <p className="text-base text-slate-600 font-medium mt-3 max-w-lg">
                    Accept trips, complete pickups &amp; deliveries, and withdraw your earnings anytime.
                  </p>
                </div>

                <div className="rounded-2xl overflow-hidden border border-slate-200/80 shadow-md bg-[#062E70] max-w-lg">
                  <img
                    src="/images/captain_login_hero.jpg"
                    alt="ZyperGo Captain"
                    className="w-full h-52 object-cover object-center"
                  />
                </div>

                <div className="grid grid-cols-4 gap-3 max-w-lg">
                  <div className="bg-white border border-slate-200/80 rounded-xl p-3 flex flex-col items-center text-center gap-1.5 shadow-xs">
                    <IndianRupee size={18} className="text-[#EA580C]" />
                    <span className="text-[11px] font-bold text-slate-700 leading-tight">Earn More</span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-xl p-3 flex flex-col items-center text-center gap-1.5 shadow-xs">
                    <Calendar size={18} className="text-[#EA580C]" />
                    <span className="text-[11px] font-bold text-slate-700 leading-tight">Flexible Hours</span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-xl p-3 flex flex-col items-center text-center gap-1.5 shadow-xs">
                    <Star size={18} className="text-[#EA580C]" />
                    <span className="text-[11px] font-bold text-slate-700 leading-tight">Be Your Own Boss</span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-xl p-3 flex flex-col items-center text-center gap-1.5 shadow-xs">
                    <ShieldCheck size={18} className="text-[#EA580C]" />
                    <span className="text-[11px] font-bold text-slate-700 leading-tight">Trusted Platform</span>
                  </div>
                </div>
              </div>

              {/* Right Login Card */}
              <div className="col-span-5">
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xl p-6">
                  {riderAuthContent}
                </div>
              </div>
            </div>
          </main>

          {/* Desktop Footer */}
          <footer className="w-full border-t border-slate-200/70 bg-white/80 py-4 px-8 flex items-center justify-between text-xs text-slate-500">
            <span>© {new Date().getFullYear()} ZyperGo Logistics. All rights reserved.</span>
            <div className="flex items-center gap-4 font-medium">
              <button type="button" onClick={() => navigate('/terms')} className="hover:text-slate-900 cursor-pointer flex items-center gap-1">
                <Shield size={13} /> Terms &amp; Conditions
              </button>
              <button type="button" onClick={() => navigate('/privacy')} className="hover:text-slate-900 cursor-pointer flex items-center gap-1">
                <Lock size={13} /> Privacy Policy
              </button>
            </div>
          </footer>
        </div>
      </>
    );
  }

  // Dedicated Customer Login Screen (Desktop Full-Screen Website + Mobile App View)
  if (role === 'Customer') {
    const isPortApp = window.location.port === '8081' || window.location.port === '8001' || navigator.userAgent.includes('ZyperGoCustomer');

    const customerLoginCard = (
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm md:shadow-xl p-4 md:p-7 relative z-10 w-full">
        <h2 className="text-[17px] md:text-xl font-black text-[#0F172A]">Login to Your Account</h2>
        <p className="text-[11.5px] md:text-xs text-slate-500 font-medium mt-0.5 mb-3.5 md:mb-5">
          Enter your mobile number to get started.
        </p>

        {forgotSuccess && (
          <div className="bg-emerald-50 text-emerald-700 p-3 rounded-xl text-xs font-bold text-center mb-3 border border-emerald-200 animate-in fade-in">
            {forgotSuccess}
          </div>
        )}

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-xl text-xs font-bold text-center mb-3 border border-red-200 animate-in fade-in flex flex-col items-center">
            <p>{error}</p>
            {notRegisteredError && (
              <button
                type="button"
                onClick={() => navigate(signupUrl)}
                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF6B00] text-white text-xs font-black shadow-xs hover:bg-[#e05e00] transition-colors cursor-pointer"
              >
                <span>Sign Up Now</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>
        )}

        {step === 'input' ? (
          <div className="flex-1 flex flex-col justify-between">
            <form onSubmit={handleSendOtp} className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 shrink-0">
                  <span className="text-sm leading-none">🇮🇳</span>
                  <span>+91</span>
                  <ChevronDown size={13} className="text-slate-400" />
                </div>
                <div className="relative flex-1">
                  <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="tel"
                    maxLength={10}
                    inputMode="numeric"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="Enter 10-digit mobile number"
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:border-[#0044B8] focus:ring-2 focus:ring-[#0044B8]/15 outline-none font-semibold text-xs md:text-sm text-slate-900 placeholder:text-slate-400 transition-all"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={otpLoading || googleLoading || identifier.length < 10}
                className="w-full py-3 px-4 rounded-xl bg-[#0044B8] hover:bg-[#003594] text-white font-bold text-xs md:text-sm shadow-md shadow-blue-900/20 active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {otpLoading ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Sending OTP...</span>
                  </>
                ) : (
                  <>
                    <span>Continue with Mobile Number</span>
                    <ArrowRight size={16} strokeWidth={2.5} />
                  </>
                )}
              </button>
            </form>

            {/* OR Divider */}
            <div className="relative flex items-center justify-center my-4">
              <div className="w-full border-t border-slate-200" />
              <span className="bg-white px-3 text-[11px] font-bold text-slate-400 absolute">OR</span>
            </div>

            {/* Continue with Google */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading || otpLoading}
              className="flex items-center justify-center gap-2.5 w-full py-2.5 px-4 border border-slate-200 rounded-xl hover:bg-slate-50 transition-all bg-white shadow-xs font-bold text-xs md:text-sm text-slate-800 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              {googleLoading ? (
                <>
                  <Loader2 size={15} className="animate-spin text-slate-600" />
                  <span>Signing in with Google...</span>
                </>
              ) : (
                <>
                  {googleButtonIcon}
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            {/* New to ZyperGo? Card */}
            <div
              onClick={() => navigate(signupUrl)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') navigate(signupUrl); }}
              className="mt-3 bg-[#FFF4EB] hover:bg-[#FFECDC] border border-[#FFE2CC] rounded-xl px-4 py-3 flex items-center gap-3 cursor-pointer transition-colors"
            >
              <UserPlus size={20} className="text-[#EA580C] shrink-0" />
              <div className="h-8 w-px bg-[#FFD5B5] shrink-0" />
              <div>
                <p className="text-[11px] font-medium text-slate-600 leading-tight">New to ZyperGo?</p>
                <p className="text-xs font-black text-[#C25100] flex items-center gap-1 mt-0.5">
                  <span>Create New Account</span>
                  <ArrowRight size={13} />
                </p>
              </div>
            </div>
          </div>
        ) : (
          renderOtpAndForgotSteps()
        )}
      </div>
    );

    const mobileCustomerView = (
      <div className={`${isPortApp ? 'w-full min-h-full flex justify-center' : 'md:hidden w-full min-h-full flex justify-center'} font-sans antialiased text-slate-900 bg-white`}>
        <div className="w-full max-w-md bg-white relative flex flex-col min-h-full overflow-x-hidden">
          {/* Top Brand Header */}
          <div className="px-4 pt-3.5 flex items-center justify-between relative z-20">
            <div className="flex flex-col items-start">
              <img src={ZYPERGO_LOGO} alt="ZyperGo" loading="eager" decoding="sync" className="h-8 object-contain" />
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="h-px w-4 bg-slate-300" />
                <span className="text-[9.5px] font-semibold text-slate-500 tracking-wide">Moving Beyond Boundaries</span>
                <span className="h-px w-4 bg-slate-300" />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {!shouldHideSwitchRole && window.location.port !== '8081' && window.location.port !== '8082' && (
                <button
                  type="button"
                  onClick={handleSwitchRole}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold shadow-xs cursor-pointer"
                  title="Switch Role"
                >
                  <Compass size={13} className="text-slate-500" />
                  <span>Switch</span>
                </button>
              )}
            </div>
          </div>

          {/* Hero Section */}
          <div className="relative px-4 pt-3 pb-3 min-h-[168px] flex items-center overflow-hidden">
            <div className="relative z-10 w-[56%]">
              <h1 className="text-[27px] leading-[1.06] font-black text-[#0B2253] tracking-tight">
                Deliver<br />
                Anything,<br />
                Anywhere.
              </h1>
              <svg className="w-28 h-2.5 mt-0.5" viewBox="0 0 120 10" fill="none">
                <path d="M2 7.5C35 2 85 1.5 118 5.5" stroke="#FF8A00" strokeWidth="3" strokeLinecap="round" />
              </svg>
              <p className="text-[11.5px] leading-snug text-slate-600 font-medium mt-2">
                Book pickups, send parcels and track deliveries with ease.
              </p>
            </div>

            <div className="absolute right-0 top-0 bottom-0 w-[58%] pointer-events-none">
              <img
                src="/images/customer_login_hero.jpg"
                alt="ZyperGo Delivery"
                className="w-full h-full object-cover object-right"
              />
              <div className="absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-white to-transparent" />
            </div>
          </div>

          {/* 4 Feature Icons Strip */}
          <div className="mx-4 mt-1 bg-[#F4F7FC] border border-slate-200/70 rounded-2xl py-2.5 px-2 grid grid-cols-4 gap-1 relative z-10">
            <div className="flex flex-col items-center text-center gap-1">
              <Truck size={18} className="text-[#0052CC]" />
              <span className="text-[9.5px] font-bold text-slate-700 leading-tight">Parcel<br />Delivery</span>
            </div>
            <div className="flex flex-col items-center text-center gap-1 border-l border-slate-200/70">
              <Package size={18} className="text-[#EA580C]" />
              <span className="text-[9.5px] font-bold text-slate-700 leading-tight">Intercity<br />Shipping</span>
            </div>
            <div className="flex flex-col items-center text-center gap-1 border-l border-slate-200/70">
              <Building2 size={18} className="text-[#0052CC]" />
              <span className="text-[9.5px] font-bold text-slate-700 leading-tight">Hub &amp;<br />Warehousing</span>
            </div>
            <div className="flex flex-col items-center text-center gap-1 border-l border-slate-200/70">
              <MapPin size={18} className="text-[#DC2626]" />
              <span className="text-[9.5px] font-bold text-slate-700 leading-tight">Real-time<br />Tracking</span>
            </div>
          </div>

          {/* Main Login Card */}
          <div className="mx-4 mt-3">
            {customerLoginCard}
          </div>

          {/* Bottom Footer */}
          <div className="mt-auto pt-3 flex flex-col items-center relative overflow-hidden">
            <div className="flex items-center justify-center gap-3 text-[11px] font-medium text-slate-600 relative z-10 mb-1">
              <button
                type="button"
                onClick={() => navigate('/terms')}
                className="flex items-center gap-1 hover:text-slate-900 cursor-pointer"
              >
                <Shield size={13} className="text-slate-500" />
                <span>Terms &amp; Conditions</span>
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => navigate('/privacy')}
                className="flex items-center gap-1 hover:text-slate-900 cursor-pointer"
              >
                <Lock size={13} className="text-slate-500" />
                <span>Privacy Policy</span>
              </button>
            </div>
            <img
              src="/images/customer_footer_skyline.jpg"
              alt=""
              className="w-full h-auto block select-none pointer-events-none"
            />
          </div>
        </div>
      </div>
    );

    if (isPortApp) {
      return mobileCustomerView;
    }

    return (
      <>
        {mobileCustomerView}

        {/* Full-Screen Desktop Website View */}
        <div className="hidden md:flex min-h-screen w-full flex-col justify-between bg-gradient-to-br from-slate-50 via-white to-blue-50/40 font-sans antialiased text-slate-900">
          {/* Desktop Top Navbar */}
          <header className="w-full bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-8 py-3.5 flex items-center justify-between sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <img src={ZYPERGO_LOGO} alt="ZyperGo" loading="eager" decoding="sync" className="h-9 object-contain" />
              <span className="h-5 w-px bg-slate-200" />
              <span className="text-xs font-semibold text-slate-500 tracking-wide">Moving Beyond Boundaries</span>
            </div>
            <div className="flex items-center gap-3">
              {!shouldHideSwitchRole && (
                <button
                  type="button"
                  onClick={handleSwitchRole}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Compass size={14} className="text-slate-500" />
                  <span>Switch Portal</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/support')}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                <Headphones size={14} className="text-slate-500" />
                <span>Help &amp; Support</span>
              </button>
            </div>
          </header>

          {/* Desktop Main Content */}
          <main className="flex-1 flex items-center justify-center px-8 py-10">
            <div className="max-w-6xl w-full grid grid-cols-12 gap-10 items-center">
              {/* Left Hero Column */}
              <div className="col-span-7 space-y-6">
                <div>
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-[#0052CC] text-xs font-bold mb-4">
                    <span className="w-2 h-2 rounded-full bg-[#0052CC]" />
                    ZyperGo Customer Portal
                  </span>
                  <h1 className="text-5xl leading-[1.08] font-black text-[#0B2253] tracking-tight">
                    Deliver Anything,<br />Anywhere.
                  </h1>
                  <svg className="w-44 h-3 mt-1.5" viewBox="0 0 120 10" fill="none">
                    <path d="M2 7.5C35 2 85 1.5 118 5.5" stroke="#FF8A00" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  <p className="text-base text-slate-600 font-medium mt-3 max-w-lg">
                    Book pickups, send parcels across cities, and track every delivery live with ease.
                  </p>
                </div>

                <div className="rounded-2xl overflow-hidden border border-slate-200/80 shadow-md bg-white max-w-lg">
                  <img
                    src="/images/customer_login_hero.jpg"
                    alt="ZyperGo Delivery"
                    className="w-full h-52 object-cover object-right"
                  />
                </div>

                <div className="grid grid-cols-4 gap-3 max-w-lg">
                  <div className="bg-white border border-slate-200/80 rounded-xl p-3 flex flex-col items-center text-center gap-1.5 shadow-xs">
                    <Truck size={18} className="text-[#0052CC]" />
                    <span className="text-[11px] font-bold text-slate-700 leading-tight">Parcel Delivery</span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-xl p-3 flex flex-col items-center text-center gap-1.5 shadow-xs">
                    <Package size={18} className="text-[#EA580C]" />
                    <span className="text-[11px] font-bold text-slate-700 leading-tight">Intercity Shipping</span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-xl p-3 flex flex-col items-center text-center gap-1.5 shadow-xs">
                    <Building2 size={18} className="text-[#0052CC]" />
                    <span className="text-[11px] font-bold text-slate-700 leading-tight">Hub &amp; Warehousing</span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-xl p-3 flex flex-col items-center text-center gap-1.5 shadow-xs">
                    <MapPin size={18} className="text-[#DC2626]" />
                    <span className="text-[11px] font-bold text-slate-700 leading-tight">Real-time Tracking</span>
                  </div>
                </div>
              </div>

              {/* Right Login Card */}
              <div className="col-span-5">
                {customerLoginCard}
              </div>
            </div>
          </main>

          {/* Desktop Footer */}
          <footer className="w-full border-t border-slate-200/70 bg-white/80 py-4 px-8 flex items-center justify-between text-xs text-slate-500">
            <span>© {new Date().getFullYear()} ZyperGo Logistics. All rights reserved.</span>
            <div className="flex items-center gap-4 font-medium">
              <button type="button" onClick={() => navigate('/terms')} className="hover:text-slate-900 cursor-pointer flex items-center gap-1">
                <Shield size={13} /> Terms &amp; Conditions
              </button>
              <button type="button" onClick={() => navigate('/privacy')} className="hover:text-slate-900 cursor-pointer flex items-center gap-1">
                <Lock size={13} /> Privacy Policy
              </button>
            </div>
          </footer>
        </div>
      </>
    );
  }

  return (
    <div className="w-full min-h-full flex justify-center font-sans antialiased text-slate-900">
      {/* Mobile-first Constrained App Container */}
      <div className="w-full max-w-md bg-white relative flex flex-col pt-3 pb-16 px-5">

        {/* Top Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2" />
          <div className="flex items-center gap-2">
            {!shouldHideSwitchRole && window.location.port !== '8081' && window.location.port !== '8082' && (
              <button
                type="button"
                onClick={handleSwitchRole}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors shadow-xs text-xs font-bold"
                title="Select another portal or role"
              >
                <Compass size={14} className="text-slate-500" />
                <span>Switch Role</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/support')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
            >
              <Headphones size={15} className="text-slate-600" />
              <span className="text-xs font-bold">Help</span>
            </button>
          </div>
        </div>

        {/* Role Dedicated Header & Hero Section */}
        <div className="mb-4">
          {/* Prominent Role Identification Badge */}
          <div className="flex items-center justify-between mb-2">
            <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-black tracking-wide ${currentConfig.badgeColor}`}>
              <span className={`w-2 h-2 rounded-full ${currentConfig.dotColor} animate-pulse`} />
              <span>{currentConfig.badgeText}</span>
            </div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Dedicated Portal
            </span>
          </div>

          {role === 'Rider' ? (
            /* Clean Premium Logistics Hero Banner for Captain App */
            <div className="w-full rounded-2xl overflow-hidden border border-slate-200/90 shadow-sm bg-slate-900 mt-2 aspect-[16/9] flex items-center justify-center">
              <img
                src="/images/captain_logistics_hero.png"
                alt="ZyperGo Captain Logistics"
                className="w-full h-full object-cover object-center"
              />
            </div>
          ) : role === 'Customer' ? (
            /* Clean Customer Delivery Hero Banner for Customer App */
            <div className="w-full rounded-2xl overflow-hidden border border-slate-200/90 shadow-sm bg-slate-900 mt-2 aspect-[16/9] flex items-center justify-center">
              <img
                src="/images/customer_logistics_hero.png"
                alt="ZyperGo Customer Express Delivery"
                className="w-full h-full object-cover object-center"
              />
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-black text-slate-900 leading-tight">
                {currentConfig.titleHighlight}<br />
                <span style={{ color: currentConfig.themeColor }}>{currentConfig.titleSuffix}</span>
              </h1>
              <p className="text-slate-500 text-[11px] font-semibold mt-1 mb-3">
                {currentConfig.subtitle}
              </p>

              {/* Badges + Fleet Illustration Side-by-Side */}
              <div className="flex items-center gap-2.5">
                {/* Left 3 Badges Column tailored to Role */}
                <div className="flex flex-col gap-2 w-[44%] shrink-0">
                  {currentConfig.badges.map((b, idx) => {
                    const IconComponent = b.icon;
                    return (
                      <div key={idx} className={`p-2 border rounded-xl flex flex-col items-center text-center ${b.bg}`}>
                        <IconComponent size={15} className={`${b.text} mb-0.5`} />
                        <span className="text-[10px] font-black text-slate-800 leading-tight">{b.title}</span>
                        <span className="text-[8px] font-medium text-slate-500 mt-0.5">{b.subtitle}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Right Clear 3D Fleet Illustration */}
                <div className="flex-1 h-[190px] rounded-2xl overflow-hidden bg-gradient-to-b from-slate-50/50 to-white flex items-center justify-center p-0.5 border border-slate-100">
                  <img
                    src="/images/fleet_hero.jpg"
                    alt="ZyperGo Fleet"
                    className="w-full h-full object-contain object-center drop-shadow-xs"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Main Auth Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 mt-2">

          {forgotSuccess && (
            <div className="bg-emerald-50 text-emerald-700 p-3 rounded-xl text-xs font-bold text-center mb-3 border border-emerald-200 animate-in fade-in">
              {forgotSuccess}
            </div>
          )}

          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-xl text-xs font-bold text-center mb-3 border border-red-200 animate-in fade-in flex flex-col items-center">
              <p>{error}</p>
              {notRegisteredError && (
                <button
                  type="button"
                  onClick={() => navigate(signupUrl)}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF6B00] text-white text-xs font-black shadow-xs hover:bg-[#e05e00] transition-colors cursor-pointer"
                >
                  <span>Sign Up Now</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>
          )}

          {step === 'input' ? (
            <div>
              {isAdminPortal && (
                <div className="flex bg-slate-100 p-1 rounded-xl mb-4">
                  <button
                    type="button"
                    onClick={() => { setLoginMethod('password'); setError(''); }}
                    className={`flex-1 py-2 rounded-lg text-xs font-black transition-all cursor-pointer ${
                      loginMethod === 'password' ? currentConfig.activeTabClass : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    Mobile &amp; Password
                  </button>
                  <button
                    type="button"
                    onClick={() => { setLoginMethod('otp'); setError(''); }}
                    className={`flex-1 py-2 rounded-lg text-xs font-black transition-all cursor-pointer ${
                      loginMethod === 'otp' ? currentConfig.activeTabClass : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    OTP Login
                  </button>
                </div>
              )}

              {isAdminPortal && loginMethod === 'password' ? (
                <form onSubmit={handlePasswordAuth} className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1.5">
                      Authorized Mobile Number or Email
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                      <input
                        type="text"
                        value={identifier}
                        onChange={(e) => { setIdentifier(e.target.value); setForgotSuccess(''); }}
                        placeholder="Enter 10-digit mobile or email"
                        className={`w-full pl-10 pr-3.5 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white ${currentConfig.focusRingClass} outline-none font-semibold text-xs text-slate-900 transition-all`}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotPhone(identifier.trim());
                          setForgotStep('phone');
                          setForgotSuccess('');
                          setError('');
                          setStep('forgot_password');
                        }}
                        className="text-[11px] font-black text-[#FF6B00] hover:underline cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className={`w-full pl-10 pr-10 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white ${currentConfig.focusRingClass} outline-none font-semibold text-xs text-slate-900 transition-all`}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || identifier.length < 4 || !password}
                    className={`w-full font-black py-3.5 px-4 rounded-xl shadow-md active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm cursor-pointer ${currentConfig.btnClass}`}
                  >
                    {loading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Signing In...</span>
                      </>
                    ) : (
                      <>
                        <span>SIGN IN</span>
                        <ArrowRight size={17} strokeWidth={2.5} />
                      </>
                    )}
                  </button>
                </form>
              ) : (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1.5">
                    Mobile Number or Email
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Enter email or phone number"
                      className={`w-full pl-10 pr-3.5 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white ${currentConfig.focusRingClass} outline-none font-semibold text-xs text-slate-900 transition-all`}
                      required
                    />
                  </div>
                </div>

                {/* Send OTP Button */}
                <button
                  type="submit"
                  disabled={otpLoading || googleLoading || identifier.length < 4}
                  className={`w-full font-black py-3.5 px-4 rounded-xl shadow-md active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm ${currentConfig.btnClass}`}
                >
                  {otpLoading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Sending OTP...</span>
                    </>
                  ) : (
                    <>
                      <span>SEND OTP</span>
                      <ArrowRight size={17} strokeWidth={2.5} />
                    </>
                  )}
                </button>
              </form>
              )}

              {/* Social Login Divider */}
              <div className="mt-5">
                <div className="relative flex items-center justify-center">
                  <div className="w-full border-t border-slate-200"></div>
                  <span className="bg-white px-3 text-[11px] font-semibold text-slate-400 absolute">or continue with</span>
                </div>

                <div className="mt-4">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={googleLoading || otpLoading}
                    className="flex items-center justify-center gap-2.5 w-full py-3 px-4 border border-slate-200 rounded-xl hover:bg-slate-50 transition-all bg-white shadow-xs font-bold text-xs text-slate-800 active:scale-[0.98] disabled:opacity-60"
                  >
                    {googleLoading ? (
                      <>
                        <Loader2 size={16} className="animate-spin text-slate-600" />
                        <span>Signing in with Google...</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                        </svg>
                        <span>Sign in with Google</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Bottom Sign Up Link / Button as requested */}
              <div className="mt-5 pt-3.5 border-t border-slate-100 text-center">
                <p className="text-xs text-slate-500 font-semibold">
                  {role === 'Customer'
                    ? "Don't have a Customer account?"
                    : role === 'Rider'
                      ? "New to ZyperGo Fleet?"
                      : role === 'HubManager' || isPrefixHub
                        ? "Need Hub Manager Access?"
                        : "Don't have an account?"}
                </p>
                <button
                  type="button"
                  onClick={() => navigate(signupUrl)}
                  className="mt-2 inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-900 text-xs font-black transition-all active:scale-[0.98] shadow-xs cursor-pointer"
                >
                  <UserPlus size={15} className={role === 'HubManager' || isPrefixHub ? 'text-[#EA580C]' : isHelperLogin ? 'text-[#006D77]' : 'text-[#FF6B00]'} />
                  <span>
                    {role === 'Customer'
                      ? 'New Customer Sign Up'
                      : role === 'Rider'
                        ? (isHelperLogin ? 'Register as New Helper (Sign Up)' : 'Apply as New Captain (Sign Up)')
                        : role === 'HubManager' || isPrefixHub
                          ? 'Register as New Hub Manager'
                          : 'Create New Account'}
                  </span>
                  <ArrowRight size={14} className="text-slate-400" />
                </button>
                {role === 'Rider' && (
                  <button
                    type="button"
                    onClick={() => navigate(`${loginBasePath}?mode=${isHelperLogin ? 'captain' : 'helper'}`)}
                    className="mt-2.5 text-[11px] font-bold text-[#0052CC] hover:underline cursor-pointer"
                  >
                    {isHelperLogin ? 'Are you a Captain? Login as Captain instead →' : 'Are you a Helper? Login as Helper instead →'}
                  </button>
                )}
              </div>

            </div>
          ) : step === 'otp' ? (
            <form onSubmit={handleVerifyOtp} className="space-y-4 animate-in fade-in">
              <div className="text-center">
                <p className="text-xs font-bold text-slate-700">Enter OTP sent to</p>
                <p className="text-xs font-black mt-0.5" style={{ color: currentConfig.themeColor }}>{identifier}</p>
                <div className="mt-1">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${currentConfig.badgeColor}`}>
                    {currentConfig.badgeText} Verification
                  </span>
                </div>
              </div>

              <div>
                {resendSuccess && (
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-2.5 text-xs font-bold text-center mb-3 animate-in fade-in flex items-center justify-center gap-1.5">
                    <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0" />
                    <span>{resendSuccess}</span>
                  </div>
                )}

                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-2 text-center">
                  Enter 4-Digit SMS / Email OTP
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input
                    type="text"
                    maxLength="4"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    className={`w-full text-center py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white ${currentConfig.focusRingClass} outline-none font-mono font-bold text-xl tracking-widest text-slate-900 transition-all`}
                    required
                  />
                </div>
                <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('input');
                      setError('');
                      setResendSuccess('');
                    }}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 py-1.5 px-2 rounded-lg hover:bg-slate-100 transition-all cursor-pointer"
                  >
                    ← Change details
                  </button>
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={resending || cooldown > 0}
                    className={`text-xs font-bold py-1.5 px-3 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${cooldown > 0 || resending
                        ? 'text-slate-400 bg-slate-100 cursor-not-allowed opacity-70'
                        : 'text-amber-700 bg-amber-50 border border-amber-200/80 hover:bg-amber-100 active:scale-95'
                      }`}
                  >
                    {resending ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : cooldown > 0 ? (
                      <span>Resend in {cooldown}s</span>
                    ) : (
                      <>
                        <RefreshCw size={13} />
                        <span>Resend OTP</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={verifyLoading || otp.length !== 4}
                className={`w-full font-black py-3 rounded-xl shadow-md active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 text-sm transition-all ${currentConfig.btnClass}`}
              >
                {verifyLoading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <span>Verify & Access {currentConfig.portalName}</span>
                    <ShieldCheck size={18} />
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-4 animate-in fade-in">
              <div className="text-center">
                <h3 className="text-sm font-black text-slate-900">
                  {forgotStep === 'phone' ? 'Reset Password via OTP' : forgotStep === 'otp' ? 'Verify OTP' : 'Create New Password'}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {forgotStep === 'phone'
                    ? `Enter your authorized mobile number or email for ${currentConfig.portalName}`
                    : forgotStep === 'otp'
                    ? `Enter the 4-digit OTP sent to ${forgotPhone}`
                    : 'Create and confirm your new password'}
                </p>
              </div>

              {forgotStep === 'phone' && (
                <form onSubmit={handleForgotSendOtp} className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      Mobile Number or Email
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                      <input
                        type="text"
                        value={forgotPhone}
                        onChange={(e) => setForgotPhone(e.target.value)}
                        placeholder="Enter 10-digit mobile or email"
                        className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white ${currentConfig.focusRingClass} outline-none font-semibold text-xs text-slate-900 transition-all`}
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading || forgotPhone.trim().length < 5}
                    className={`w-full font-black py-3 rounded-xl shadow-md active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 text-sm transition-all cursor-pointer ${currentConfig.btnClass}`}
                  >
                    {loading ? 'Sending OTP...' : 'Send OTP'}
                    <ArrowRight size={17} />
                  </button>
                </form>
              )}

              {forgotStep === 'otp' && (
                <form onSubmit={handleForgotVerifyOtp} className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      4-Digit OTP
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={4}
                      value={forgotOtp}
                      onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="----"
                      className={`w-full text-center text-2xl tracking-[0.75em] font-black py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white ${currentConfig.focusRingClass} outline-none text-slate-900 transition-all`}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading || forgotOtp.length < 4}
                    className={`w-full font-black py-3 rounded-xl shadow-md active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 text-sm transition-all cursor-pointer ${currentConfig.btnClass}`}
                  >
                    {loading ? 'Verifying...' : 'Verify OTP'}
                    <ShieldCheck size={17} />
                  </button>
                </form>
              )}

              {forgotStep === 'new_password' && (
                <form onSubmit={handleForgotResetPassword} className="space-y-3.5">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      Create New Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className={`w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white ${currentConfig.focusRingClass} outline-none font-semibold text-xs text-slate-900 transition-all`}
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className={`w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white ${currentConfig.focusRingClass} outline-none font-semibold text-xs text-slate-900 transition-all`}
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading || newPassword.length < 6 || newPassword !== confirmNewPassword}
                    className={`w-full font-black py-3 rounded-xl shadow-md active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 text-sm transition-all cursor-pointer ${currentConfig.btnClass}`}
                  >
                    {loading ? 'Saving...' : 'Save Password & Continue'}
                    <CheckCircle2 size={17} />
                  </button>
                </form>
              )}

              <div className="text-center mt-2">
                <button
                  type="button"
                  onClick={() => { setStep('input'); setForgotStep('phone'); setError(''); }}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Back to Login
                </button>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
