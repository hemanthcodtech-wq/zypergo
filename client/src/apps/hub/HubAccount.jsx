import React, { useState, useEffect } from 'react';
import { MapPin, Navigation, Link2, Loader2, CheckCircle2, AlertCircle, Save } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import api from '../../api';
import { reverseGeocode as googleReverseGeocode } from '../../utils/locationService';

export default function HubAccount() {
  const { user, selectedHub, setSelectedHub, hubs, setHubs } = useOutletContext();
  const activeHub = selectedHub || hubs[0] || null;

  const [mapLink, setMapLink] = useState('');
  const [address, setAddress] = useState({
    line1: '',
    city: '',
    state: '',
    pincode: '',
    lat: '',
    lng: ''
  });
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    if (activeHub?.address) {
      setAddress({
        line1: activeHub.address.line1 || '',
        city: activeHub.address.city || '',
        state: activeHub.address.state || '',
        pincode: activeHub.address.pincode || '',
        lat: activeHub.address.lat != null ? String(activeHub.address.lat) : '',
        lng: activeHub.address.lng != null ? String(activeHub.address.lng) : ''
      });
      setMapLink('');
      setMsg({ type: '', text: '' });
    }
  }, [activeHub?._id]);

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

  const applyReverseGeocode = async (lat, lng, preferredAddress = '') => {
    try {
      const loc = await googleReverseGeocode(lat, lng);
      if (loc) {
        setAddress(prev => ({
          ...prev,
          line1: preferredAddress || loc.formattedAddress || prev.line1,
          city: loc.city || prev.city,
          state: loc.state || prev.state,
          pincode: loc.pincode || prev.pincode,
          lat: Number(lat).toFixed(6),
          lng: Number(lng).toFixed(6)
        }));
        return;
      }
    } catch {}
    setAddress(prev => ({
      ...prev,
      ...(preferredAddress ? { line1: preferredAddress } : {}),
      lat: Number(lat).toFixed(6),
      lng: Number(lng).toFixed(6)
    }));
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setMsg({ type: 'error', text: 'Geolocation is not supported on this device/browser.' });
      return;
    }
    setLocating(true);
    setMsg({ type: '', text: '' });
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setMapLink(`https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`);
        await applyReverseGeocode(latitude, longitude);
        setLocating(false);
      },
      () => {
        setMsg({ type: 'error', text: 'Unable to fetch GPS location. Please allow location permission or paste a Google Maps link.' });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleMapLinkChange = async (val) => {
    setMapLink(val);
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
      await applyReverseGeocode(coords.lat, coords.lng, placeAddress);
      setLocating(false);
    } else if (placeAddress) {
      setAddress(prev => ({ ...prev, line1: placeAddress }));
    }
  };

  const handleSaveLocation = async (e) => {
    e.preventDefault();
    if (!activeHub?._id) return;
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await api.put(`/hub/${activeHub._id}/location`, { address });
      if (res.data?.success && res.data?.data) {
        const updatedHub = res.data.data;
        if (setSelectedHub) setSelectedHub(updatedHub);
        if (setHubs) {
          setHubs(prev => prev.map(h => (h._id === updatedHub._id ? updatedHub : h)));
        }
        setMsg({ type: 'success', text: 'Hub location updated successfully!' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Failed to update hub location.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-in fade-in duration-300 pb-10">
      {/* Manager Profile Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col items-center text-center relative overflow-hidden">
        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#006D77] to-[#83C5BE] flex items-center justify-center text-xl font-bold text-white shadow-sm border-2 border-white mb-3">
          {user?.name?.substring(0, 2).toUpperCase() || 'U'}
        </div>
        <h2 className="text-lg font-bold text-slate-900 tracking-tight">{user?.name || 'Hub Manager'}</h2>
        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider bg-slate-100 px-3 py-1 rounded-full mt-1.5 inline-block">
          {user?.role || 'HubManager'}
        </p>

        {hubs.length > 0 && (
          <div className="mt-5 w-full max-w-md">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block text-left">Active Hub</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <MapPin size={15} className="text-[#006D77]" />
              </div>
              {hubs.length === 1 ? (
                <div className="w-full bg-slate-50 text-slate-800 text-sm font-semibold pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 text-left">
                  {hubs[0].name}
                </div>
              ) : (
                <select
                  value={activeHub?._id || ''}
                  onChange={(e) => setSelectedHub(hubs.find(h => h._id === e.target.value))}
                  className="w-full bg-slate-50 text-slate-800 text-sm font-semibold pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:border-[#006D77] appearance-none transition-all"
                >
                  {hubs.map(h => <option key={h._id} value={h._id}>{h.name}</option>)}
                </select>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Update Hub Location Card */}
      {activeHub && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <MapPin size={16} className="text-[#006D77]" />
                Update Hub Location
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                If your hub shifted to a new place, update GPS &amp; address here so Captains navigate to the right spot.
              </p>
            </div>
            <button
              type="button"
              onClick={handleLocateMe}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#006D77] hover:bg-[#00585f] text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              {locating ? <Loader2 size={14} className="animate-spin" /> : <Navigation size={14} />}
              <span>{locating ? 'Locating...' : 'Locate Me (GPS)'}</span>
            </button>
          </div>

          <form onSubmit={handleSaveLocation} className="p-5 space-y-4 text-xs">
            {msg.text && (
              <div className={`p-3 rounded-xl flex items-center gap-2 font-bold ${
                msg.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                  : 'bg-red-50 border border-red-200 text-red-700'
              }`}>
                {msg.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                <span>{msg.text}</span>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">
                Paste Google Maps Link (Optional)
              </label>
              <div className="relative">
                <Link2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={mapLink}
                  onChange={e => handleMapLinkChange(e.target.value)}
                  placeholder="https://maps.google.com/... or https://maps.app.goo.gl/..."
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Full Address *</label>
              <textarea
                rows={2}
                required
                value={address.line1}
                onChange={e => setAddress(prev => ({ ...prev, line1: e.target.value }))}
                placeholder="Street, Landmark, Area..."
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={address.city}
                  onChange={e => setAddress(prev => ({ ...prev, city: e.target.value }))}
                  placeholder="City"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">State</label>
                <input
                  type="text"
                  value={address.state}
                  onChange={e => setAddress(prev => ({ ...prev, state: e.target.value }))}
                  placeholder="State"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Pincode *</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={address.pincode}
                  onChange={e => setAddress(prev => ({ ...prev, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                  placeholder="500001"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Latitude</label>
                <input
                  type="text"
                  value={address.lat}
                  onChange={e => setAddress(prev => ({ ...prev, lat: e.target.value }))}
                  placeholder="17.373190"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Longitude</label>
                <input
                  type="text"
                  value={address.lng}
                  onChange={e => setAddress(prev => ({ ...prev, lng: e.target.value }))}
                  placeholder="78.538694"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || locating}
              className="w-full py-3 rounded-xl bg-[#006D77] hover:bg-[#00585f] text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              <span>{saving ? 'Saving Location...' : 'Save Hub Location'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
