import React, { useState, useRef } from 'react';
import { 
  User, 
  Mail, 
  Phone, 
  ArrowRight, 
  ShieldCheck, 
  FileText, 
  CheckCircle2, 
  Camera, 
  Loader2, 
  ArrowLeft, 
  Upload, 
  Truck, 
  Car, 
  Bike, 
  Edit3, 
  Image as ImageIcon,
  Plus,
  Trash2,
  Users,
  Package,
  ChevronDown,
  Check,
  KeyRound
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../../api';
import { getImageUrl } from '../../utils/imageUrl';
import { sanitizeDigits, handleNumericKeyDown } from '../../utils/inputValidation';
import { VEHICLE_IMAGES } from '../../assets/vehicleImagesDataUri';

export default function SignupScreen({ role = 'Customer', initialMode = null, onLoginSuccess }) {
  const navigate = useNavigate();
  const location = useLocation();
  const urlMode = new URLSearchParams(location.search).get('mode');
  const resolvedDefaultMode =
    initialMode === 'Helper' || (urlMode || '').toLowerCase() === 'helper' || location.pathname.includes('/helper/')
      ? 'Helper'
      : 'Captain';

  // Basic Info State
  const [partnerMode, setPartnerMode] = useState(resolvedDefaultMode);
  const [helperWorkType, setHelperWorkType] = useState('Load & Unload');
  const [captainPhone, setCaptainPhone] = useState('');
  const [helpers, setHelpers] = useState([]);
  const [uploadingHelperIdx, setUploadingHelperIdx] = useState(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpFeedback, setOtpFeedback] = useState({ type: '', text: '' });
  const [profilePhoto, setProfilePhoto] = useState('');
  const [address, setAddress] = useState('');
  const [hubName, setHubName] = useState('');
  const [referralCode, setReferralCode] = useState(() => {
    try {
      return (new URLSearchParams(window.location.search).get('ref') || '').toUpperCase();
    } catch {
      return '';
    }
  });

  // Rider Vehicle State
  const [vehicleType, setVehicleType] = useState('Scooter');
  const [customVehicleType, setCustomVehicleType] = useState('');
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [rcNumber, setRcNumber] = useState('');
  const [vehicleImageUrl, setVehicleImageUrl] = useState('');
  const [modeDropdownOpen, setModeDropdownOpen] = useState(false);

  // Rider Document State
  const [drivingLicenseUrl, setDrivingLicenseUrl] = useState('');
  const [aadhaarCardUrl, setAadhaarCardUrl] = useState('');
  const [panCardUrl, setPanCardUrl] = useState('');
  const [rcUrl, setRcUrl] = useState('');

  // Rider Bank Details State (for manual payout requests)
  const [accountHolderName, setAccountHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [upiId, setUpiId] = useState('');

  // UI Loading & Error
  const [loading, setLoading] = useState(false);
  const [uploadingField, setUploadingField] = useState(null);
  const [error, setError] = useState('');
  const [pendingSubmitted, setPendingSubmitted] = useState(false);

  // Refs for file inputs
  const photoInputRef = useRef(null);
  const vehiclePhotoInputRef = useRef(null);
  const licenseInputRef = useRef(null);
  const aadhaarInputRef = useRef(null);
  const panInputRef = useRef(null);
  const rcInputRef = useRef(null);

  const isPrefixCustomer = window.location.pathname.startsWith('/customer');
  const isPrefixRider = window.location.pathname.startsWith('/rider');
  const isPrefixHub = window.location.pathname.startsWith('/hub') || role === 'HubManager';
  const loginModeQuery = partnerMode === 'Helper' ? 'helper' : 'captain';
  const loginUrl = role === 'Rider' 
    ? `${isPrefixRider ? '/rider/login' : '/login'}?mode=${loginModeQuery}` 
    : (isPrefixHub ? '/hub/login' : (isPrefixCustomer ? '/customer/login' : '/login'));

  const handleHelperPhotoUpload = async (e, idx) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const localPreview = URL.createObjectURL(file);
    setHelpers((prev) => prev.map((h, i) => (i === idx ? { ...h, profilePhoto: localPreview } : h)));
    setUploadingHelperIdx(idx);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/upload', fd);
      if (res.data?.success && res.data?.url) {
        const resolved = getImageUrl(res.data.url);
        setHelpers((prev) => prev.map((h, i) => (i === idx ? { ...h, profilePhoto: resolved } : h)));
      }
    } catch (err) {
      console.warn('Helper photo fallback to local preview:', err.message);
    } finally {
      setUploadingHelperIdx(null);
    }
  };

  const vehicleOptions = [
    { id: 'Scooter', name: 'Scooter', capacity: 'Up to 20 kg', image: VEHICLE_IMAGES['bike.png'] },
    { id: 'Mini 3W', name: 'Mini 3W', capacity: 'Up to 90 kg', image: VEHICLE_IMAGES['miniAuto.png'] },
    { id: '3 Wheeler', name: '3 Wheeler', capacity: 'Up to 500 kg', image: VEHICLE_IMAGES['3 wheeler.png'] },
    { id: 'Tata Ace', name: 'Tata Ace', capacity: 'Up to 750 kg', image: VEHICLE_IMAGES['tataace.png'] },
    { id: 'Pickup 8ft', name: 'Pickup 8ft', capacity: 'Up to 1200 kg', image: VEHICLE_IMAGES['pickup8ft.png'] },
    { id: 'Pickup 9ft', name: 'Pickup 9ft', capacity: 'Up to 1700 kg', image: VEHICLE_IMAGES['9ft.png'] },
    { id: '14ft Truck', name: '14ft Truck', capacity: 'Up to 2500 kg', image: VEHICLE_IMAGES['14ft.png'] },
    { id: '17ft Truck', name: '17ft Truck', capacity: 'Up to 4000 kg', image: VEHICLE_IMAGES['17ft.png'] }
  ];

  const handleFileUpload = async (e, field) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingField(field);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await api.post('/upload', formData);

      if (res.data?.success && res.data?.url) {
        const resolved = res.data.url;
        if (field === 'profilePhoto') setProfilePhoto(resolved);
        if (field === 'vehicleImage') setVehicleImageUrl(resolved);
        if (field === 'drivingLicense') setDrivingLicenseUrl(resolved);
        if (field === 'aadhaarCard') setAadhaarCardUrl(resolved);
        if (field === 'panCard') setPanCardUrl(resolved);
        if (field === 'rcBook') setRcUrl(resolved);
      }
    } catch (err) {
      console.warn("Upload error:", err.message);
      setError(`Failed to upload ${field}. Please try again.`);
    } finally {
      setUploadingField(null);
    }
  };

  React.useEffect(() => {
    if (otpCooldown <= 0) return undefined;
    const t = setInterval(() => setOtpCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [otpCooldown]);

  const handleSendSignupOtp = async () => {
    const clean = sanitizeDigits(phone, 10);
    if (clean.length !== 10) {
      setOtpFeedback({ type: 'error', text: 'Please enter a valid 10-digit mobile number.' });
      return;
    }
    setOtpSending(true);
    setOtpFeedback({ type: '', text: '' });
    try {
      await api.post('/auth/signup-send-otp', { phone: clean });
      setPhoneOtp('');
      setPhoneOtpSent(true);
      setOtpCooldown(30);
      setOtpFeedback({ type: 'success', text: '4-digit OTP sent to +91 ' + clean });
    } catch (err) {
      setOtpFeedback({ type: 'error', text: err.response?.data?.error || 'Failed to send OTP.' });
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifySignupOtp = async () => {
    const clean = sanitizeDigits(phone, 10);
    if (phoneOtp.length !== 4) {
      setOtpFeedback({ type: 'error', text: 'Enter the 4-digit OTP.' });
      return;
    }
    setOtpVerifying(true);
    setOtpFeedback({ type: '', text: '' });
    try {
      const res = await api.post('/auth/signup-verify-otp', { phone: clean, otp: phoneOtp });
      if (res.data?.verified) {
        setPhoneVerified(true);
        setPhoneOtpSent(false);
        setOtpFeedback({ type: 'success', text: 'Mobile number verified!' });
      }
    } catch (err) {
      setOtpFeedback({ type: 'error', text: err.response?.data?.error || 'Invalid OTP. Try again.' });
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !phone || sanitizeDigits(phone, 10).length !== 10) {
      setError('Please provide your Name and a valid 10-digit Mobile Number');
      return;
    }
    if (!phoneVerified) {
      setError('Please verify your Mobile Number with OTP before signing up.');
      return;
    }

    const finalVehicleType = vehicleType === 'Other' ? (customVehicleType.trim() || 'Custom Vehicle') : vehicleType;
    const validHelpers = helpers.filter((h) => h.name.trim() || h.phone.trim() || h.email.trim());

    if (role === 'Rider') {
      if (partnerMode === 'Helper') {
        if (captainPhone && captainPhone.length !== 10) {
          setError('Captain mobile number must be 10 digits (or leave blank).');
          return;
        }
        if (!aadhaarCardUrl) {
          setError('Please upload your Aadhaar Card');
          return;
        }
      } else {
        if (!vehicleNumber.trim()) {
          setError('Please enter your Vehicle Registration Number (e.g. TS 09 EA 1234)');
          return;
        }
        if (!drivingLicenseUrl || !aadhaarCardUrl) {
          setError('Please upload both Driving License and Aadhaar Card');
          return;
        }
        for (let i = 0; i < validHelpers.length; i += 1) {
          const h = validHelpers[i];
          if (!h.name.trim() || sanitizeDigits(h.phone, 10).length !== 10) {
            setError(`Please enter a valid Name and 10-digit Mobile Number for Helper #${i + 1}`);
            return;
          }
        }
      }
    }

    setLoading(true);
    setError('');

    try {
      if (role === 'Rider') {
        const res = await api.post('/auth/register-rider', partnerMode === 'Helper'
          ? {
              name,
              email,
              phone,
              profilePhoto,
              partnerMode: 'Helper',
              helperWorkType,
              captainPhone: captainPhone ? sanitizeDigits(captainPhone, 10) : undefined,
              aadhaarCardUrl
            }
          : {
              name,
              email,
              phone,
              address: address.trim(),
              profilePhoto,
              partnerMode: 'Captain',
              vehicleType: finalVehicleType,
              vehicleMake: vehicleMake.trim(),
              vehicleModel: vehicleModel.trim(),
              vehicleNumber: vehicleNumber.toUpperCase().trim(),
              vehicleRegistration: vehicleNumber.toUpperCase().trim(),
              rcNumber: rcNumber.toUpperCase().trim(),
              vehicleImageUrl,
              drivingLicenseUrl,
              aadhaarCardUrl,
              panCardUrl,
              rcUrl,
              bankDetails: {
                accountHolderName: accountHolderName.trim() || name.trim(),
                bankName: bankName.trim(),
                accountNumber: accountNumber.trim(),
                ifscCode: ifscCode.toUpperCase().trim(),
                upiId: upiId.trim()
              },
              helpers: validHelpers.map((h) => ({
                name: h.name.trim(),
                phone: sanitizeDigits(h.phone, 10),
                email: h.email.trim(),
                helperWorkType: h.helperWorkType || 'Load & Unload',
                profilePhoto: h.profilePhoto || ''
              }))
            });

        const data = res.data;
        if (data.pendingApproval) {
          setPendingSubmitted(true);
          return;
        }
        if (data.token) {
          localStorage.setItem('zypergo_token', data.token);
          const userData = partnerMode === 'Helper'
            ? data.data
            : {
                ...data.data,
                riderDetails: {
                  ...(data.data?.riderDetails || {}),
                  partnerMode: 'Captain',
                  vehicleType: finalVehicleType,
                  vehicleRegistration: vehicleNumber.toUpperCase().trim(),
                  vehicleImageUrl
                }
              };
          localStorage.setItem('zypergo_user', JSON.stringify(userData));
          if (onLoginSuccess) onLoginSuccess(userData);
          else navigate('/dashboard');
        } else {
          navigate(loginUrl);
        }
      } else {
        // Customer or HubManager Account Creation
        const effectiveRole = (role === 'HubManager' || isPrefixHub) ? 'HubManager' : 'Customer';
        const res = await api.post('/auth/register', {
          name,
          email,
          phone,
          profilePhoto,
          role: effectiveRole,
          referralCode: effectiveRole === 'Customer' && referralCode.trim() ? referralCode.trim().toUpperCase() : undefined,
          hubName: effectiveRole === 'HubManager' ? hubName : undefined
        });

        const data = res.data;
        if (data.token) {
          localStorage.setItem('zypergo_token', data.token);
          localStorage.setItem('zypergo_user', JSON.stringify(data.data));
          if (onLoginSuccess) onLoginSuccess(data.data);
          else navigate(effectiveRole === 'HubManager' ? '/hub/dashboard' : '/dashboard');
        } else {
          navigate(loginUrl);
        }
      }
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Failed to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-full flex justify-center font-sans antialiased text-slate-900">
      <div className="w-full max-w-md bg-white relative flex flex-col pt-3 pb-16 px-5">
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </button>
        </div>

        {/* Role Badge & Title */}
        <div className="mb-4">
          <div className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full border text-[11px] font-black tracking-wide mb-2 ${
            role === 'Rider' && partnerMode === 'Helper'
              ? 'bg-teal-50 text-[#006D77] border-teal-200'
              : role === 'HubManager' || isPrefixHub
              ? 'bg-orange-50 text-[#EA580C] border-orange-200'
              : 'bg-blue-50 text-[#0052CC] border-blue-200'
          }`}>
            <span>
              {role === 'Rider'
                ? (partnerMode === 'Helper' ? 'Helper Partner Onboarding' : 'Captain Partner Onboarding')
                : role === 'HubManager' || isPrefixHub
                ? 'Hub Manager Onboarding'
                : 'Customer Account Creation'}
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 leading-tight">
            {role === 'Rider'
              ? (partnerMode === 'Helper' ? 'Join as Helper with' : 'Drive & Earn with')
              : role === 'HubManager' || isPrefixHub
              ? 'Register as Hub Manager at'
              : 'Create Account on'}<br />
            <span className={role === 'HubManager' || isPrefixHub ? 'text-[#EA580C]' : 'text-[#FF6B00]'}>
              {role === 'HubManager' || isPrefixHub ? 'ZyperGo Logistics Hub.' : 'ZyperGo Logistics.'}
            </span>
          </h1>
          <p className="text-slate-500 text-[11px] font-semibold mt-1">
            {role === 'Rider' 
              ? (partnerMode === 'Helper'
                  ? 'Register for parcel loading and unloading work and access your dedicated Helper panel.'
                  : 'Complete onboarding with vehicle details and optionally register helpers under you.')
              : role === 'HubManager' || isPrefixHub
              ? 'Create your Hub Manager credentials to operate scanning, bag sorting, vehicle manifests, and hub dispatch.'
              : 'Enter your details below to create your account and book shipments.'}
          </p>
        </div>

        {/* Main Registration Form Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          
          {error && (
            <div className="bg-red-50 text-red-600 p-2.5 rounded-xl text-xs font-bold text-center mb-4 border border-red-200 animate-in fade-in">
              {error}
            </div>
          )}

          {pendingSubmitted ? (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center space-y-4 my-6 animate-in fade-in">
            <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <CheckCircle2 size={34} />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">Application Submitted!</h2>
              <p className="text-xs font-bold text-amber-700 mt-1">Status: Pending Admin Approval</p>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Your Captain profile, vehicle details, KYC documents, and bank details have been sent to Admin for verification. You can log in once Admin approves your account.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate(loginUrl)}
              className="w-full py-3 rounded-xl bg-slate-900 text-white font-black text-xs hover:bg-slate-800 transition-all cursor-pointer"
            >
              Back to Captain Login
            </button>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4">

            {/* Select Mode In-Page Dropdown (Captain vs Helper) */}
            {role === 'Rider' && (
              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl relative">
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  Select Mode
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setModeDropdownOpen((prev) => !prev)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl font-black text-xs text-slate-900 cursor-pointer shadow-2xs active:scale-[0.99] transition-all"
                  >
                    <span>{partnerMode === 'Captain' ? 'Captain (Driver & Vehicle Partner)' : 'Helper (Load & Unload Partner)'}</span>
                    <ChevronDown size={16} className={`text-slate-500 transition-transform duration-200 ${modeDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {modeDropdownOpen && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden py-1 animate-in fade-in zoom-in-95">
                      <button
                        type="button"
                        onClick={() => {
                          setPartnerMode('Captain');
                          setModeDropdownOpen(false);
                          setError('');
                        }}
                        className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between transition-colors ${
                          partnerMode === 'Captain'
                            ? 'bg-amber-50 text-amber-900 font-black'
                            : 'text-slate-700 font-bold hover:bg-slate-50'
                        }`}
                      >
                        <span>Captain (Driver &amp; Vehicle Partner)</span>
                        {partnerMode === 'Captain' && <Check size={14} className="text-amber-600 stroke-[3]" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPartnerMode('Helper');
                          setModeDropdownOpen(false);
                          setError('');
                        }}
                        className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between transition-colors ${
                          partnerMode === 'Helper'
                            ? 'bg-amber-50 text-amber-900 font-black'
                            : 'text-slate-700 font-bold hover:bg-slate-50'
                        }`}
                      >
                        <span>Helper (Load &amp; Unload Partner)</span>
                        {partnerMode === 'Helper' && <Check size={14} className="text-amber-600 stroke-[3]" />}
                      </button>
                    </div>
                  )}
                </div>
                <p className="text-[10px] text-slate-500 font-medium mt-1.5">
                  {partnerMode === 'Captain'
                    ? 'Register with your vehicle and optionally add Helpers under your account.'
                    : 'Choose Helper mode if you handle parcel loading and/or unloading.'}
                </p>
              </div>
            )}

            {/* Profile Photo Upload */}
            <div className="flex flex-col items-center justify-center py-1">
              <input 
                type="file" 
                ref={photoInputRef} 
                accept="image/*" 
                className="hidden" 
                onChange={(e) => handleFileUpload(e, 'profilePhoto')} 
              />
              <div 
                onClick={() => photoInputRef.current?.click()}
                className="relative w-20 h-20 rounded-full border-2 border-dashed border-slate-300 hover:border-[#0052CC] bg-slate-50 flex items-center justify-center cursor-pointer transition-all overflow-hidden group shadow-xs"
              >
                {profilePhoto ? (
                  <img 
                    src={getImageUrl(profilePhoto)} 
                    alt="Profile" 
                    className="w-full h-full object-cover" 
                    onError={(e) => {
                      e.target.onerror = null;
                    }}
                  />
                ) : (
                  <div className="flex flex-col items-center text-slate-400 group-hover:text-[#0052CC]">
                    <Camera size={22} />
                    <span className="text-[9px] font-bold mt-0.5">Photo</span>
                  </div>
                )}
                {uploadingField === 'profilePhoto' && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center z-10">
                    <Loader2 size={22} className="animate-spin text-white" />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-[10px] font-bold">
                  Change
                </div>
              </div>
              <span className="text-[11px] font-semibold text-slate-500 mt-1.5">
                {role === 'Rider' && partnerMode === 'Helper' ? 'Upload Helper Profile Photo' : 'Upload Profile Photo'}
              </span>
            </div>

            {/* Full Name */}
            <div>
              <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                Full Name
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                <input 
                  type="text" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)} 
                  placeholder="Enter full name" 
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-semibold text-xs text-slate-900 transition-all"
                  required 
                />
              </div>
            </div>

            {/* Mobile Number + Inline OTP Verification */}
            <div>
              <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                Mobile Number <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input 
                    type="tel" 
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    value={phone} 
                    disabled={phoneVerified}
                    onChange={(e) => {
                      const next = sanitizeDigits(e.target.value, 10);
                      setPhone(next);
                      setPhoneVerified(false);
                      setPhoneOtpSent(false);
                      setOtpFeedback({ type: '', text: '' });
                    }} 
                    onKeyDown={(e) => handleNumericKeyDown(e, phone, 10)}
                    placeholder="10-digit mobile number" 
                    className={`w-full pl-9 pr-3 py-2.5 border rounded-xl outline-none font-semibold text-xs transition-all ${
                      phoneVerified
                        ? 'bg-emerald-50/60 border-emerald-300 text-emerald-900'
                        : 'bg-slate-50 border-slate-200 focus:bg-white focus:border-[#0052CC] text-slate-900'
                    }`}
                    required 
                  />
                </div>

                {phoneVerified ? (
                  <div className="px-3 py-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-700 text-[11px] font-black flex items-center gap-1 whitespace-nowrap shrink-0">
                    <CheckCircle2 size={14} className="shrink-0" />
                    <span>Verified</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleSendSignupOtp}
                    disabled={otpSending || sanitizeDigits(phone, 10).length !== 10 || (phoneOtpSent && otpCooldown > 0)}
                    className="px-3.5 py-2.5 rounded-xl bg-[#0052CC] hover:bg-blue-700 text-white text-[11px] font-black shadow-xs transition-all active:scale-95 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    {otpSending ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : phoneOtpSent ? (
                      <span>{otpCooldown > 0 ? `${otpCooldown}s` : 'Resend'}</span>
                    ) : (
                      <span>Send OTP</span>
                    )}
                  </button>
                )}
              </div>

              {otpFeedback.text && (
                <p className={`text-[11px] font-bold mt-1.5 ${otpFeedback.type === 'error' ? 'text-red-600' : 'text-emerald-600'}`}>
                  {otpFeedback.text}
                </p>
              )}

              {phoneOtpSent && !phoneVerified && (
                <div className="mt-2.5 p-3 rounded-xl bg-blue-50/70 border border-blue-200/80 space-y-2 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#0052CC]">
                      Enter 4-Digit Mobile OTP
                    </span>
                    {otpCooldown === 0 && (
                      <button
                        type="button"
                        onClick={handleSendSignupOtp}
                        className="text-[10px] font-black text-[#0052CC] hover:underline cursor-pointer"
                      >
                        Resend OTP
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                      <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={4}
                        value={phoneOtp}
                        onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="••••"
                        className="w-full pl-9 pr-3 py-2 bg-white border border-blue-200 rounded-lg outline-none font-mono font-black text-sm tracking-[0.3em] text-slate-900 focus:border-[#0052CC]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleVerifySignupOtp}
                      disabled={otpVerifying || phoneOtp.length !== 4}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xs transition-all active:scale-95 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
                    >
                      {otpVerifying ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={14} />}
                      <span>Verify</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Email Address */}
            <div>
              <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                <input 
                  type="email" 
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)} 
                  placeholder="name@example.com" 
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-semibold text-xs text-slate-900 transition-all"
                  required 
                />
              </div>
            </div>

            {/* Optional Referral Code (For Customers) */}
            {role !== 'HubManager' && role !== 'Rider' && !isPrefixHub && !isPrefixRider && (
              <div>
                <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                  Referral Code <span className="text-slate-400 font-semibold normal-case">(Optional)</span>
                </label>
                <div className="relative">
                  <Package className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                  <input
                    type="text"
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                    placeholder="e.g. ZYP4A9B"
                    className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-mono font-bold text-xs uppercase text-slate-900 transition-all"
                  />
                </div>
              </div>
            )}

            {/* Hub Name (For Hub Managers) */}
            {(role === 'HubManager' || isPrefixHub) && (
              <div>
                <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                  Hub Name / Location
                </label>
                <div className="relative">
                  <Package className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                  <input 
                    type="text" 
                    value={hubName} 
                    onChange={(e) => setHubName(e.target.value)} 
                    placeholder="e.g. Hyderabad Central Hub or Warangal Hub" 
                    className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#EA580C] outline-none font-semibold text-xs text-slate-900 transition-all"
                    required
                  />
                </div>
              </div>
            )}

            {/* Helper Specific Fields */}
            {role === 'Rider' && partnerMode === 'Helper' && (
              <div className="space-y-3.5 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 uppercase tracking-wider">
                  <Package size={15} className="text-[#006D77]" />
                  <span>Helper Work Details</span>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                    Select Work Type
                  </label>
                  <select
                    value={helperWorkType}
                    onChange={(e) => setHelperWorkType(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006D77] outline-none font-bold text-xs text-slate-900 cursor-pointer"
                  >
                    <option value="Load & Unload">Load &amp; Unload Both</option>
                    <option value="Load Only">Load Only</option>
                    <option value="Unload Only">Unload Only</option>
                  </select>
                  <p className="text-[10px] text-slate-400 font-medium mt-1">
                    Choose whether you do Loading only, Unloading only, or both.
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                    Captain Mobile Number (Optional)
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={captainPhone}
                      onChange={(e) => setCaptainPhone(sanitizeDigits(e.target.value, 10))}
                      onKeyDown={(e) => handleNumericKeyDown(e, captainPhone, 10)}
                      placeholder="Link under Captain's 10-digit phone (if any)"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006D77] outline-none font-semibold text-xs text-slate-900 transition-all"
                    />
                  </div>
                </div>

                {/* Aadhaar Card Upload for Helper */}
                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <span className="block text-xs font-black text-slate-800">
                    Required KYC Document
                  </span>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <FileText size={15} className="text-[#FF6B00]" /> Aadhaar Card
                      </span>
                      {aadhaarCardUrl ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 size={12} /> Uploaded
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-400">Required</span>
                      )}
                    </div>
                    <input
                      type="file"
                      ref={aadhaarInputRef}
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'aadhaarCard')}
                    />
                    <button
                      type="button"
                      onClick={() => aadhaarInputRef.current?.click()}
                      className="w-full py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      {uploadingField === 'aadhaarCard' ? (
                        <Loader2 size={14} className="animate-spin text-[#FF6B00]" />
                      ) : (
                        <Upload size={14} className="text-slate-500" />
                      )}
                      <span>{aadhaarCardUrl ? 'Change Aadhaar Document' : 'Upload Aadhaar Card'}</span>
                    </button>
                  </div>

                  {/* PAN Card */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <FileText size={15} className="text-purple-600" /> PAN Card
                      </span>
                      {panCardUrl ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 size={12} /> Uploaded
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-400">Required</span>
                      )}
                    </div>
                    <input
                      type="file"
                      ref={panInputRef}
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'panCard')}
                    />
                    <button
                      type="button"
                      onClick={() => panInputRef.current?.click()}
                      className="w-full py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      {uploadingField === 'panCard' ? (
                        <Loader2 size={14} className="animate-spin text-purple-600" />
                      ) : (
                        <Upload size={14} className="text-slate-500" />
                      )}
                      <span>{panCardUrl ? 'Change PAN Card' : 'Upload PAN Card'}</span>
                    </button>
                  </div>

                  {/* RC Book */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <FileText size={15} className="text-teal-600" /> RC Book
                      </span>
                      {rcUrl ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 size={12} /> Uploaded
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-400">Required</span>
                      )}
                    </div>
                    <input
                      type="file"
                      ref={rcInputRef}
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'rcBook')}
                    />
                    <button
                      type="button"
                      onClick={() => rcInputRef.current?.click()}
                      className="w-full py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      {uploadingField === 'rcBook' ? (
                        <Loader2 size={14} className="animate-spin text-teal-600" />
                      ) : (
                        <Upload size={14} className="text-slate-500" />
                      )}
                      <span>{rcUrl ? 'Change RC Book' : 'Upload RC Book'}</span>
                    </button>
                  </div>
                </div>

                {/* Bank Account Details for Payouts */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <span className="block text-xs font-black text-slate-800 uppercase tracking-wider">
                    Bank Details (For Earnings Withdrawal)
                  </span>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      Account Holder Name
                    </label>
                    <input
                      type="text"
                      value={accountHolderName}
                      onChange={(e) => setAccountHolderName(e.target.value)}
                      placeholder="Full name as in bank passbook"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-semibold text-xs text-slate-900"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        Bank Name
                      </label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="e.g. SBI / HDFC"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-semibold text-xs text-slate-900"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        IFSC Code
                      </label>
                      <input
                        type="text"
                        value={ifscCode}
                        onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                        placeholder="e.g. SBIN0001234"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-black text-xs text-slate-900 uppercase"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      Bank Account Number
                    </label>
                    <input
                      type="text"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter bank account number"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-black text-xs text-slate-900"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      UPI ID (Optional)
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="e.g. name@upi"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-semibold text-xs text-slate-900"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Captain Specific: Vehicle Details, Photo & Optional Helpers */}
            {role === 'Rider' && partnerMode === 'Captain' && (
              <div className="space-y-3.5 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 uppercase tracking-wider">
                  <Truck size={15} className="text-[#FF6B00]" />
                  <span>Vehicle Information</span>
                </div>

                {/* Vehicle Type Selection (2-column visual grid with real vehicle images) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider">
                      Select Your Delivery Vehicle
                    </label>
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-100/70 px-2 py-0.5 rounded-full">
                      Selected: {vehicleType}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {vehicleOptions.map((v) => {
                      const isSelected = vehicleType === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setVehicleType(v.id)}
                          className={`relative p-2.5 rounded-2xl border text-left transition-all flex flex-col justify-between cursor-pointer active:scale-[0.98] ${
                            isSelected
                              ? 'bg-amber-50/90 border-amber-500 shadow-md ring-2 ring-amber-400/40'
                              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full mb-1">
                            <span className="text-[10px] font-bold text-slate-500">{v.capacity}</span>
                            <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                              isSelected ? 'border-amber-600 bg-amber-600 text-white' : 'border-slate-300 bg-white'
                            }`}>
                              {isSelected && <Check size={10} strokeWidth={3} />}
                            </div>
                          </div>

                          <div className="w-full h-16 flex items-center justify-center my-1">
                            <img
                              src={v.image}
                              alt={v.name}
                              className="max-h-full max-w-full object-contain"
                              loading="eager"
                              decoding="sync"
                            />
                          </div>

                          <span className={`text-xs font-black block mt-1 ${isSelected ? 'text-amber-950 font-black' : 'text-slate-900'}`}>
                            {v.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Vehicle Number Input */}
                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                    Residential Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House/Flat No., Street, Area, City"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-semibold text-xs text-slate-900"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                      Vehicle Make
                    </label>
                    <input
                      type="text"
                      value={vehicleMake}
                      onChange={(e) => setVehicleMake(e.target.value)}
                      placeholder="e.g. Honda / Tata"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-semibold text-xs text-slate-900"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                      Vehicle Model
                    </label>
                    <input
                      type="text"
                      value={vehicleModel}
                      onChange={(e) => setVehicleModel(e.target.value)}
                      placeholder="e.g. Activa 6G / Ace"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-semibold text-xs text-slate-900"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                    Vehicle Number / Registration Plate
                  </label>
                  <input 
                    type="text" 
                    value={vehicleNumber} 
                    onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())} 
                    placeholder="e.g. TS 09 EA 1234 / AP 21 BX 9876" 
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-black text-xs tracking-wider text-slate-900 uppercase"
                    required 
                  />
                  <p className="text-[10px] text-slate-400 font-medium mt-1">
                    Enter full registration number as shown on the vehicle RC.
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                    RC Number
                  </label>
                  <input
                    type="text"
                    value={rcNumber}
                    onChange={(e) => setRcNumber(e.target.value.toUpperCase())}
                    placeholder="Enter RC number"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-black text-xs tracking-wider text-slate-900 uppercase"
                    required
                  />
                </div>

                {/* Vehicle Image Upload */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <ImageIcon size={15} className="text-amber-500" /> Vehicle Photo
                    </span>
                    {vehicleImageUrl ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        <CheckCircle2 size={12} /> Uploaded
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-slate-400">Recommended</span>
                    )}
                  </div>

                  {vehicleImageUrl && (
                    <div className="mb-2 relative rounded-lg overflow-hidden border border-slate-200 max-h-28 flex items-center justify-center bg-slate-900">
                      <img src={getImageUrl(vehicleImageUrl)} alt="Vehicle Preview" className="w-full h-28 object-cover" />
                    </div>
                  )}

                  <input 
                    type="file" 
                    ref={vehiclePhotoInputRef} 
                    accept="image/*" 
                    className="hidden" 
                    onChange={(e) => handleFileUpload(e, 'vehicleImage')} 
                  />
                  <button 
                    type="button" 
                    onClick={() => vehiclePhotoInputRef.current?.click()} 
                    className="w-full py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
                  >
                    {uploadingField === 'vehicleImage' ? (
                      <Loader2 size={14} className="animate-spin text-[#0052CC]" />
                    ) : (
                      <Camera size={14} className="text-slate-500" />
                    )}
                    <span>{vehicleImageUrl ? 'Change Vehicle Photo' : 'Upload Vehicle Photo'}</span>
                  </button>
                </div>

                {/* Required Partner Documents */}
                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <span className="block text-xs font-black text-slate-800">
                    Required KYC Documents
                  </span>

                  {/* Driving License */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <FileText size={15} className="text-[#0052CC]" /> Driving License
                      </span>
                      {drivingLicenseUrl ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 size={12} /> Uploaded
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-400">Required</span>
                      )}
                    </div>
                    <input 
                      type="file" 
                      ref={licenseInputRef} 
                      accept="image/*,.pdf" 
                      className="hidden" 
                      onChange={(e) => handleFileUpload(e, 'drivingLicense')} 
                    />
                    <button 
                      type="button" 
                      onClick={() => licenseInputRef.current?.click()} 
                      className="w-full py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      {uploadingField === 'drivingLicense' ? (
                        <Loader2 size={14} className="animate-spin text-[#0052CC]" />
                      ) : (
                        <Upload size={14} className="text-slate-500" />
                      )}
                      <span>{drivingLicenseUrl ? 'Change License Document' : 'Upload Driving License'}</span>
                    </button>
                  </div>

                  {/* Aadhaar Card */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <FileText size={15} className="text-[#FF6B00]" /> Aadhaar Card
                      </span>
                      {aadhaarCardUrl ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 size={12} /> Uploaded
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-400">Required</span>
                      )}
                    </div>
                    <input 
                      type="file" 
                      ref={aadhaarInputRef} 
                      accept="image/*,.pdf" 
                      className="hidden" 
                      onChange={(e) => handleFileUpload(e, 'aadhaarCard')} 
                    />
                    <button 
                      type="button" 
                      onClick={() => aadhaarInputRef.current?.click()} 
                      className="w-full py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      {uploadingField === 'aadhaarCard' ? (
                        <Loader2 size={14} className="animate-spin text-[#FF6B00]" />
                      ) : (
                        <Upload size={14} className="text-slate-500" />
                      )}
                      <span>{aadhaarCardUrl ? 'Change Aadhaar Document' : 'Upload Aadhaar Card'}</span>
                    </button>
                  </div>

                  {/* PAN Card */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <FileText size={15} className="text-purple-600" /> PAN Card
                      </span>
                      {panCardUrl ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 size={12} /> Uploaded
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-400">Required</span>
                      )}
                    </div>
                    <input
                      type="file"
                      ref={panInputRef}
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'panCard')}
                    />
                    <button
                      type="button"
                      onClick={() => panInputRef.current?.click()}
                      className="w-full py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      {uploadingField === 'panCard' ? (
                        <Loader2 size={14} className="animate-spin text-purple-600" />
                      ) : (
                        <Upload size={14} className="text-slate-500" />
                      )}
                      <span>{panCardUrl ? 'Change PAN Card' : 'Upload PAN Card'}</span>
                    </button>
                  </div>

                  {/* RC Book */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <FileText size={15} className="text-teal-600" /> RC Book
                      </span>
                      {rcUrl ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 size={12} /> Uploaded
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-400">Required</span>
                      )}
                    </div>
                    <input
                      type="file"
                      ref={rcInputRef}
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'rcBook')}
                    />
                    <button
                      type="button"
                      onClick={() => rcInputRef.current?.click()}
                      className="w-full py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      {uploadingField === 'rcBook' ? (
                        <Loader2 size={14} className="animate-spin text-teal-600" />
                      ) : (
                        <Upload size={14} className="text-slate-500" />
                      )}
                      <span>{rcUrl ? 'Change RC Book' : 'Upload RC Book'}</span>
                    </button>
                  </div>
                </div>

                {/* Bank Account Details for Payouts */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <span className="block text-xs font-black text-slate-800 uppercase tracking-wider">
                    Bank Details (For Earnings Withdrawal)
                  </span>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      Account Holder Name
                    </label>
                    <input
                      type="text"
                      value={accountHolderName}
                      onChange={(e) => setAccountHolderName(e.target.value)}
                      placeholder="Full name as in bank passbook"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-semibold text-xs text-slate-900"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        Bank Name
                      </label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="e.g. SBI / HDFC"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-semibold text-xs text-slate-900"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                        IFSC Code
                      </label>
                      <input
                        type="text"
                        value={ifscCode}
                        onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                        placeholder="e.g. SBIN0001234"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-black text-xs text-slate-900 uppercase"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      Bank Account Number
                    </label>
                    <input
                      type="text"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter bank account number"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-black text-xs text-slate-900"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                      UPI ID (Optional)
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="e.g. name@upi"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0052CC] outline-none font-semibold text-xs text-slate-900"
                    />
                  </div>
                </div>

                {/* Register Helpers Under Captain (Only for 3-Wheeler and Trucks; Hidden for 2-Wheeler / Bike) */}
                {!['scooter', 'bike', '2-wheeler'].some((s) => (vehicleType || '').toLowerCase().includes(s)) && (
                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 uppercase tracking-wider">
                      <Users size={15} className="text-[#006D77]" />
                      <span>Helpers Under You (Optional)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHelpers((prev) => [
                        ...prev,
                        { id: Date.now() + Math.random(), name: '', phone: '', email: '', helperWorkType: 'Load & Unload', profilePhoto: '' }
                      ])}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-[#006D77] border border-teal-200 text-[11px] font-black cursor-pointer transition-colors"
                    >
                      <Plus size={13} />
                      <span>Add Helper</span>
                    </button>
                  </div>

                  {helpers.length === 0 ? (
                    <p className="text-[11px] text-slate-400 font-medium bg-slate-50 border border-dashed border-slate-200 rounded-xl p-3">
                      You can register loading/unloading Helpers now or later from your Captain Profile. They can sign in using &ldquo;Login as Helper&rdquo;.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {helpers.map((helper, idx) => (
                        <div key={helper.id || idx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-black text-slate-700 uppercase tracking-wider">
                              Helper #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => setHelpers((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-red-500 hover:text-red-700 p-1 rounded-lg hover:bg-red-50 cursor-pointer"
                              title="Remove Helper"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>

                          {/* Helper Photo Upload */}
                          <div className="flex items-center gap-3">
                            <label className="w-12 h-12 rounded-full bg-white border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden cursor-pointer shrink-0 relative">
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => handleHelperPhotoUpload(e, idx)}
                              />
                              {helper.profilePhoto ? (
                                <img src={getImageUrl(helper.profilePhoto)} alt="Helper" className="w-full h-full object-cover" />
                              ) : uploadingHelperIdx === idx ? (
                                <Loader2 size={16} className="animate-spin text-[#006D77]" />
                              ) : (
                                <Camera size={16} className="text-slate-400" />
                              )}
                            </label>
                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] font-bold text-slate-700">Helper Profile Photo</p>
                              <p className="text-[10px] text-slate-400">Tap camera circle to upload helper photo</p>
                            </div>
                          </div>

                          <input
                            type="text"
                            value={helper.name}
                            onChange={(e) => setHelpers((prev) => prev.map((h, i) => (i === idx ? { ...h, name: e.target.value } : h)))}
                            placeholder="Helper Full Name"
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold outline-none focus:border-[#006D77]"
                          />

                          <input
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            value={helper.phone}
                            onChange={(e) => {
                              const cleaned = sanitizeDigits(e.target.value, 10);
                              setHelpers((prev) => prev.map((h, i) => (i === idx ? { ...h, phone: cleaned } : h)));
                            }}
                            onKeyDown={(e) => handleNumericKeyDown(e, helper.phone, 10)}
                            placeholder="Helper 10-digit Mobile Number"
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold outline-none focus:border-[#006D77]"
                          />

                          <input
                            type="email"
                            value={helper.email}
                            onChange={(e) => setHelpers((prev) => prev.map((h, i) => (i === idx ? { ...h, email: e.target.value } : h)))}
                            placeholder="Helper Email (Optional)"
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold outline-none focus:border-[#006D77]"
                          />

                          <div>
                            <label className="block text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1">
                              Helper Work Type
                            </label>
                            <select
                              value={helper.helperWorkType}
                              onChange={(e) => setHelpers((prev) => prev.map((h, i) => (i === idx ? { ...h, helperWorkType: e.target.value } : h)))}
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold outline-none focus:border-[#006D77] cursor-pointer"
                            >
                              <option value="Load & Unload">Load &amp; Unload Both</option>
                              <option value="Load Only">Load Only</option>
                              <option value="Unload Only">Unload Only</option>
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                )}
              </div>
            )}

            {/* Submit Button */}
            <button 
              type="submit" 
              disabled={loading}
              className={`w-full font-black py-3.5 rounded-xl shadow-md active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm mt-3 cursor-pointer ${
                role === 'Rider' 
                  ? (partnerMode === 'Helper' ? 'bg-[#006D77] hover:bg-[#00555d] text-white' : 'bg-black hover:bg-slate-800 text-[#FFB703]')
                  : role === 'HubManager' || isPrefixHub
                  ? 'bg-[#EA580C] hover:bg-[#C2410C] text-white'
                  : 'bg-[#0052CC] hover:bg-[#0047cc] text-white'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <span>
                    {role === 'Rider'
                      ? (partnerMode === 'Helper' ? 'Create Helper Account' : 'Submit & Create Captain Account')
                      : role === 'HubManager' || isPrefixHub
                      ? 'Create Hub Manager Account'
                      : 'Create Customer Account'}
                  </span>
                  <ArrowRight size={17} />
                </>
              )}
            </button>

          </form>
        )}

          {/* Bottom Login Link */}
          <div className="mt-4 pt-3.5 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-500 font-semibold">Already have an account?</p>
            <button
              type="button"
              onClick={() => navigate(loginUrl)}
              className="mt-1 text-xs font-black text-[#0052CC] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>
                Log In to {role === 'Rider'
                  ? (partnerMode === 'Helper' ? 'Helper Partner Portal' : 'Captain Partner Portal')
                  : role === 'HubManager' || isPrefixHub
                  ? 'Hub Manager Portal'
                  : 'Customer Account'}
              </span>
              <ArrowRight size={13} />
            </button>
          </div>

        </div>

      </div>
    </div>
  );
}
