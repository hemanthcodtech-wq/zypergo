import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Building2, Upload, Loader2, Navigation, Link2, MapPin,
  User, Phone, Mail, CheckCircle2, Clock, Lock, Eye, EyeOff
} from 'lucide-react';
import api from '../../api';
import { reverseGeocode as googleReverseGeocode } from '../../utils/locationService';

export default function HubOnboarding() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    imageUrl: '',
    mapLink: '',
    address: { line1: '', city: '', state: '', pincode: '', lat: '', lng: '' },
    contactDetails: { managerName: '', phone: '', email: '' },
    password: '',
    confirmPassword: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError('');
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/upload', fd);
      if (res.data?.success && res.data?.url) {
        setForm(prev => ({ ...prev, imageUrl: res.data.url }));
      }
    } catch {
      setError('Failed to upload hub image. Please try again.');
    } finally {
      setUploadingImage(false);
    }
  };

  const extractLatLngFromText = (text = '') => {
    const s = String(text || '').trim();
    if (!s) return null;
    const patterns = [
      /@(-?\d+\.\d+),(-?\d+\.\d+)/,
      /[?&](?:q|query|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/,
      /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
      /geo:(-?\d+\.\d+),(-?\d+\.\d+)/i,
      /^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/
    ];
    for (const p of patterns) {
      const m = s.match(p);
      if (m) {
        const lat = parseFloat(m[1]);
        const lng = parseFloat(m[2]);
        if (!Number.isNaN(lat) && !Number.isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
          return { lat, lng };
        }
      }
    }
    return null;
  };

  const reverseGeocode = async (lat, lng, preferredAddress = '') => {
    try {
      const loc = await googleReverseGeocode(lat, lng);
      if (loc) {
        setForm(prev => ({
          ...prev,
          address: {
            ...prev.address,
            line1: preferredAddress || loc.formattedAddress || prev.address.line1,
            city: loc.city || prev.address.city,
            state: loc.state || prev.address.state,
            pincode: loc.pincode || prev.address.pincode,
            lat: Number(lat).toFixed(6),
            lng: Number(lng).toFixed(6)
          }
        }));
        return;
      }
    } catch {}
    setForm(prev => ({
      ...prev,
      address: {
        ...prev.address,
        ...(preferredAddress ? { line1: preferredAddress } : {}),
        lat: Number(lat).toFixed(6),
        lng: Number(lng).toFixed(6)
      }
    }));
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const link = `https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
        setForm(prev => ({ ...prev, mapLink: link }));
        await reverseGeocode(latitude, longitude);
        setLocating(false);
      },
      () => {
        setError('Unable to fetch your current location. Please allow GPS access or paste a Google Maps link.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleMapLinkChange = async (val) => {
    setForm(prev => ({ ...prev, mapLink: val }));
    const trimmed = String(val || '').trim();
    if (!trimmed) return;

    let coords = extractLatLngFromText(trimmed);
    let placeAddress = '';
    if (!coords && /^https?:\/\//i.test(trimmed)) {
      try {
        setLocating(true);
        const res = await api.get(`/bookings/resolve-map-link?url=${encodeURIComponent(trimmed)}`);
        if (res.data?.success) {
          if (res.data.placeAddress) placeAddress = res.data.placeAddress;
          if (res.data.lat && res.data.lng) {
            coords = { lat: Number(res.data.lat), lng: Number(res.data.lng) };
          }
        }
      } catch {}
      setLocating(false);
    }

    if (coords) {
      setLocating(true);
      await reverseGeocode(coords.lat, coords.lng, placeAddress);
      setLocating(false);
    } else if (placeAddress) {
      setForm(prev => ({ ...prev, address: { ...prev.address, line1: placeAddress } }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const cleanPhone = form.contactDetails.phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit Manager Mobile Number.');
      return;
    }
    if (!form.password || form.password.length < 6) {
      setError('Please create a password with at least 6 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match. Please check Confirm Password.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/hub/onboard', {
        name: form.name,
        imageUrl: form.imageUrl,
        address: form.address,
        contactDetails: { ...form.contactDetails, phone: cleanPhone },
        password: form.password
      });
      if (res.data?.success) {
        setSubmitted(true);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit hub application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans">
        <div className="bg-white max-w-md w-full rounded-2xl border border-slate-200 shadow-lg p-7 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <Clock size={28} />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Application Submitted!</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your Hub onboarding request for <strong>{form.name}</strong> has been sent to the ZyperGo Admin team. You will be able to log in once an Admin approves your Hub.
          </p>
          <button
            onClick={() => navigate('/hub-login')}
            className="w-full py-2.5 rounded-xl bg-[#006D77] hover:bg-[#00585f] text-white font-bold text-sm transition-colors cursor-pointer"
          >
            Back to Hub Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans antialiased text-slate-900">
      <header className="bg-white border-b border-slate-200 px-4 md:px-8 py-3.5 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/hub-login')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </button>
          <img src="/images/logo.png" alt="ZyperGo" className="h-8 object-contain" />
        </div>
        <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#006D77]/10 text-[#006D77]">
          Hub Partner Onboarding
        </span>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 md:p-8">
          <div className="mb-6">
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Building2 size={22} className="text-[#006D77]" /> Register Your ZyperGo Hub
            </h1>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              Fill in your hub location and manager details. Your hub will go live once approved by Admin.
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Hub Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                placeholder="e.g. Hyderabad Kothapet Hub"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Hub Image</label>
              <div className="flex items-center gap-3">
                {form.imageUrl && (
                  <img src={form.imageUrl} alt="Hub" className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0" />
                )}
                <label className="flex-1 flex items-center justify-center gap-2 py-3 px-4 border border-dashed border-slate-300 rounded-xl cursor-pointer hover:bg-slate-50 font-bold text-slate-600">
                  {uploadingImage ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                  <span>{uploadingImage ? 'Uploading...' : form.imageUrl ? 'Change Hub Image' : 'Upload Hub Image'}</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              </div>
            </div>

            {/* Locate Me / Map Link */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Link2 size={14} className="text-[#006D77]" /> Update Location via GPS or Map Link
                </span>
                <button
                  type="button"
                  onClick={handleLocateMe}
                  disabled={locating}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#006D77] hover:bg-[#00585f] text-white font-bold text-xs cursor-pointer disabled:opacity-60"
                >
                  {locating ? <Loader2 size={13} className="animate-spin" /> : <Navigation size={13} />}
                  <span>Locate Me</span>
                </button>
              </div>
              <input
                type="text"
                value={form.mapLink}
                onChange={e => handleMapLinkChange(e.target.value)}
                placeholder="Paste Google Maps location link here..."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-medium outline-none focus:border-[#006D77]"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Full Address *</label>
              <input
                type="text"
                required
                value={form.address.line1}
                onChange={e => setForm(prev => ({ ...prev, address: { ...prev.address, line1: e.target.value } }))}
                placeholder="Street, Landmark, Area"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={form.address.city}
                  onChange={e => setForm(prev => ({ ...prev, address: { ...prev.address, city: e.target.value } }))}
                  placeholder="City"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">State *</label>
                <input
                  type="text"
                  required
                  value={form.address.state}
                  onChange={e => setForm(prev => ({ ...prev, address: { ...prev.address, state: e.target.value } }))}
                  placeholder="State"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Pincode *</label>
                <input
                  type="text"
                  required
                  value={form.address.pincode}
                  onChange={e => setForm(prev => ({ ...prev, address: { ...prev.address, pincode: e.target.value } }))}
                  placeholder="500060"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Latitude</label>
                <input
                  type="text"
                  value={form.address.lat}
                  onChange={e => setForm(prev => ({ ...prev, address: { ...prev.address, lat: e.target.value } }))}
                  placeholder="17.373190"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Longitude</label>
                <input
                  type="text"
                  value={form.address.lng}
                  onChange={e => setForm(prev => ({ ...prev, address: { ...prev.address, lng: e.target.value } }))}
                  placeholder="78.538694"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Manager Name *</label>
                <input
                  type="text"
                  required
                  value={form.contactDetails.managerName}
                  onChange={e => setForm(prev => ({ ...prev, contactDetails: { ...prev.contactDetails, managerName: e.target.value } }))}
                  placeholder="Full Name"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Manager Mobile *</label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={form.contactDetails.phone}
                  onChange={e => setForm(prev => ({ ...prev, contactDetails: { ...prev.contactDetails, phone: e.target.value.replace(/\D/g, '').slice(0, 10) } }))}
                  placeholder="10-digit mobile"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Manager Email</label>
                <input
                  type="email"
                  value={form.contactDetails.email}
                  onChange={e => setForm(prev => ({ ...prev, contactDetails: { ...prev.contactDetails, email: e.target.value } }))}
                  placeholder="email@example.com"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Create Password *</label>
                <div className="relative">
                  <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={form.password}
                    onChange={e => setForm(prev => ({ ...prev, password: e.target.value }))}
                    placeholder="Min 6 characters"
                    className="w-full pl-9 pr-9 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Confirm Password *</label>
                <div className="relative">
                  <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={form.confirmPassword}
                    onChange={e => setForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                    placeholder="Re-enter password"
                    className="w-full pl-9 pr-9 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {form.confirmPassword.length > 0 && form.password !== form.confirmPassword && (
                  <p className="text-[10px] font-bold text-red-500 mt-1">Passwords do not match</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || uploadingImage}
              className="w-full py-3 rounded-xl bg-[#006D77] hover:bg-[#00585f] text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2 mt-2"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
              <span>{submitting ? 'Submitting Application...' : 'Submit Hub Onboarding Request'}</span>
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
