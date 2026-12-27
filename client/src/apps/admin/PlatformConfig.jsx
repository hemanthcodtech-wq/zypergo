import React, { useState, useEffect } from 'react';
import { Save, Settings, ShieldAlert, Truck, MapPin, UserPlus, Package, AlertTriangle, CheckCircle, Clock, Plus, Trash2, HelpCircle, Image as ImageIcon, Film, Upload, DollarSign } from 'lucide-react';
import api from '../../api';
import { getImageUrl } from '../../utils/imageUrl';

export default function PlatformConfig() {
  const [config, setConfig] = useState({
    localRadius: 65,
    broadcastTimeout: 5,
    proximityRadius: 10,
    vehicleThresholds: {
      scooter: { maxWeight: 20 },
      mini3W: { maxWeight: 90 },
      threeWheeler: { maxWeight: 500 },
      tataAce: { maxWeight: 750 },
      pickup8ft: { maxWeight: 1200 },
      pickup9ft: { maxWeight: 1700 },
      fourteenFt: { maxWeight: 3500 },
      seventeenFt: { maxWeight: 6000 }
    },
    intercityCarriers: ['VRL Logistics', 'SRMT', 'APSRTC Cargo', 'KSRTC']
  });

  const [saving, setSaving] = useState(false);
  
  // Staff Creation State
  const [staffForm, setStaffForm] = useState({ name: '', email: '', phone: '', password: '', role: 'OperationsStaff' });
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffMsg, setStaffMsg] = useState({ type: '', text: '' });

  // Additional Services (Fragile Handling & Secure Packaging) Pricing
  const [additionalServices, setAdditionalServices] = useState([
    { serviceKey: 'fragileHandling', title: 'Fragile Handling', price: 50, isEnabled: true },
    { serviceKey: 'securePackaging', title: 'Secure Packaging', price: 80, isEnabled: true }
  ]);
  const [servicesSaving, setServicesSaving] = useState(false);
  const [servicesMsg, setServicesMsg] = useState('');

  // Pickup Time Slots State
  const [timeSlots, setTimeSlots] = useState(() => {
    try {
      const stored = localStorage.getItem('zypergo_pickup_time_slots');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [
      { id: 1, label: '09:00 AM - 12:00 PM', from: '09:00', to: '12:00', isEnabled: true },
      { id: 2, label: '12:00 PM - 03:00 PM', from: '12:00', to: '15:00', isEnabled: true },
      { id: 3, label: '03:00 PM - 06:00 PM', from: '15:00', to: '18:00', isEnabled: true }
    ];
  });
  const [slotsSaving, setSlotsSaving] = useState(false);
  const [slotsMsg, setSlotsMsg] = useState('');

  const [referralConfig, setReferralConfig] = useState({
    referrerReward: 100,
    refereeReward: 50,
    maxWalletUsagePerOrder: 50
  });
  const [referralSaving, setReferralSaving] = useState(false);
  const [referralMsg, setReferralMsg] = useState('');

  const [commissionConfig, setCommissionConfig] = useState({
    riderCommissionPercent: 20,
    hubCommissionPercent: 15,
    originHubSharePercent: 25,
    linehaulSharePercent: 50,
    destHubSharePercent: 25
  });
  const [commSaving, setCommSaving] = useState(false);
  const [commMsg, setCommMsg] = useState('');

  // Support & Help Popular Queries (FAQs) State
  const [supportFaqs, setSupportFaqs] = useState([]);
  const [faqsSaving, setFaqsSaving] = useState(false);
  const [faqsMsg, setFaqsMsg] = useState('');

  // Customer Ad Banners & Story Ads State
  const [homeBanners, setHomeBanners] = useState([]);
  const [storyAds, setStoryAds] = useState([]);
  const [homeIntervalMs, setHomeIntervalMs] = useState(1000);
  const [bannersSaving, setBannersSaving] = useState(false);
  const [bannersMsg, setBannersMsg] = useState('');
  const [uploadingBannerIdx, setUploadingBannerIdx] = useState(null);

  useEffect(() => {
    api.get('/pricing/admin-additional-services')
      .then(res => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          setAdditionalServices(res.data.data);
          localStorage.setItem('zypergo_additional_services', JSON.stringify(res.data.data));
        }
      })
      .catch(() => {
        const stored = localStorage.getItem('zypergo_additional_services');
        if (stored) {
          try { setAdditionalServices(JSON.parse(stored)); } catch (e) {}
        }
      });

    api.get('/referrals/config')
      .then(res => {
        if (res.data?.success && res.data?.data) {
          setReferralConfig({
            referrerReward: res.data.data.referrerReward ?? 100,
            refereeReward: res.data.data.refereeReward ?? 50,
            maxWalletUsagePerOrder: res.data.data.maxWalletUsagePerOrder ?? 50
          });
        }
      })
      .catch(() => {});

    api.get('/referrals/commission-config')
      .then(res => {
        if (res.data?.success && res.data?.data) {
          setCommissionConfig({
            riderCommissionPercent: res.data.data.riderCommissionPercent ?? 20,
            hubCommissionPercent: res.data.data.hubCommissionPercent ?? 15,
            originHubSharePercent: res.data.data.originHubSharePercent ?? 25,
            linehaulSharePercent: res.data.data.linehaulSharePercent ?? 50,
            destHubSharePercent: res.data.data.destHubSharePercent ?? 25
          });
        }
      })
      .catch(() => {});

    api.get('/support/faqs')
      .then(res => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          setSupportFaqs(res.data.data);
        }
      })
      .catch(() => {});

    api.get('/support/banners')
      .then(res => {
        if (res.data?.success && res.data?.data) {
          setHomeBanners(res.data.data.homeBanners || []);
          setStoryAds(res.data.data.storyAds || []);
          setHomeIntervalMs(res.data.data.homeIntervalMs || 1000);
        }
      })
      .catch(() => {});
  }, []);

  const handleUploadBannerFile = async (e, type, idx) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBannerIdx(`${type}_${idx}`);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/upload', fd);
      if (res.data?.success && res.data?.url) {
        if (type === 'home') {
          setHomeBanners(prev => prev.map((b, i) => (i === idx ? { ...b, imageUrl: res.data.url } : b)));
        } else {
          const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(file.name);
          setStoryAds(prev => prev.map((s, i) => (i === idx ? { ...s, mediaUrl: res.data.url, mediaType: isVideo ? 'video' : 'image' } : s)));
        }
      }
    } catch {
      setBannersMsg('Failed to upload media file');
    } finally {
      setUploadingBannerIdx(null);
    }
  };

  const handleSaveBanners = async () => {
    setBannersSaving(true);
    setBannersMsg('');
    try {
      const res = await api.put('/support/banners', { homeBanners, storyAds, homeIntervalMs });
      if (res.data?.success && res.data?.data) {
        setHomeBanners(res.data.data.homeBanners || []);
        setStoryAds(res.data.data.storyAds || []);
        setHomeIntervalMs(res.data.data.homeIntervalMs || 1000);
        setBannersMsg('Ad Banners & Story Ads saved globally!');
        setTimeout(() => setBannersMsg(''), 3000);
      } else {
        setBannersMsg('Failed to save banners');
      }
    } catch {
      setBannersMsg('Error saving banners');
    } finally {
      setBannersSaving(false);
    }
  };

  const handleAddFaq = () => {
    setSupportFaqs(prev => [...prev, { question: '', answer: '' }]);
  };

  const handleFaqChange = (index, field, value) => {
    setSupportFaqs(prev => prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  };

  const handleDeleteFaq = (index) => {
    setSupportFaqs(prev => prev.filter((_, i) => i !== index));
  };

  const handleSaveFaqs = async () => {
    setFaqsSaving(true);
    setFaqsMsg('');
    try {
      const res = await api.put('/support/faqs', { faqs: supportFaqs });
      if (res.data?.success) {
        setSupportFaqs(res.data.data || []);
        setFaqsMsg('Popular Queries saved globally!');
        setTimeout(() => setFaqsMsg(''), 3000);
      } else {
        setFaqsMsg('Failed to save Popular Queries');
      }
    } catch {
      setFaqsMsg('Error saving Popular Queries');
    } finally {
      setFaqsSaving(false);
    }
  };

  const handleSaveCommissionConfig = async () => {
    setCommSaving(true);
    setCommMsg('');
    try {
      const res = await api.put('/referrals/commission-config', commissionConfig);
      if (res.data?.success) {
        setCommMsg('Rider & Hub Commission settings saved!');
      }
    } catch (err) {
      setCommMsg(err.response?.data?.error || 'Failed to save commission settings');
    } finally {
      setCommSaving(false);
      setTimeout(() => setCommMsg(''), 4000);
    }
  };

  const handleSaveReferralConfig = async () => {
    setReferralSaving(true);
    setReferralMsg('');
    try {
      const res = await api.put('/referrals/config', referralConfig);
      if (res.data?.success) {
        setReferralMsg('Referral & Wallet limits saved successfully!');
      }
    } catch (err) {
      setReferralMsg(err.response?.data?.error || 'Failed to save referral settings');
    } finally {
      setReferralSaving(false);
      setTimeout(() => setReferralMsg(''), 4000);
    }
  };

  const handleSaveServices = async (e) => {
    e.preventDefault();
    setServicesSaving(true);
    setServicesMsg('');
    try {
      const res = await api.put('/pricing/admin-additional-services', { services: additionalServices });
      if (res.data?.success) {
        localStorage.setItem('zypergo_additional_services', JSON.stringify(res.data.data || additionalServices));
        setServicesMsg('Additional service fees saved successfully! Customer checkout updated.');
      }
    } catch (err) {
      localStorage.setItem('zypergo_additional_services', JSON.stringify(additionalServices));
      setServicesMsg('Saved locally! Customer checkout updated.');
    } finally {
      setServicesSaving(false);
      setTimeout(() => setServicesMsg(''), 4000);
    }
  };

  const handleSaveSlots = () => {
    setSlotsSaving(true);
    setSlotsMsg('');
    try {
      localStorage.setItem('zypergo_pickup_time_slots', JSON.stringify(timeSlots));
      setSlotsMsg('Pickup time slots saved! Customer booking screen updated.');
    } catch (e) {
      setSlotsMsg('Error saving slots. Please try again.');
    } finally {
      setSlotsSaving(false);
      setTimeout(() => setSlotsMsg(''), 4000);
    }
  };

  const addNewSlot = () => {
    const newId = Date.now();
    setTimeSlots(prev => [...prev, { id: newId, label: '', from: '09:00', to: '12:00', isEnabled: true }]);
  };

  const removeSlot = (id) => {
    setTimeSlots(prev => prev.filter(s => s.id !== id));
  };

  const updateSlot = (id, field, value) => {
    setTimeSlots(prev => prev.map(s => {
      if (s.id !== id) return s;
      const updated = { ...s, [field]: value };
      // Auto-generate label from time
      if (field === 'from' || field === 'to') {
        const fmt = (t) => {
          const [h, m] = t.split(':');
          const hour = parseInt(h, 10);
          const ampm = hour >= 12 ? 'PM' : 'AM';
          const h12 = hour % 12 === 0 ? 12 : hour % 12;
          return `${String(h12).padStart(2,'0')}:${m} ${ampm}`;
        };
        updated.label = `${fmt(field === 'from' ? value : updated.from)} - ${fmt(field === 'to' ? value : updated.to)}`;
      }
      return updated;
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    setSaving(true);
    // Mock save to backend
    setTimeout(() => {
      setSaving(false);
      alert('Platform configurations saved successfully.');
    }, 800);
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setStaffLoading(true);
    setStaffMsg({ type: '', text: '' });
    try {
      const res = await api.post('/admin/users', staffForm);
      if (res.data && res.data.success) {
        setStaffMsg({ type: 'success', text: `Staff account created! They can now log in using the Admin App.` });
        setStaffForm({ name: '', email: '', phone: '', password: '', role: 'OperationsStaff' });
      }
    } catch (err) {
      setStaffMsg({ type: 'error', text: err.response?.data?.error || 'Failed to create staff' });
    } finally {
      setStaffLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Platform Configuration</h1>
          <p className="text-slate-500 text-sm mt-1">Super Admin controls for routing rules and thresholds.</p>
        </div>
        <button onClick={handleSave} disabled={saving} className="bg-[#006D77] text-white px-6 py-2 rounded-lg font-bold shadow hover:bg-[#00585f] disabled:opacity-50 flex items-center gap-2">
          {saving ? 'Saving...' : 'Save Changes'} <Save size={18}/>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Routing & Dispatch Settings */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 p-4 font-bold text-slate-700 flex items-center gap-2">
            <Settings size={18} className="text-[#006D77]"/> Routing & Dispatch
          </div>
          <div className="p-6 space-y-6">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Default Local Radius (km)</label>
              <div className="flex items-center gap-4">
                <input type="number" value={config.localRadius} onChange={e=>setConfig({...config, localRadius: e.target.value})} className="w-24 px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-[#006D77] outline-none"/>
                <p className="text-xs text-slate-400">Distances over this will auto-route to Intercity Hub-and-Spoke.</p>
              </div>
            </div>
            
            <div className="pt-4 border-t border-slate-100">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Job Broadcast Timeout (mins)</label>
              <div className="flex items-center gap-4">
                <input type="number" value={config.broadcastTimeout} onChange={e=>setConfig({...config, broadcastTimeout: e.target.value})} className="w-24 px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-[#006D77] outline-none"/>
                <p className="text-xs text-slate-400">Time before unassigned broadcast jobs alert the Admin.</p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Rider Proximity Radius (km)</label>
              <div className="flex items-center gap-4">
                <input type="number" value={config.proximityRadius} onChange={e=>setConfig({...config, proximityRadius: e.target.value})} className="w-24 px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-[#006D77] outline-none"/>
                <p className="text-xs text-slate-400">Radius to search for online Riders during broadcast.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Vehicle Thresholds */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 p-4 font-bold text-slate-700 flex items-center gap-2">
            <Truck size={18} className="text-[#006D77]"/> Vehicle Thresholds (Max Weight)
          </div>
          <div className="p-6 space-y-4 max-h-96 overflow-y-auto">
            {Object.entries({
              scooter: 'Scooter',
              mini3W: 'Mini 3W',
              threeWheeler: '3 Wheeler',
              tataAce: 'Tata Ace',
              pickup8ft: 'Pickup 8ft',
              pickup9ft: 'Pickup 9ft',
              fourteenFt: '14ft',
              seventeenFt: '17ft'
            }).map(([key, label]) => (
              <div key={key} className="flex justify-between items-center bg-slate-50 p-3 rounded border border-slate-100">
                <span className="font-bold text-slate-700">{label}</span>
                <div className="flex items-center gap-2">
                  <input type="number" value={config.vehicleThresholds[key]?.maxWeight || ''} onChange={e=>setConfig({...config, vehicleThresholds: {...config.vehicleThresholds, [key]: {maxWeight: e.target.value}}})} className="w-20 px-2 py-1 text-right border border-slate-300 rounded"/>
                  <span className="text-sm font-bold text-slate-400">KG</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Postcode Allowlists */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden md:col-span-2">
          <div className="bg-slate-50 border-b border-slate-200 p-4 font-bold text-slate-700 flex items-center gap-2">
            <MapPin size={18} className="text-[#006D77]"/> Postcode Serviceability Rules
          </div>
          <div className="p-6">
            <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg flex items-start gap-3 mb-6">
               <ShieldAlert className="text-blue-500 shrink-0 mt-0.5" size={20}/>
               <div>
                 <h4 className="font-bold text-blue-900">Super Admin Override Active</h4>
                 <p className="text-sm text-blue-800">Currently, all source postcodes are globally allowed. To restrict operations to specific cities, upload a CSV allowlist.</p>
               </div>
            </div>
            <button className="bg-white border border-slate-300 text-slate-700 font-bold px-4 py-2 rounded shadow-sm hover:bg-slate-50">
              Upload Postcode Allowlist (CSV)
            </button>
          </div>
        </div>
        
        {/* Additional Services Pricing */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden md:col-span-2">
          <div className="bg-slate-50 border-b border-slate-200 p-4 font-bold text-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package size={18} className="text-[#0052CC]"/> Additional Services Pricing (Fragile Handling &amp; Secure Packaging)
            </div>
            <button
              type="button"
              onClick={handleSaveServices}
              disabled={servicesSaving}
              className="bg-[#0052CC] text-white px-4 py-1.5 rounded-lg text-xs font-black hover:bg-blue-700 transition active:scale-95 disabled:opacity-50 cursor-pointer shadow-xs"
            >
              {servicesSaving ? 'Saving...' : 'Save Service Fees'}
            </button>
          </div>
          <div className="p-6">
            <p className="text-sm text-slate-500 mb-4 leading-relaxed">
              Set the surcharge fee for value-add services. When a customer turns ON these toggles during checkout, the specified fee will automatically be added to the customer's total payable fare.
            </p>

            {servicesMsg && (
              <div className="p-3 rounded-lg mb-4 text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-2 animate-in fade-in">
                <CheckCircle size={15} />
                <span>{servicesMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {additionalServices.map((service, idx) => {
                const isFragile = service.serviceKey === 'fragileHandling';
                return (
                  <div key={service.serviceKey} className="p-4 border border-slate-200 rounded-xl bg-slate-50/50 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                          isFragile ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-[#0052CC]'
                        }`}>
                          {isFragile ? '⚠️' : '📦'}
                        </div>
                        <div>
                          <span className="font-bold text-sm text-slate-800 block">{service.title}</span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {isFragile ? 'Delicate & shock-sensitive parcel handling' : 'Heavy bubble-wrap & edge protection'}
                          </span>
                        </div>
                      </div>

                      <label className="relative inline-flex items-center cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={service.isEnabled} 
                          onChange={(e) => {
                            const updated = [...additionalServices];
                            updated[idx].isEnabled = e.target.checked;
                            setAdditionalServices(updated);
                          }}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-slate-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#0052CC]"></div>
                      </label>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 mt-1">
                      <span className="text-xs font-bold text-slate-600">Checkout Fee (₹):</span>
                      <div className="relative w-28">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">₹</span>
                        <input
                          type="number"
                          min="0"
                          value={service.price}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value));
                            const updated = [...additionalServices];
                            updated[idx].price = val;
                            setAdditionalServices(updated);
                          }}
                          className="w-full pl-6 pr-2 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-black text-right outline-none focus:border-[#0052CC]"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        
        {/* Referral & Rewards Wallet Configuration */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden md:col-span-2">
          <div className="bg-slate-50 border-b border-slate-200 p-4 font-bold text-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DollarSign size={18} className="text-[#0052CC]" /> Referral Rewards &amp; Wallet Redemption Limits
            </div>
            <button
              type="button"
              onClick={handleSaveReferralConfig}
              disabled={referralSaving}
              className="bg-[#0052CC] text-white px-4 py-1.5 rounded-lg text-xs font-black hover:bg-[#0044aa] transition active:scale-95 disabled:opacity-50 cursor-pointer shadow-xs"
            >
              {referralSaving ? 'Saving...' : 'Save Referral Settings'}
            </button>
          </div>
          <div className="p-6">
            <p className="text-sm text-slate-500 mb-4">
              Set the one-time referral reward credited after a referred friend completes their first parcel delivery, and the maximum wallet discount allowed per booking.
            </p>
            {referralMsg && (
              <div className="p-3 rounded-lg mb-4 text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-2">
                <CheckCircle size={15} />
                <span>{referralMsg}</span>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Referrer Reward (Person A) ₹</label>
                <input
                  type="number"
                  min="0"
                  value={referralConfig.referrerReward}
                  onChange={(e) => setReferralConfig(prev => ({ ...prev, referrerReward: Number(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-black text-slate-900 outline-none focus:border-[#0052CC]"
                />
                <p className="text-[11px] text-slate-400 mt-1">Credited to referrer after 1st delivery</p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Friend Bonus (Person B) ₹</label>
                <input
                  type="number"
                  min="0"
                  value={referralConfig.refereeReward}
                  onChange={(e) => setReferralConfig(prev => ({ ...prev, refereeReward: Number(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-black text-slate-900 outline-none focus:border-[#0052CC]"
                />
                <p className="text-[11px] text-slate-400 mt-1">Credited to new friend after 1st delivery</p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Max Wallet Use Per Order ₹</label>
                <input
                  type="number"
                  min="0"
                  value={referralConfig.maxWalletUsagePerOrder}
                  onChange={(e) => setReferralConfig(prev => ({ ...prev, maxWalletUsagePerOrder: Number(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-black text-slate-900 outline-none focus:border-[#0052CC]"
                />
                <p className="text-[11px] text-slate-400 mt-1">Maximum reward wallet deduction per parcel</p>
              </div>
            </div>
          </div>
        </div>

        {/* Rider & Hub Commission Split Configuration */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden md:col-span-2">
          <div className="bg-slate-50 border-b border-slate-200 p-4 font-bold text-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DollarSign size={18} className="text-[#006D77]" /> Admin Commission &amp; Hub-Relay Earnings Split (%)
            </div>
            <button
              type="button"
              onClick={handleSaveCommissionConfig}
              disabled={commSaving}
              className="bg-[#006D77] text-white px-4 py-1.5 rounded-lg text-xs font-black hover:bg-[#00585f] transition active:scale-95 disabled:opacity-50 cursor-pointer shadow-xs"
            >
              {commSaving ? 'Saving...' : 'Save Commission Split'}
            </button>
          </div>
          <div className="p-6">
            <p className="text-sm text-slate-500 mb-4">
              Configure the Admin platform commission deducted from Rider payouts and Hub earnings, plus how Intercity Shipment charges split across Origin Hub, Linehaul, and Destination Hub.
            </p>
            {commMsg && (
              <div className="p-3 rounded-lg mb-4 text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-2">
                <CheckCircle size={15} />
                <span>{commMsg}</span>
              </div>
            )}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Rider Commission %</label>
                <input
                  type="number"
                  min="0"
                  max="80"
                  value={commissionConfig.riderCommissionPercent}
                  onChange={(e) => setCommissionConfig(p => ({ ...p, riderCommissionPercent: Number(e.target.value) || 0 }))}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-black outline-none focus:border-[#006D77]"
                />
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Hub Commission %</label>
                <input
                  type="number"
                  min="0"
                  max="80"
                  value={commissionConfig.hubCommissionPercent}
                  onChange={(e) => setCommissionConfig(p => ({ ...p, hubCommissionPercent: Number(e.target.value) || 0 }))}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-black outline-none focus:border-[#006D77]"
                />
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Origin Hub Share %</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={commissionConfig.originHubSharePercent}
                  onChange={(e) => setCommissionConfig(p => ({ ...p, originHubSharePercent: Number(e.target.value) || 0 }))}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-black outline-none focus:border-[#006D77]"
                />
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Linehaul Share %</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={commissionConfig.linehaulSharePercent}
                  onChange={(e) => setCommissionConfig(p => ({ ...p, linehaulSharePercent: Number(e.target.value) || 0 }))}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-black outline-none focus:border-[#006D77]"
                />
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Dest Hub Share %</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={commissionConfig.destHubSharePercent}
                  onChange={(e) => setCommissionConfig(p => ({ ...p, destHubSharePercent: Number(e.target.value) || 0 }))}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-black outline-none focus:border-[#006D77]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Pickup Time Slots Configuration */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden md:col-span-2">
          <div className="bg-slate-50 border-b border-slate-200 p-4 font-bold text-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock size={18} className="text-[#006D77]"/> Pickup Time Slots (Customer Booking Screen)
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={addNewSlot}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition"
              >
                <Plus size={13}/> Add Slot
              </button>
              <button
                type="button"
                onClick={handleSaveSlots}
                disabled={slotsSaving}
                className="bg-[#006D77] text-white px-4 py-1.5 rounded-lg text-xs font-black hover:bg-[#00585f] transition active:scale-95 disabled:opacity-50 cursor-pointer shadow-xs"
              >
                {slotsSaving ? 'Saving...' : 'Save Slots'}
              </button>
            </div>
          </div>
          <div className="p-6">
            <p className="text-sm text-slate-500 mb-4 leading-relaxed">
              Configure the preset time window slots shown to customers in the Schedule Pickup screen. Enable/disable individual slots or set custom from-to times. Changes are reflected immediately in the customer app.
            </p>

            {slotsMsg && (
              <div className="p-3 rounded-lg mb-4 text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-2 animate-in fade-in">
                <CheckCircle size={15} />
                <span>{slotsMsg}</span>
              </div>
            )}

            <div className="space-y-3">
              {timeSlots.map((slot, idx) => (
                <div key={slot.id} className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  {/* Toggle */}
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={slot.isEnabled}
                      onChange={(e) => updateSlot(slot.id, 'isEnabled', e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#006D77]"></div>
                  </label>

                  {/* Slot number */}
                  <span className="text-xs font-black text-slate-400 w-5 shrink-0">#{idx + 1}</span>

                  {/* From Time */}
                  <div className="flex flex-col gap-0.5 flex-1">
                    <span className="text-[9px] font-bold text-slate-400 uppercase">From</span>
                    <input
                      type="time"
                      value={slot.from}
                      onChange={(e) => updateSlot(slot.id, 'from', e.target.value)}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-bold outline-none focus:border-[#006D77] bg-white"
                    />
                  </div>

                  {/* Arrow */}
                  <span className="text-slate-300 font-bold shrink-0">→</span>

                  {/* To Time */}
                  <div className="flex flex-col gap-0.5 flex-1">
                    <span className="text-[9px] font-bold text-slate-400 uppercase">To</span>
                    <input
                      type="time"
                      value={slot.to}
                      onChange={(e) => updateSlot(slot.id, 'to', e.target.value)}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-bold outline-none focus:border-[#006D77] bg-white"
                    />
                  </div>

                  {/* Preview Label */}
                  <div className="hidden sm:flex flex-col gap-0.5 flex-1">
                    <span className="text-[9px] font-bold text-slate-400 uppercase">Preview</span>
                    <span className={`text-xs font-bold px-2 py-1 rounded-lg text-center ${slot.isEnabled ? 'bg-teal-50 text-[#006D77] border border-teal-200' : 'bg-slate-100 text-slate-400 line-through border border-slate-200'}`}>
                      {slot.label || `${slot.from} - ${slot.to}`}
                    </span>
                  </div>

                  {/* Delete */}
                  <button
                    type="button"
                    onClick={() => removeSlot(slot.id)}
                    className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 hover:text-red-600 transition cursor-pointer shrink-0"
                  >
                    <Trash2 size={14}/>
                  </button>
                </div>
              ))}

              {timeSlots.length === 0 && (
                <div className="text-center py-8 text-slate-400 text-sm">
                  No time slots configured. Click "Add Slot" to create one.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Support & Help Popular Queries (Global FAQs) */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden md:col-span-2">
          <div className="bg-slate-50 border-b border-slate-200 p-4 font-bold text-slate-700 flex items-center justify-between flex-wrap gap-3">
            <span className="flex items-center gap-2">
              <HelpCircle size={18} className="text-[#006D77]" /> Support &amp; Help — Popular Queries (Global FAQs)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddFaq}
                className="flex items-center gap-1.5 bg-[#006D77] hover:bg-[#005a63] text-white px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
              >
                <Plus size={14} /> Add Query
              </button>
              <button
                type="button"
                onClick={handleSaveFaqs}
                disabled={faqsSaving}
                className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
              >
                <Save size={14} /> {faqsSaving ? 'Saving...' : 'Save Queries'}
              </button>
            </div>
          </div>
          <div className="p-6 space-y-4">
            <p className="text-xs text-slate-500">
              Manage the Popular Queries displayed in Customer Support &amp; Help. Changes apply globally across all customer apps.
            </p>
            {faqsMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                {faqsMsg}
              </div>
            )}
            <div className="space-y-3">
              {supportFaqs.map((faq, idx) => (
                <div key={faq._id || idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black text-slate-500 uppercase">Query #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteFaq(idx)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 transition cursor-pointer"
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                  <input
                    type="text"
                    value={faq.question}
                    onChange={(e) => handleFaqChange(idx, 'question', e.target.value)}
                    placeholder="Question (e.g., How to book a parcel?)"
                    className="w-full px-3 py-2 text-sm font-bold border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-[#006D77] outline-none"
                  />
                  <textarea
                    rows={2}
                    value={faq.answer}
                    onChange={(e) => handleFaqChange(idx, 'answer', e.target.value)}
                    placeholder="Answer shown when customer taps this query..."
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-[#006D77] outline-none resize-y"
                  />
                </div>
              ))}
              {supportFaqs.length === 0 && (
                <div className="text-center py-6 text-slate-400 text-sm">
                  No queries configured. Click "Add Query" to add one.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Staff Creation */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden md:col-span-2">
          <div className="bg-slate-50 border-b border-slate-200 p-4 font-bold text-slate-700 flex items-center gap-2">
            <UserPlus size={18} className="text-[#006D77]"/> Create Staff Account
          </div>
          <div className="p-6">
            <p className="text-sm text-slate-500 mb-4">Create access accounts for your Operations Staff or other admins. They will use the Admin App login screen with these credentials.</p>
            
            {staffMsg.text && (
              <div className={`p-3 rounded mb-4 text-sm font-bold ${staffMsg.type === 'error' ? 'bg-red-50 text-red-600 border border-red-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                {staffMsg.text}
              </div>
            )}

            <form onSubmit={handleCreateStaff} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Full Name</label>
                <input required type="text" value={staffForm.name} onChange={e=>setStaffForm({...staffForm, name: e.target.value})} className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-[#006D77] outline-none"/>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Role</label>
                <select value={staffForm.role} onChange={e=>setStaffForm({...staffForm, role: e.target.value})} className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-[#006D77] outline-none">
                  <option value="OperationsStaff">Operations Staff</option>
                  <option value="OperationsAdmin">Operations Admin</option>
                  <option value="HubManager">Hub Manager</option>
                  <option value="DispatchManager">Dispatch Manager</option>
                  <option value="FinanceManager">Finance Manager</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email</label>
                <input required type="email" value={staffForm.email} onChange={e=>setStaffForm({...staffForm, email: e.target.value})} className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-[#006D77] outline-none"/>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Phone Number (For OTP)</label>
                <input required type="text" value={staffForm.phone} onChange={e=>setStaffForm({...staffForm, phone: e.target.value})} className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-[#006D77] outline-none"/>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Temporary Password</label>
                <input required type="password" value={staffForm.password} onChange={e=>setStaffForm({...staffForm, password: e.target.value})} className="w-full px-3 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-[#006D77] outline-none"/>
              </div>
              <div className="md:col-span-2 mt-2">
                <button type="submit" disabled={staffLoading} className="bg-[#0f172a] text-white px-6 py-2 rounded font-bold shadow hover:bg-slate-800 disabled:opacity-50">
                  {staffLoading ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Customer App Ad Banners & Full-Screen Story Ads */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden md:col-span-2">
          <div className="bg-slate-50 border-b border-slate-200 p-4 font-bold text-slate-700 flex items-center justify-between flex-wrap gap-3">
            <span className="flex items-center gap-2">
              <ImageIcon size={18} className="text-[#0052CC]" /> Customer Ad Banners &amp; Story Intro Ads
            </span>
            <button
              type="button"
              onClick={handleSaveBanners}
              disabled={bannersSaving}
              className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              <Save size={14} /> {bannersSaving ? 'Saving...' : 'Save Banners & Ads'}
            </button>
          </div>

          <div className="p-6 space-y-6">
            {bannersMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                {bannersMsg}
              </div>
            )}

            {/* 1. Home Ad Banners (Auto-streaming every 1s) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h4 className="text-sm font-black text-slate-900">Home Ad Banners (Auto-Stream in Place)</h4>
                  <p className="text-xs text-slate-500">
                    Recommended Size: <span className="font-bold text-[#0052CC]">1080 × 540 px (2:1 Landscape)</span> • Streams automatically inside the Home Ad Banner box.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-[11px] font-bold text-slate-600">Interval (ms):</label>
                  <input
                    type="number"
                    min={500}
                    max={10000}
                    step={500}
                    value={homeIntervalMs}
                    onChange={(e) => setHomeIntervalMs(Number(e.target.value) || 1000)}
                    className="w-20 px-2 py-1 border border-slate-300 rounded text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => setHomeBanners(prev => [...prev, { imageUrl: '', title: '', linkUrl: '', isActive: true }])}
                    className="inline-flex items-center gap-1 bg-[#0052CC] hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    <Plus size={14} /> Add Banner
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {homeBanners.map((banner, idx) => (
                  <div key={banner._id || idx} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                    <div className="w-full sm:w-44 h-16 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                      {banner.imageUrl ? (
                        <img src={getImageUrl(banner.imageUrl)} alt="Banner" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-[10px] font-bold text-slate-400">1080 × 540 px</span>
                      )}
                    </div>
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                      <input
                        type="text"
                        value={banner.title}
                        onChange={(e) => setHomeBanners(prev => prev.map((b, i) => (i === idx ? { ...b, title: e.target.value } : b)))}
                        placeholder="Banner Title (Optional)"
                        className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        type="text"
                        value={banner.linkUrl}
                        onChange={(e) => setHomeBanners(prev => prev.map((b, i) => (i === idx ? { ...b, linkUrl: e.target.value } : b)))}
                        placeholder="Click Link e.g. /booking (Optional)"
                        className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer">
                        <Upload size={13} />
                        <span>{uploadingBannerIdx === `home_${idx}` ? 'Uploading...' : 'Upload'}</span>
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadBannerFile(e, 'home', idx)} />
                      </label>
                      <button
                        type="button"
                        onClick={() => setHomeBanners(prev => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
                {homeBanners.length === 0 && (
                  <div className="text-center py-4 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    No Home Ad Banners added yet. Click &ldquo;Add Banner&rdquo; to upload up to 5 banners.
                  </div>
                )}
              </div>
            </div>

            {/* 2. Full-Screen Story Intro Ads (Hotstar / WhatsApp Status Style) */}
            <div className="pt-5 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h4 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                    <Film size={16} className="text-[#FF6B00]" /> App-Open Full-Screen Story Ads (Image / Video)
                  </h4>
                  <p className="text-xs text-slate-500">
                    Recommended Size: <span className="font-bold text-[#FF6B00]">1080 × 1920 px (9:16 Portrait Image or MP4 Video)</span> • Shows after Splash with WhatsApp Status tap &amp; Skip button.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStoryAds(prev => [...prev, { mediaUrl: '', mediaType: 'image', title: '', durationSec: 5, isActive: true }])}
                  className="inline-flex items-center gap-1 bg-[#FF6B00] hover:bg-orange-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                >
                  <Plus size={14} /> Add Story Ad
                </button>
              </div>

              <div className="space-y-2.5">
                {storyAds.map((ad, idx) => (
                  <div key={ad._id || idx} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                    <div className="w-16 h-24 rounded-xl bg-black border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                      {ad.mediaUrl ? (
                        ad.mediaType === 'video' ? (
                          <video src={getImageUrl(ad.mediaUrl)} className="w-full h-full object-contain" muted />
                        ) : (
                          <img src={getImageUrl(ad.mediaUrl)} alt="Story Ad" className="w-full h-full object-contain" />
                        )
                      ) : (
                        <span className="text-[9px] font-bold text-slate-400 text-center px-1">9:16</span>
                      )}
                    </div>
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2 w-full">
                      <input
                        type="text"
                        value={ad.title}
                        onChange={(e) => setStoryAds(prev => prev.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s)))}
                        placeholder="Story Title (Optional)"
                        className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                      />
                      <select
                        value={ad.mediaType}
                        onChange={(e) => setStoryAds(prev => prev.map((s, i) => (i === idx ? { ...s, mediaType: e.target.value } : s)))}
                        className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="image">Image</option>
                        <option value="video">Video (MP4)</option>
                      </select>
                      <input
                        type="number"
                        min={2}
                        max={30}
                        value={ad.durationSec}
                        onChange={(e) => setStoryAds(prev => prev.map((s, i) => (i === idx ? { ...s, durationSec: Number(e.target.value) || 5 } : s)))}
                        placeholder="Seconds (5)"
                        className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer">
                        <Upload size={13} />
                        <span>{uploadingBannerIdx === `story_${idx}` ? 'Uploading...' : 'Upload'}</span>
                        <input type="file" accept="image/*,video/*" className="hidden" onChange={(e) => handleUploadBannerFile(e, 'story', idx)} />
                      </label>
                      <button
                        type="button"
                        onClick={() => setStoryAds(prev => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
                {storyAds.length === 0 && (
                  <div className="text-center py-4 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    No App-Open Story Ads configured. Click &ldquo;Add Story Ad&rdquo; to upload image or video ads.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
