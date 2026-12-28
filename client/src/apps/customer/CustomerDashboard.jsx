import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  MapPin, Bell, Package, Calendar, Map, FileText, ChevronRight, 
  CheckCircle2, Clock, Truck, ChevronDown, ArrowRight, X, Search, Sparkles, Navigation, Gift
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import api from '../../api';
import { ZYPERGO_LOGO } from '../../assets/logoDataUri';
import { reverseGeocode } from '../../utils/locationService';
import { requestForegroundLocationConsent } from '../../utils/locationDisclosure';
import { getImageUrl } from '../../utils/imageUrl';
import { getCachedMediaUrl, warmMediaCache } from '../../utils/mediaCache';
import { getCachedShipments, setCachedShipments } from '../../utils/customerDataCache';
import PinLocationModal from '../../components/common/PinLocationModal';
import { createLiveVehicleMarkerIcon } from '../../utils/mapVehicleIcons';

// Custom dynamic captain vehicle icon (Realistic Bike, 3W, Tata Ace, Truck)
const createRiderIcon = (heading = 45, vehicleType = 'Bike') => {
  return createLiveVehicleMarkerIcon(vehicleType, heading, 42);
};

// Pulsing user beacon icon
const createUserIcon = () => {
  return L.divIcon({
    className: 'custom-user-icon',
    html: `
      <div class="relative flex items-center justify-center">
        <div class="w-4 h-4 rounded-full bg-[#0052CC] border-2 border-white shadow-lg z-10"></div>
        <div class="absolute w-8 h-8 rounded-full bg-[#0052CC]/30 animate-ping"></div>
        <div class="absolute w-12 h-12 rounded-full bg-[#0052CC]/15"></div>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });
};

function RecenterMap({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] && center[1]) {
      map.setView(center, map.getZoom(), { animate: true });
    }
  }, [center, map]);
  return null;
}

export default function CustomerDashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState({ name: 'Customer' });
  const [recentOrders, setRecentOrders] = useState(() => getCachedShipments().data.slice(0, 5));
  const [loading, setLoading] = useState(() => !getCachedShipments().hit);
  const [homeBanners, setHomeBanners] = useState(() => {
    try {
      const raw = localStorage.getItem('zypergo_home_banners_cache');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.banners)) return parsed.banners;
      }
    } catch {}
    return [];
  });
  const [bannerIntervalMs, setBannerIntervalMs] = useState(() => {
    try {
      const raw = localStorage.getItem('zypergo_home_banners_cache');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.intervalMs) return Math.max(500, Number(parsed.intervalMs) || 1000);
      }
    } catch {}
    return 1000;
  });
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const [resolvedBannerUrls, setResolvedBannerUrls] = useState({});
  const [unreadNotifCount, setUnreadNotifCount] = useState(() => {
    try {
      const stored = localStorage.getItem('zypergo_customer_notifications');
      if (stored) {
        const parsed = JSON.parse(stored);
        return Array.isArray(parsed) ? parsed.filter(n => n.unread).length : 0;
      }
    } catch (e) {}
    return 0;
  });

  useEffect(() => {
    const syncUnread = (e) => {
      if (typeof e?.detail?.count === 'number') {
        setUnreadNotifCount(e.detail.count);
        return;
      }
      try {
        const stored = localStorage.getItem('zypergo_customer_notifications');
        const parsed = stored ? JSON.parse(stored) : [];
        setUnreadNotifCount(Array.isArray(parsed) ? parsed.filter(n => n.unread).length : 0);
      } catch (err) {}
    };
    window.addEventListener('zypergo_customer_notifications_changed', syncUnread);
    window.addEventListener('storage', syncUnread);
    return () => {
      window.removeEventListener('zypergo_customer_notifications_changed', syncUnread);
      window.removeEventListener('storage', syncUnread);
    };
  }, []);
  
  // User GPS coordinates (Defaults to Hyderabad, updates via GPS)
  const [userCoords, setUserCoords] = useState([17.3850, 78.4867]);
  const [userLocationName, setUserLocationName] = useState('Hyderabad, Telangana');
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinnedLocation, setPinnedLocation] = useState(() => {
    try {
      const saved = localStorage.getItem('zypergo_customer_location');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });

  useEffect(() => {
    const userData = localStorage.getItem('zypergo_user');
    if (userData) {
      setUser(JSON.parse(userData));
    }
    
    // Load saved pin if available; if new user has no pinned location yet, auto-open PinLocationModal once
    let pinTimer = null;
    const savedPin = localStorage.getItem('zypergo_customer_location');
    if (savedPin) {
      try {
        const parsed = JSON.parse(savedPin);
        if (parsed.lat && parsed.lng) {
          setUserCoords([parsed.lat, parsed.lng]);
        }
        if (parsed.formattedAddress) {
          setUserLocationName(parsed.formattedAddress);
        }
      } catch (e) {}
    } else {
      // Wait briefly so dashboard paints cleanly before showing the Pin Location popup
      pinTimer = setTimeout(() => {
        setShowPinModal(true);
      }, 350);
    }

    // Fetch Admin-configured Home Ad Banners & persist in Cache Storage for 0ms render
    api.get('/support/banners')
      .then((res) => {
        const list = (res.data?.data?.homeBanners || []).filter((b) => b.isActive !== false && b.imageUrl);
        const ms = Math.max(500, Number(res.data?.data?.homeIntervalMs) || 1000);
        setHomeBanners(list);
        setBannerIntervalMs(ms);
        try {
          localStorage.setItem('zypergo_home_banners_cache', JSON.stringify({ banners: list, intervalMs: ms }));
        } catch {}
        warmMediaCache(list.map((b) => b.imageUrl));
        Promise.all(
          list.map(async (b) => [b.imageUrl, await getCachedMediaUrl(b.imageUrl)])
        ).then((entries) => {
          setResolvedBannerUrls((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
        }).catch(() => {});
      })
      .catch(() => {});

    // Fetch recent orders (do NOT auto-request GPS on startup/mount — Play Store Policy)
    const fetchOrders = async () => {
      try {
        const res = await api.get('/bookings/my-bookings');
        if (res.data.success && Array.isArray(res.data.data)) {
          setCachedShipments(res.data.data);
          setRecentOrders(res.data.data.slice(0, 5));
        } else if (!getCachedShipments().hit) {
          setRecentOrders([]);
        }
      } catch (err) {
        console.error("Failed to fetch orders", err);
        if (!getCachedShipments().hit) {
          setRecentOrders([]);
        }
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, []);

  // Real-time online nearby captains from database
  const [realNearbyCaptains, setRealNearbyCaptains] = useState([]);

  useEffect(() => {
    if (!userCoords || !userCoords[0] || !userCoords[1]) return;
    let isMounted = true;

    const fetchCaptains = async () => {
      try {
        const res = await api.get(`/rider/nearby?lat=${userCoords[0]}&lng=${userCoords[1]}&radius=15`);
        if (isMounted && res.data?.success) {
          setRealNearbyCaptains(res.data.data || []);
        }
      } catch (e) {
        // Silently ignore network errors
      }
    };

    fetchCaptains();
    const interval = setInterval(fetchCaptains, 15000); // 15s live refresh

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [userCoords[0], userCoords[1]]);

  // Resolve cached Home Banner blob URLs immediately on mount
  useEffect(() => {
    if (homeBanners.length === 0) return;
    let mounted = true;
    Promise.all(
      homeBanners.map(async (b) => [b.imageUrl, await getCachedMediaUrl(b.imageUrl)])
    ).then((entries) => {
      if (!mounted) return;
      setResolvedBannerUrls((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
    }).catch(() => {});
    return () => { mounted = false; };
  }, [homeBanners]);

  // Auto-stream Home Ad Banners in-place every 1 second (or configured interval)
  useEffect(() => {
    if (homeBanners.length <= 1) return;
    const timer = setInterval(() => {
      setActiveBannerIdx((prev) => (prev + 1) % homeBanners.length);
    }, bannerIntervalMs);
    return () => clearInterval(timer);
  }, [homeBanners.length, bannerIntervalMs]);

  const handleRecenter = async () => {
    const allowed = await requestForegroundLocationConsent();
    if (!allowed) return;
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        setUserCoords([pos.coords.latitude, pos.coords.longitude]);
      });
    }
  };

  const getStatusBadge = (status = '') => {
    const s = status.toUpperCase();
    if (s.includes('CONFIRMED') || s.includes('CREATED')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-black tracking-wide uppercase bg-blue-50 text-[#0052CC]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0052CC]"></span>
          BOOKING CONFIRMED
        </span>
      );
    }
    if (s.includes('PICKED')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-black tracking-wide uppercase bg-orange-50 text-[#FF6B00]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#FF6B00]"></span>
          PICKED UP
        </span>
      );
    }
    if (s.includes('TRANSIT') || s.includes('HUB') || s.includes('OUT FOR DELIVERY')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-black tracking-wide uppercase bg-blue-50 text-[#0052CC]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0052CC]"></span>
          IN TRANSIT
        </span>
      );
    }
    if (s.includes('DELIVERED')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-black tracking-wide uppercase bg-emerald-50 text-emerald-600">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
          DELIVERED
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-black tracking-wide uppercase bg-slate-100 text-slate-700">
        <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
        {status}
      </span>
    );
  };

  const getOrderIcon = (status = '') => {
    const s = status.toUpperCase();
    if (s.includes('CONFIRMED')) {
      return (
        <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0052CC] shrink-0">
          <Package size={18} />
        </div>
      );
    }
    if (s.includes('PICKED')) {
      return (
        <div className="w-10 h-10 rounded-full bg-orange-50 border border-orange-100 flex items-center justify-center text-[#FF6B00] shrink-0">
          <Truck size={18} />
        </div>
      );
    }
    return (
      <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0052CC] shrink-0">
        <Truck size={18} />
      </div>
    );
  };

  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 font-sans text-slate-900">
      
      {/* Top App Bar with Bigger Logo and Removed Hamburger Menu (Mobile only; Desktop uses CustomerApp unified header) */}
      <div className="md:hidden bg-white px-4 py-3 sticky top-0 z-20 shadow-xs flex items-center justify-between border-b border-slate-100">
        <div className="flex items-center">
          <img 
            src={ZYPERGO_LOGO} 
            alt="ZyperGo" 
            loading="eager"
            decoding="sync"
            className="h-7.5 sm:h-8 w-auto max-w-[110px] object-contain cursor-pointer drop-shadow-xs transition-transform active:scale-95" 
            onClick={() => navigate('/dashboard')}
          />
        </div>

        <div className="flex items-center gap-2">
          {/* Current City Pill */}
          <div 
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-blue-200 bg-blue-50/70 text-slate-800 shadow-2xs max-w-[170px]"
            title={userLocationName}
          >
            <MapPin size={14} className="text-[#0052CC] shrink-0" />
            <div className="text-left truncate">
              <span className="text-xs font-black text-slate-900 block truncate">
                {userLocationName.split(',')[0]}
              </span>
            </div>
          </div>

          {/* Notification Bell */}
          <button 
            onClick={() => navigate('/notifications')}
            className="relative p-2 rounded-full text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            title="Notifications"
          >
            <Bell size={20} />
            {unreadNotifCount > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 bg-[#FF6B00] text-white text-[9px] font-black rounded-full flex items-center justify-center border-2 border-white shadow-xs">
                {unreadNotifCount}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="max-w-md md:max-w-4xl mx-auto px-4 pt-4 space-y-4">
        
        {/* Rapido-Style Live Interactive Map View */}
        <div className="relative rounded-3xl overflow-hidden shadow-md border border-slate-200/90 bg-slate-100 h-[290px] w-full">
          <MapContainer 
            center={userCoords} 
            zoom={14} 
            zoomControl={false}
            scrollWheelZoom={false}
            attributionControl={false}
            style={{ height: '100%', width: '100%', zIndex: 0 }}
          >
            <TileLayer 
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" 
            />
            <RecenterMap center={userCoords} />

            {/* User Current Location Marker */}
            <Marker position={userCoords} icon={createUserIcon()} />

            {/* Real-time Online Nearby Captains */}
            {realNearbyCaptains.map((c, idx) => (
              <Marker
                key={c.id || idx}
                position={[c.lat, c.lng]}
                icon={createRiderIcon(45 + (idx * 60) % 360, c.vehicleType)}
              >
                <Popup>
                  <div className="text-xs p-1">
                    <p className="font-bold text-slate-900">{c.name}</p>
                    <p className="text-slate-500 text-[11px]">{c.vehicleType} &bull; {c.distanceKm} km</p>
                    <p className="text-emerald-600 font-bold text-[11px]">⚡ ~{c.etaText} away</p>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>

          {/* Real-Time Online Captains Floating Badge */}
          {realNearbyCaptains.length > 0 && (
            <div className="absolute bottom-3 left-3 z-10 pointer-events-none">
              <div className="flex items-center gap-1.5 bg-slate-900/90 backdrop-blur-md text-white px-2.5 py-1 rounded-full shadow-lg border border-white/20 text-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span className="font-bold text-[11px]">⚡ {realNearbyCaptains.length} Captain{realNearbyCaptains.length > 1 ? 's' : ''} online nearby</span>
              </div>
            </div>
          )}

          {/* Top Right Recenter Button */}
          <div className="absolute top-3 right-3 z-10">
            <button 
              type="button"
              onClick={handleRecenter}
              className="w-9 h-9 bg-white/95 hover:bg-white text-slate-800 rounded-full shadow-lg border border-slate-200 flex items-center justify-center transition-all active:scale-90 cursor-pointer"
              title="Recenter to my location"
            >
              <Navigation size={17} className="text-[#0052CC]" />
            </button>
          </div>

          {/* Floating Bottom Rapido-Style Cards */}
          <div className="absolute bottom-3 left-3 right-3 z-10 space-y-2">
            {/* Pinned Location Status Bar */}
            <div 
              onClick={() => setShowPinModal(true)}
              className="bg-white/95 backdrop-blur-md rounded-2xl p-2.5 shadow-xl border border-slate-100 flex items-center justify-between cursor-pointer hover:bg-white transition-all active:scale-[0.99] group"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0 mr-2">
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#0052CC] flex items-center justify-center shrink-0 border border-blue-100">
                  <MapPin size={14} />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Pickup Point</p>
                  <p className="text-xs font-black text-slate-900 truncate group-hover:text-[#0052CC] transition-colors">
                    {pinnedLocation?.formattedAddress || userLocationName}
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-blue-50 group-hover:bg-blue-100 text-[#0052CC] text-xs font-black shrink-0 transition-colors">
                {pinnedLocation ? 'Change Pin' : 'Pin Location'}
              </span>
            </div>

            {/* Book Delivery Button */}
            <div 
              onClick={() => navigate('/booking')}
              className="bg-white/95 backdrop-blur-md rounded-2xl p-2.5 shadow-xl border border-slate-100 flex items-center justify-between cursor-pointer hover:bg-white transition-all active:scale-[0.99] group"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-xs font-black shrink-0">
                  <Package size={16} strokeWidth={2.4} />
                </div>
                <div>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Fastest Parcel Delivery</p>
                  <h4 className="text-xs font-black text-slate-900 group-hover:text-[#0052CC] transition-colors">
                    Where are you sending to?
                  </h4>
                </div>
              </div>

              <div className="bg-[#FF6B00] hover:bg-[#E56000] text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm shrink-0">
                <span>Book Now</span>
                <ArrowRight size={13} strokeWidth={2.5} />
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions Section */}
        <div className="pt-1">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-black text-slate-900 tracking-tight">Quick Actions</h3>
            <button 
              onClick={() => navigate('/booking')}
              className="text-xs font-bold text-[#0052CC] hover:underline flex items-center gap-1"
            >
              View All <ArrowRight size={13} />
            </button>
          </div>

          {/* 4 Action Grid Cards */}
          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            
            {/* Send Parcel */}
            <button 
              onClick={() => navigate('/booking')}
              className="bg-white rounded-2xl p-2.5 sm:p-3 border border-slate-100 shadow-xs flex flex-col items-center text-center group hover:border-blue-200 active:scale-95 transition-all cursor-pointer"
            >
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0052CC] mb-1.5 sm:mb-2 group-hover:scale-105 transition-transform">
                <Package size={20} strokeWidth={2.2} />
              </div>
              <span className="text-[10px] sm:text-[11px] font-black text-slate-800 leading-tight">Send Parcel</span>
            </button>

            {/* Schedule Pickup */}
            <button 
              onClick={() => navigate('/booking')}
              className="bg-white rounded-2xl p-2.5 sm:p-3 border border-slate-100 shadow-xs flex flex-col items-center text-center group hover:border-orange-200 active:scale-95 transition-all cursor-pointer"
            >
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-[#FF6B00] mb-1.5 sm:mb-2 group-hover:scale-105 transition-transform">
                <Calendar size={20} strokeWidth={2.2} />
              </div>
              <span className="text-[10px] sm:text-[11px] font-black text-slate-800 leading-tight">Schedule</span>
            </button>

            {/* Track Order */}
            <button 
              onClick={() => navigate('/track')}
              className="bg-white rounded-2xl p-2.5 sm:p-3 border border-slate-100 shadow-xs flex flex-col items-center text-center group hover:border-emerald-200 active:scale-95 transition-all cursor-pointer"
            >
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 mb-1.5 sm:mb-2 group-hover:scale-105 transition-transform">
                <MapPin size={20} strokeWidth={2.2} />
              </div>
              <span className="text-[10px] sm:text-[11px] font-black text-slate-800 leading-tight">Track</span>
            </button>

            {/* Refer & Earn */}
            <button 
              onClick={() => navigate('/refer')}
              className="relative bg-white rounded-2xl p-2.5 sm:p-3 border border-slate-100 shadow-xs flex flex-col items-center text-center group hover:border-indigo-200 active:scale-95 transition-all cursor-pointer"
            >
              <span className="absolute -top-1 -right-0.5 bg-red-500 text-white text-[8px] font-black px-1.5 py-0.2 rounded-full uppercase shadow-xs">
                New
              </span>
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-1.5 sm:mb-2 group-hover:scale-105 transition-transform">
                <Gift size={20} strokeWidth={2.2} />
              </div>
              <span className="text-[10px] sm:text-[11px] font-black text-slate-800 leading-tight">Refer &amp; Earn</span>
            </button>

          </div>

          {/* Auto-Streaming Ad Banner (Same size as previous Refer box: 1080x360 / 3:1) */}
          {homeBanners.length > 0 ? (
            <div
              onClick={() => {
                const current = homeBanners[activeBannerIdx % homeBanners.length];
                if (current?.linkUrl) {
                  if (current.linkUrl.startsWith('http')) {
                    window.open(current.linkUrl, '_blank', 'noopener,noreferrer');
                  } else {
                    navigate(current.linkUrl);
                  }
                }
              }}
              className="mt-3.5 relative h-[185px] sm:h-[210px] w-full rounded-lg overflow-hidden border border-slate-200 shadow-xs bg-slate-100 cursor-pointer"
            >
              {homeBanners.map((b, idx) => {
                const isActiveSlide = idx === activeBannerIdx % homeBanners.length;
                return (
                  <div
                    key={b._id || idx}
                    className={`absolute inset-0 w-full h-full transition-opacity duration-300 ${
                      isActiveSlide ? 'opacity-100 z-10' : 'opacity-0 z-0'
                    }`}
                  >
                    <img
                      src={resolvedBannerUrls[b.imageUrl] || getImageUrl(b.imageUrl)}
                      alt={`Banner ${idx + 1}`}
                      loading="eager"
                      decoding="sync"
                      className="w-full h-full object-cover"
                    />
                  </div>
                );
              })}
              {homeBanners.length > 1 && (
                <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/35 px-2 py-1 rounded-full backdrop-blur-xs">
                  {homeBanners.map((b, idx) => (
                    <span
                      key={b._id || idx}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === activeBannerIdx % homeBanners.length ? 'w-4 bg-white' : 'w-1.5 bg-white/50'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-3.5 h-[185px] sm:h-[210px] w-full bg-gradient-to-r from-slate-100 via-blue-50/70 to-teal-50/70 border border-dashed border-slate-300 rounded-lg p-5 flex items-center justify-between">
              <div className="flex-1 pr-3">
                <span className="inline-block bg-[#0052CC]/10 text-[#0052CC] text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider mb-1">
                  Ad Banner
                </span>
                <p className="text-xs font-black text-slate-800">Sponsored Promotions &amp; Offers</p>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  Upload up to 5 banners (1080 × 540 px) from Admin Panel → Settings.
                </p>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-[#0052CC] shrink-0 shadow-2xs">
                <Sparkles size={24} />
              </div>
            </div>
          )}
        </div>

        {/* Recent Orders Section */}
        <div className="pt-2">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-black text-slate-900 tracking-tight">Recent Orders</h3>
            <button 
              onClick={() => navigate('/shipments')}
              className="text-xs font-bold text-[#0052CC] hover:underline flex items-center gap-1"
            >
              View All <ArrowRight size={13} />
            </button>
          </div>

          <div className="space-y-2.5">
            {!loading && recentOrders.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-xs text-center space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-slate-50 border border-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Package size={20} />
                </div>
                <p className="text-xs font-black text-slate-800">No recent orders yet</p>
                <p className="text-[11px] font-medium text-slate-500">
                  Your parcel bookings will appear here once you place an order.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/booking')}
                  className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0052CC] hover:bg-blue-700 text-white text-xs font-black cursor-pointer transition"
                >
                  <span>Book a Parcel</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            ) : (
              recentOrders.map((order) => {
              const trackingNumber = order.trackingId || order._id;
              const routeOrigin = order.pickupLocation?.address?.split(',')[0] || order.origin || 'Origin Hub';
              const routeDest = order.dropLocation?.address?.split(',')[0] || order.destination || 'Destination Hub';
              const dateStr = order.createdAt 
                ? new Date(order.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
                : (order.date || 'Recent');

              return (
                <div 
                  key={order._id}
                  onClick={() => navigate(`/track/${trackingNumber}`)}
                  className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-xs flex items-center justify-between hover:border-blue-200 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    {getOrderIcon(order.status)}
                    <div>
                      <h4 className="text-xs font-black text-slate-900 tracking-tight">
                        Order #{trackingNumber}
                      </h4>
                      <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                        {routeOrigin} <span className="text-slate-300">→</span> {routeDest}
                      </p>
                      <p className="text-[10px] font-medium text-slate-400 mt-0.5 flex items-center gap-1">
                        <Calendar size={11} /> {dateStr}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {getStatusBadge(order.status)}
                    <ChevronRight size={16} className="text-slate-400" />
                  </div>
                </div>
              );
            })
            )}
          </div>
        </div>

      </div>

      {/* Pin Current Location Modal */}
      <PinLocationModal 
        isOpen={showPinModal}
        onClose={() => setShowPinModal(false)}
        initialLocation={pinnedLocation}
        onConfirm={(confirmed) => {
          setPinnedLocation(confirmed);
          localStorage.setItem('zypergo_customer_location', JSON.stringify(confirmed));
          if (confirmed.lat && confirmed.lng) {
            setUserCoords([confirmed.lat, confirmed.lng]);
          }
          if (confirmed.formattedAddress) {
            setUserLocationName(confirmed.formattedAddress);
          }
          setShowPinModal(false);
        }}
      />
    </div>
  );
}
