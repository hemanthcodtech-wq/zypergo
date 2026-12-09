import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  ScanLine,
  Boxes,
  Truck,
  ShieldCheck,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft
} from 'lucide-react';
import api from '../../api';
import { ZYPERGO_LOGO } from '../../assets/logoDataUri';

export default function HubLoginScreen({ onLoginSuccess }) {
  const navigate = useNavigate();
  const [method, setMethod] = useState('otp'); // 'otp' | 'password'
  const [step, setStep] = useState('input'); // 'input' | 'otp' | 'forgot'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot Password via OTP State
  const [forgotStep, setForgotStep] = useState('input'); // 'input' | 'otp' | 'new_password'
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotResetToken, setForgotResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isEmail = identifier.includes('@');

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setInterval(() => setCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const completeLogin = (data) => {
    localStorage.setItem('zypergo_token', data.token);
    localStorage.setItem('zypergo_user', JSON.stringify(data.data));
    if (onLoginSuccess) {
      onLoginSuccess(data.data);
    } else {
      navigate('/hub/dashboard', { replace: true });
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    const trimmed = identifier.trim();
    const cleanPhone = !isEmail ? trimmed.replace(/\D/g, '').slice(-10) : '';
    if (!isEmail && cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit mobile number or email address.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMsg('');
    try {
      const payload = { role: 'HubManager' };
      if (isEmail) payload.email = trimmed;
      else payload.phone = cleanPhone;

      await api.post('/auth/send-otp', payload);
      setOtp('');
      setStep('otp');
      setCooldown(30);
      setSuccessMsg(`4-digit OTP sent to ${isEmail ? trimmed : `+91 ${cleanPhone}`}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Hub Manager account not found. Please check your mobile number or email.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otp.trim().length < 4) {
      setError('Please enter the 4-digit OTP.');
      return;
    }
    const trimmed = identifier.trim();
    const cleanPhone = !isEmail ? trimmed.replace(/\D/g, '').slice(-10) : '';

    setLoading(true);
    setError('');
    try {
      const payload = { role: 'HubManager', otp: otp.trim() };
      if (isEmail) payload.email = trimmed;
      else payload.phone = cleanPhone;

      const res = await api.post('/auth/verify-otp', payload);
      completeLogin(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    if (identifier.trim().length < 4 || !password) {
      setError('Please enter your registered mobile number/email and password.');
      return;
    }
    setLoading(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.post('/auth/login-password', {
        identifier: identifier.trim(),
        password,
        role: 'HubManager'
      });
      completeLogin(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid Hub Manager credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSendOtp = async (e) => {
    e.preventDefault();
    const raw = forgotIdentifier.trim();
    const isMail = raw.includes('@');
    const clean = !isMail ? raw.replace(/\D/g, '').slice(-10) : '';
    if (!isMail && clean.length !== 10) {
      setError('Please enter a valid 10-digit mobile number or email address.');
      return;
    }
    setLoading(true);
    setError('');
    setSuccessMsg('');
    try {
      await api.post('/auth/forgot-password-otp', {
        identifier: isMail ? raw : clean,
        role: 'HubManager'
      });
      setForgotOtp('');
      setForgotStep('otp');
      setSuccessMsg(`Reset OTP sent to ${isMail ? raw : `+91 ${clean}`}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send reset OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotVerifyOtp = async (e) => {
    e.preventDefault();
    const raw = forgotIdentifier.trim();
    const isMail = raw.includes('@');
    const clean = !isMail ? raw.replace(/\D/g, '').slice(-10) : '';
    if (forgotOtp.trim().length < 4) {
      setError('Please enter the 4-digit OTP.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/verify-forgot-otp', {
        identifier: isMail ? raw : clean,
        otp: forgotOtp.trim(),
        role: 'HubManager'
      });
      if (res.data?.success && res.data?.resetToken) {
        setForgotResetToken(res.data.resetToken);
        setNewPassword('');
        setConfirmNewPassword('');
        setForgotStep('new_password');
        setSuccessMsg('OTP verified. Create and confirm your new password.');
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
      setError('Passwords do not match.');
      return;
    }
    const raw = forgotIdentifier.trim();
    const isMail = raw.includes('@');
    const clean = !isMail ? raw.replace(/\D/g, '').slice(-10) : '';
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/reset-password-otp', {
        identifier: isMail ? raw : clean,
        resetToken: forgotResetToken,
        password: newPassword,
        role: 'HubManager'
      });
      if (res.data?.success) {
        setIdentifier(isMail ? raw : clean);
        setPassword('');
        setStep('input');
        setMethod('password');
        setForgotStep('input');
        setSuccessMsg('Password updated successfully! Sign in with your new password.');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  const signupPath = window.location.pathname.startsWith('/hub') ? '/hub/signup' : '/signup';

  return (
    <div className="min-h-screen w-full bg-slate-950 text-white flex flex-col lg:flex-row font-sans antialiased">
      {/* Left Desktop Hero / Operations Overview */}
      <div className="lg:w-[54%] xl:w-[56%] relative overflow-hidden bg-gradient-to-br from-[#0B172A] via-[#0F2744] to-[#004A53] p-6 sm:p-10 lg:p-14 flex flex-col justify-between">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-teal-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-orange-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3 bg-white/95 px-3.5 py-2 rounded-2xl shadow-lg">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              title="Back to Home"
            >
              <ArrowLeft size={14} />
              <span>Back</span>
            </button>
            <img src={ZYPERGO_LOGO} alt="ZyperGo" loading="eager" decoding="sync" className="h-7 w-auto object-contain" />
            <span className="h-4 w-px bg-slate-300" />
            <span className="text-xs font-black tracking-wide text-[#006D77] uppercase">Hub Operations</span>
          </div>
        </div>

        {/* Center Hero Content */}
        <div className="relative z-10 my-8 lg:my-0 space-y-6 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-400/15 border border-teal-300/30 text-teal-200 text-xs font-bold">
            <Building2 size={14} />
            <span>Dedicated Web Operations Console</span>
          </div>

          <div>
            <h1 className="text-3xl sm:text-4xl xl:text-5xl font-black tracking-tight leading-tight">
              ZyperGo Hub
              <span className="block text-[#FFB703] mt-1">Command Center</span>
            </h1>
            <p className="text-slate-300 text-sm sm:text-base mt-3 leading-relaxed">
              Manage parcel intake, barcode bag sorting, linehaul manifests, and live captain handovers from your hub desktop or mobile browser.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400/20 text-[#FFB703] flex items-center justify-center shrink-0">
                <ScanLine size={20} />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">Inbound &amp; Outbound Scan</h3>
                <p className="text-xs text-slate-300 mt-0.5">Instant AWB barcode check-in &amp; dispatch logs.</p>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-400/20 text-teal-300 flex items-center justify-center shrink-0">
                <Boxes size={20} />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">Smart Bag Sorting</h3>
                <p className="text-xs text-slate-300 mt-0.5">Route-wise destination bagging &amp; seal tracking.</p>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-400/20 text-blue-300 flex items-center justify-center shrink-0">
                <Truck size={20} />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">Captain Handovers</h3>
                <p className="text-xs text-slate-300 mt-0.5">Seamless pickup &amp; last-mile fleet coordination.</p>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-400/20 text-emerald-300 flex items-center justify-center shrink-0">
                <ShieldCheck size={20} />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">Verified Hub Access</h3>
                <p className="text-xs text-slate-300 mt-0.5">Sign in with registered mobile number or email.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="relative z-10 hidden lg:flex items-center justify-between text-xs text-slate-400 pt-4 border-t border-white/10">
          <span>ZyperGo Enterprise Logistics Network</span>
          <span>256-Bit Encrypted Web Portal</span>
        </div>
      </div>

      {/* Right Full-Height Login Panel */}
      <div className="flex-1 bg-slate-50 text-slate-900 flex items-center justify-center p-5 sm:p-10 lg:p-14">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-[#006D77] border border-teal-200 text-[11px] font-black uppercase tracking-wider">
              <Building2 size={13} /> Hub Manager Sign In
            </span>
            <h2 className="text-2xl font-black text-slate-900 mt-3 tracking-tight">Access Your Hub</h2>
            <p className="text-xs font-medium text-slate-500 mt-1">
              Log in using the mobile number or email assigned to your ZyperGo Hub.
            </p>
          </div>

          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-2.5 text-red-700 text-xs font-bold">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-2.5 text-emerald-700 text-xs font-bold">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {step !== 'forgot' && (
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => { setMethod('otp'); setStep('input'); setError(''); }}
                className={`flex-1 py-2.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  method === 'otp' ? 'bg-[#006D77] text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                OTP Login
              </button>
              <button
                type="button"
                onClick={() => { setMethod('password'); setStep('input'); setError(''); }}
                className={`flex-1 py-2.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  method === 'password' ? 'bg-[#006D77] text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Password Login
              </button>
            </div>
          )}

          {/* OTP Login Flow */}
          {step !== 'forgot' && method === 'otp' && (
            <>
              {step === 'input' ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1.5">
                      Registered Mobile Number or Email
                    </label>
                    <div className="relative">
                      <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                        {isEmail ? <Mail size={17} /> : <Phone size={17} />}
                      </div>
                      <input
                        type="text"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="Enter 10-digit mobile or hub email"
                        className="w-full pl-10 pr-3.5 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006D77] outline-none font-semibold text-sm text-slate-900 transition-all"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || identifier.trim().length < 4}
                    className="w-full bg-[#006D77] hover:bg-[#005a63] text-white font-black py-3.5 rounded-xl shadow-md active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm cursor-pointer"
                  >
                    {loading ? <Loader2 size={17} className="animate-spin" /> : (
                      <>
                        <span>Send Verification OTP</span>
                        <ArrowRight size={17} />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1.5 text-center">
                      Enter 4-Digit OTP
                    </label>
                    <div className="relative">
                      <KeyRound size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={6}
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                        placeholder="••••"
                        className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006D77] outline-none text-center text-xl tracking-[0.5em] font-black text-slate-900"
                        required
                        autoFocus
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || otp.length < 4}
                    className="w-full bg-[#006D77] hover:bg-[#005a63] text-white font-black py-3.5 rounded-xl shadow-md active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm cursor-pointer"
                  >
                    {loading ? <Loader2 size={17} className="animate-spin" /> : 'Verify & Open Hub Console'}
                  </button>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={() => { setStep('input'); setOtp(''); setError(''); }}
                      className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
                    >
                      Change Mobile / Email
                    </button>
                    <button
                      type="button"
                      disabled={cooldown > 0 || loading}
                      onClick={handleSendOtp}
                      className="text-[#006D77] font-black hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}

          {/* Password Login Flow */}
          {step !== 'forgot' && method === 'password' && (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1.5">
                  Registered Mobile Number or Email
                </label>
                <div className="relative">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                    {isEmail ? <Mail size={17} /> : <Phone size={17} />}
                  </div>
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Enter 10-digit mobile or hub email"
                    className="w-full pl-10 pr-3.5 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006D77] outline-none font-semibold text-sm text-slate-900 transition-all"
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
                      setForgotIdentifier(identifier.trim());
                      setForgotStep('input');
                      setError('');
                      setSuccessMsg('');
                      setStep('forgot');
                    }}
                    className="text-xs font-black text-[#006D77] hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006D77] outline-none font-semibold text-sm text-slate-900 transition-all"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#006D77] hover:bg-[#005a63] text-white font-black py-3.5 rounded-xl shadow-md active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm cursor-pointer"
              >
                {loading ? <Loader2 size={17} className="animate-spin" /> : 'Sign In to Hub Console'}
              </button>
            </form>
          )}

          {/* Forgot Password Flow */}
          {step === 'forgot' && (
            <div className="space-y-4">
              <div className="text-center">
                <h3 className="text-base font-black text-slate-900">
                  {forgotStep === 'input' ? 'Reset Hub Password' : forgotStep === 'otp' ? 'Verify Reset OTP' : 'Create New Password'}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {forgotStep === 'input'
                    ? 'Enter your registered Hub mobile number or email'
                    : forgotStep === 'otp'
                    ? `Enter the OTP sent to ${forgotIdentifier}`
                    : 'Set a strong password for your Hub account'}
                </p>
              </div>

              {forgotStep === 'input' && (
                <form onSubmit={handleForgotSendOtp} className="space-y-4">
                  <input
                    type="text"
                    value={forgotIdentifier}
                    onChange={(e) => setForgotIdentifier(e.target.value)}
                    placeholder="Enter mobile number or email"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006D77] outline-none font-semibold text-sm text-slate-900"
                    required
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-[#006D77] hover:bg-[#005a63] text-white font-black py-3 rounded-xl text-sm cursor-pointer"
                  >
                    {loading ? 'Sending...' : 'Send Reset OTP'}
                  </button>
                </form>
              )}

              {forgotStep === 'otp' && (
                <form onSubmit={handleForgotVerifyOtp} className="space-y-4">
                  <input
                    type="tel"
                    maxLength={6}
                    value={forgotOtp}
                    onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-center text-xl tracking-[0.5em] font-black outline-none focus:border-[#006D77]"
                    required
                  />
                  <button
                    type="submit"
                    disabled={loading || forgotOtp.length < 4}
                    className="w-full bg-[#006D77] hover:bg-[#005a63] text-white font-black py-3 rounded-xl text-sm cursor-pointer"
                  >
                    {loading ? 'Verifying...' : 'Verify OTP'}
                  </button>
                </form>
              )}

              {forgotStep === 'new_password' && (
                <form onSubmit={handleForgotResetPassword} className="space-y-3.5">
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Create new password (min 6 chars)"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-[#006D77]"
                    required
                  />
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-[#006D77]"
                    required
                  />
                  <button
                    type="submit"
                    disabled={loading || newPassword.length < 6 || newPassword !== confirmNewPassword}
                    className="w-full bg-[#006D77] hover:bg-[#005a63] text-white font-black py-3 rounded-xl text-sm cursor-pointer"
                  >
                    {loading ? 'Saving...' : 'Save Password & Login'}
                  </button>
                </form>
              )}

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => { setStep('input'); setForgotStep('input'); setError(''); }}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  ← Back to Hub Login
                </button>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>New Hub Manager?</span>
            <button
              type="button"
              onClick={() => navigate(signupPath)}
              className="font-black text-[#006D77] hover:underline cursor-pointer"
            >
              Register Hub Account →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
