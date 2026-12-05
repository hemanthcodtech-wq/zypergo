import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Phone, KeyRound, ArrowRight, Lock, Eye, EyeOff, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../../api';
import { ZYPERGO_LOGO } from '../../assets/logoDataUri';

export default function AdminLoginScreen({ onLoginSuccess }) {
  const navigate = useNavigate();
  const [method, setMethod] = useState('password'); // 'otp' or 'password'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('input'); // 'input', 'otp', or 'forgot'
  const [forgotStep, setForgotStep] = useState('input'); // 'input', 'otp', or 'new_password'
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotResetToken, setForgotResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isEmail = identifier.includes('@');

  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (identifier.trim().length < 5) {
      setError('Please enter a valid Admin Email or Mobile Number');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      const payload = { role: 'SuperAdmin' };
      if (isEmail) payload.email = identifier.trim();
      else payload.phone = identifier.trim();

      await api.post('/auth/send-otp', payload);
      setStep('otp');
      setSuccessMsg(`OTP sent successfully to ${identifier}`);
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Failed to send OTP. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otp.trim().length < 4) {
      setError('Please enter the verification code');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const payload = { role: 'SuperAdmin', otp: otp.trim() };
      if (isEmail) payload.email = identifier.trim();
      else payload.phone = identifier.trim();

      const res = await api.post('/auth/verify-otp', payload);
      const data = res.data;

      localStorage.setItem('zypergo_token', data.token);
      localStorage.setItem('zypergo_user', JSON.stringify(data.data));

      if (onLoginSuccess) {
        onLoginSuccess(data.data);
      } else {
        navigate('/admin', { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Invalid or expired OTP');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    if (identifier.trim().length < 4 || !password) {
      setError('Please enter both Admin Email/Phone and Password');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const payload = { identifier: identifier.trim(), password, role: 'SuperAdmin' };
      const res = await api.post('/auth/login-password', payload);
      const data = res.data;

      localStorage.setItem('zypergo_token', data.token);
      localStorage.setItem('zypergo_user', JSON.stringify(data.data));

      if (onLoginSuccess) {
        onLoginSuccess(data.data);
      } else {
        navigate('/admin', { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Invalid Admin credentials');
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
      await api.post('/auth/forgot-password-otp', { identifier: isMail ? raw : clean, role: 'SuperAdmin' });
      setForgotOtp('');
      setForgotStep('otp');
      setSuccessMsg(`OTP sent to ${isMail ? raw : '+91 ' + clean}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send OTP for password reset.');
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
        role: 'SuperAdmin'
      });
      if (res.data?.success && res.data?.resetToken) {
        setForgotResetToken(res.data.resetToken);
        setNewPassword('');
        setConfirmNewPassword('');
        setForgotStep('new_password');
        setSuccessMsg('OTP verified. Please create and confirm your new password.');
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
        role: 'SuperAdmin'
      });
      if (res.data?.success) {
        setIdentifier(isMail ? raw : clean);
        setPassword('');
        setStep('input');
        setMethod('password');
        setForgotStep('input');
        setSuccessMsg('Password updated successfully! Please sign in with your new password.');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] flex flex-col justify-center items-center p-4 selection:bg-purple-500 selection:text-white font-sans relative overflow-hidden">
      {/* Subtle modern background glow */}
      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-purple-600/15 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-blue-600/15 rounded-full blur-[120px] pointer-events-none" />

      {/* Main Admin Card */}
      <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 backdrop-blur-xl rounded-3xl p-8 shadow-2xl relative z-10">
        
        {/* Header with Logo */}
        <div className="flex flex-col items-center text-center mb-8">
          <img src={ZYPERGO_LOGO} alt="ZyperGo" loading="eager" decoding="sync" className="h-10 w-auto object-contain mb-4" />
          
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xs font-bold mb-3">
            <ShieldCheck size={14} className="text-purple-400" />
            <span>Admin Portal</span>
          </div>

          <h1 className="text-2xl font-black text-white tracking-tight">Admin Portal Login</h1>
          <p className="text-slate-400 text-xs mt-1">Authorized personnel only • Secure Control Center</p>
        </div>

        {/* Error / Success Notifications */}
        {error && (
          <div className="mb-6 p-3.5 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-start gap-2.5 text-red-400 text-xs font-medium animate-in fade-in">
            <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-6 p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-start gap-2.5 text-emerald-400 text-xs font-medium animate-in fade-in">
            <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Tab switch between OTP & Password */}
        {step !== 'forgot' && (
          <div className="flex bg-slate-800/80 p-1 rounded-xl mb-6 border border-slate-700/60">
            <button
              type="button"
              onClick={() => { setMethod('otp'); setStep('input'); setError(''); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                method === 'otp' ? 'bg-purple-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              OTP Login
            </button>
            <button
              type="button"
              onClick={() => { setMethod('password'); setStep('input'); setError(''); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                method === 'password' ? 'bg-purple-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              Password Login
            </button>
          </div>
        )}

        {/* Forgot Password Flow (Mobile/Email OTP -> Verify -> Create & Confirm Password) */}
        {step === 'forgot' && (
          <div className="space-y-4 animate-in fade-in">
            <div className="text-center pb-1">
              <h2 className="text-base font-black text-white">
                {forgotStep === 'input' ? 'Reset Admin Password' : forgotStep === 'otp' ? 'Verify OTP' : 'Create New Password'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {forgotStep === 'input'
                  ? 'Enter authorized mobile (8977761685) or email (zypergo2026@gmail.com)'
                  : forgotStep === 'otp'
                  ? `Enter the 4-digit OTP sent to ${forgotIdentifier}`
                  : 'Create and confirm your new SuperAdmin password'}
              </p>
            </div>

            {forgotStep === 'input' && (
              <form onSubmit={handleForgotSendOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                    Mobile Number or Email
                  </label>
                  <div className="relative">
                    <Phone size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={forgotIdentifier}
                      onChange={(e) => setForgotIdentifier(e.target.value)}
                      placeholder="8977761685 or zypergo2026@gmail.com"
                      className="w-full bg-slate-800/70 border border-slate-700 rounded-xl py-3 pl-11 pr-4 text-white text-sm outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 font-medium placeholder:text-slate-500 transition-all"
                      required
                      autoFocus
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-3.5 px-4 rounded-xl text-sm transition-all shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Sending OTP...' : (
                    <>
                      <span>Send OTP</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>
            )}

            {forgotStep === 'otp' && (
              <form onSubmit={handleForgotVerifyOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 text-center">
                    4-Digit Verification OTP
                  </label>
                  <div className="relative">
                    <KeyRound size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      maxLength={6}
                      value={forgotOtp}
                      onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••"
                      className="w-full bg-slate-800/70 border border-slate-700 rounded-xl py-3 pl-11 pr-4 text-center text-white text-lg tracking-widest font-mono font-bold outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition-all"
                      required
                      autoFocus
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading || forgotOtp.length < 4}
                  className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-3.5 px-4 rounded-xl text-sm transition-all shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Verifying...' : 'Verify OTP'}
                </button>
              </form>
            )}

            {forgotStep === 'new_password' && (
              <form onSubmit={handleForgotResetPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                    Create New Password
                  </label>
                  <div className="relative">
                    <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full bg-slate-800/70 border border-slate-700 rounded-xl py-3 pl-11 pr-11 text-white text-sm outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 font-medium placeholder:text-slate-500 transition-all"
                      required
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full bg-slate-800/70 border border-slate-700 rounded-xl py-3 pl-11 pr-11 text-white text-sm outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 font-medium placeholder:text-slate-500 transition-all"
                      required
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading || newPassword.length < 6 || newPassword !== confirmNewPassword}
                  className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-3.5 px-4 rounded-xl text-sm transition-all shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Updating Password...' : 'Save Password & Login'}
                </button>
              </form>
            )}

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => { setStep('input'); setForgotStep('input'); setError(''); setSuccessMsg(''); }}
                className="text-xs text-slate-400 hover:text-white font-semibold cursor-pointer"
              >
                ← Back to Admin Login
              </button>
            </div>
          </div>
        )}

        {/* Method 1: OTP Login Form */}
        {step !== 'forgot' && method === 'otp' && (
          <>
            {step === 'input' ? (
              <form onSubmit={handleSendOtp} className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                    Email or Mobile Number
                  </label>
                  <div className="relative">
                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">
                      {isEmail ? <Mail size={18} /> : <Phone size={18} />}
                    </div>
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="admin@zypergo.com or mobile"
                      className="w-full bg-slate-800/70 border border-slate-700 rounded-xl py-3 pl-11 pr-4 text-white text-sm outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 font-medium placeholder:text-slate-500 transition-all"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-purple-600 hover:bg-purple-500 active:scale-[0.99] text-white font-bold py-3.5 px-4 rounded-xl text-sm transition-all shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading ? 'Sending OTP...' : (
                    <>
                      <span>Send OTP</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-5 animate-in fade-in">
                <div className="text-center pb-1">
                  <p className="text-xs text-slate-400">
                    Enter the code sent to <span className="font-bold text-white">{identifier}</span>
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 text-center">
                    Enter Verification OTP
                  </label>
                  <div className="relative">
                    <KeyRound size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••"
                      className="w-full bg-slate-800/70 border border-slate-700 rounded-xl py-3 pl-11 pr-4 text-center text-white text-lg tracking-widest font-mono font-bold outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition-all"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || otp.length < 4}
                  className="w-full bg-purple-600 hover:bg-purple-500 active:scale-[0.99] text-white font-bold py-3.5 px-4 rounded-xl text-sm transition-all shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading ? 'Verifying...' : 'Verify & Access Admin Portal'}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => { setStep('input'); setOtp(''); }}
                    className="text-slate-400 hover:text-white transition-colors"
                  >
                    Change Number / Email
                  </button>
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    className="text-purple-400 hover:underline font-bold"
                  >
                    Resend OTP
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {/* Method 2: Password Login Form */}
        {step !== 'forgot' && method === 'password' && (
          <form onSubmit={handlePasswordLogin} className="space-y-4 animate-in fade-in">
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                Admin Mobile Number or Email
              </label>
              <div className="relative">
                <Mail size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="8977761685 or zypergo2026@gmail.com"
                  className="w-full bg-slate-800/70 border border-slate-700 rounded-xl py-3 pl-11 pr-4 text-white text-sm outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 font-medium placeholder:text-slate-500 transition-all"
                  required
                  autoFocus
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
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
                  className="text-xs font-bold text-purple-400 hover:text-purple-300 hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-800/70 border border-slate-700 rounded-xl py-3 pl-11 pr-11 text-white text-sm outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 font-medium placeholder:text-slate-500 transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-purple-600 hover:bg-purple-500 active:scale-[0.99] text-white font-bold py-3.5 px-4 rounded-xl text-sm transition-all shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
            >
              {loading ? 'Authenticating...' : 'Sign In to Control Center'}
            </button>
          </form>
        )}

        {/* Security Footer */}
        <div className="mt-8 pt-4 border-t border-slate-800/80 text-center text-[11px] text-slate-500 flex items-center justify-center gap-2">
          <Lock size={12} className="text-slate-600" />
          <span>256-Bit SSL Encrypted Admin Session</span>
        </div>

      </div>
    </div>
  );
}
