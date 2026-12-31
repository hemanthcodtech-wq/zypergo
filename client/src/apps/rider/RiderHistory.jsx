import React, { useState, useEffect } from 'react';
import {
  Clock,
  MapPin,
  Truck,
  CheckCircle2,
  ChevronLeft,
  Search,
  ArrowRight,
  Navigation,
  Phone,
  Calendar,
  FileText,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  Eye,
  X,
  XCircle,
  KeyRound,
  Loader2,
  PackageCheck
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { io } from 'socket.io-client';
import api from '../../api';
import { getImageUrl } from '../../utils/imageUrl';
import { openTurnByTurnNavigation } from '../../utils/navigationHelper';
import HubQrCode from '../../components/common/HubQrCode';

const ONGOING_STATUSES = [
  'Rider Assigned',
  'Rider On the Way',
  'Arrived at Pickup',
  'Picked Up',
  'In Transit',
  'Arrived at Origin Hub',
  'Out for Delivery',
  'Relay Handoff Pending',
  'Transhipment Pending'
];

const COMPLETED_STATUSES = [
  'Delivered',
  'Source Hub Received',
  'Destination Hub Received'
];

export default function RiderHistory({ user }) {
  const navigate = useNavigate();
  const location = useLocation();
  const isPrefix = location.pathname.startsWith('/rider');
  const base = isPrefix ? '/rider' : '';

  // Accept active tab from navigation state (e.g. from Dashboard accept/reject)
  const initialTab = location.state?.activeTab || 'all';
  const [activeTab, setActiveTab] = useState(initialTab); // 'all', 'ongoing', 'completed', 'rejected'
  const [searchQuery, setSearchQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const getHistoryCacheKey = () => {
    try {
      const stored = localStorage.getItem('zypergo_user');
      const u = stored ? JSON.parse(stored) : user;
      const uid = u?.id || u?._id || user?.id || user?._id || 'anon';
      return 'zypergo_cache_rider_history_' + uid;
    } catch {
      return 'zypergo_cache_rider_history_anon';
    }
  };
  const readHistoryCache = () => {
    try {
      const raw = localStorage.getItem(getHistoryCacheKey());
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  };
  const initialHistoryCache = readHistoryCache();
  const preloadedJob = location.state?.preloadedJob || null;

  const [cancelledOrderInfo, setCancelledOrderInfo] = useState(null);
  const [allRides, setAllRides] = useState(() => {
    const cached = initialHistoryCache?.data || [];
    if (preloadedJob && !cached.some(r => String(r._id) === String(preloadedJob._id))) {
      return [preloadedJob, ...cached];
    }
    return cached;
  });
  const [ongoingRides, setOngoingRides] = useState(() => {
    const cachedAll = initialHistoryCache?.data || [];
    const cachedOngoing = initialHistoryCache?.ongoing || [];
    const merged = [...cachedOngoing];
    cachedAll.forEach((r) => {
      if (ONGOING_STATUSES.includes(r.status) && !merged.some((x) => String(x._id) === String(r._id))) {
        merged.push(r);
      }
    });
    if (preloadedJob && ONGOING_STATUSES.includes(preloadedJob.status) && !merged.some((r) => String(r._id) === String(preloadedJob._id))) {
      return [preloadedJob, ...merged];
    }
    return merged;
  });
  const [completedRides, setCompletedRides] = useState(() => {
    const cachedAll = initialHistoryCache?.data || [];
    const cachedCompleted = initialHistoryCache?.completed || [];
    const source = cachedAll.length > 0 ? cachedAll : cachedCompleted;
    return source.filter((r) => COMPLETED_STATUSES.includes(r.status));
  });
  const [rejectedRides, setRejectedRides] = useState(() => {
    const cachedRejected = initialHistoryCache?.rejected || [];
    return cachedRejected.filter((r) => !ONGOING_STATUSES.includes(r.status) && !COMPLETED_STATUSES.includes(r.status));
  });
  const [selectedRide, setSelectedRide] = useState(null);

  // OTP State per ride
  const [otpInputs, setOtpInputs] = useState({});
  const [otpError, setOtpError] = useState('');
  const [actionSuccessNotice, setActionSuccessNotice] = useState('');
  const [completeModalRide, setCompleteModalRide] = useState(null);

  const getResolvedPhoto = () => {
    const userId = user?.id || user?._id || user?.phone;
    let photo = user?.photoUrl || user?.riderDetails?.documents?.profileImageUrl;
    if (!photo && userId) {
      photo = localStorage.getItem('zypergo_profile_photo_' + userId);
    }
    return photo;
  };

  const [profilePhoto, setProfilePhoto] = useState(getResolvedPhoto());
  const [photoError, setPhotoError] = useState(false);

  useEffect(() => {
    setProfilePhoto(getResolvedPhoto());
  }, [user]);

  useEffect(() => {
    if (location.state?.activeTab) {
      setActiveTab(location.state.activeTab);
    }
  }, [location.state]);

  // Real-time cancellation listener on Orders/Ongoing screen
  useEffect(() => {
    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    const socket = io(socketUrl, { transports: ['websocket', 'polling'] });
    const stored = localStorage.getItem('zypergo_user');
    const u = stored ? JSON.parse(stored) : user;
    const userId = u?.id || u?._id;

    socket.on('connect', () => {
      socket.emit('join_available_riders');
      if (userId) socket.emit('join_rider', { riderId: userId });
    });

    const handleCancel = (data) => {
      const bId = data?.bookingId;
      const tId = data?.trackingId;
      if (!bId && !tId) return;

      setOngoingRides((prev) => {
        const matched = prev.find((r) => String(r._id) === String(bId) || String(r.trackingId) === String(tId));
        if (matched) {
          setCancelledOrderInfo({
            trackingId: matched.trackingId || tId || String(bId).slice(-6).toUpperCase(),
          });
          try {
            if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ORDER_COMPLETED', orderId: matched._id }));
            }
          } catch (e) { }
          return prev.filter((r) => String(r._id) !== String(bId) && String(r.trackingId) !== String(tId));
        }
        return prev;
      });
      fetchRiderHistory();
    };

    socket.on('booking_cancelled', handleCancel);
    return () => socket.disconnect();
  }, [user?._id]);

  const fetchRiderHistory = async () => {
    const hadCache = Boolean(readHistoryCache() || preloadedJob);
    if (!hadCache) setLoading(true);
    try {
      const stored = localStorage.getItem('zypergo_user');
      const u = stored ? JSON.parse(stored) : user;
      const userId = u?.id || u?._id;

      // 1. Fetch real database bookings for this rider
      if (userId) {
        const res = await api.get(`/rider/history?userId=${userId}`);
        const rejectedKey = 'zypergo_rejected_orders_' + userId;
        const storedRejected = JSON.parse(localStorage.getItem(rejectedKey) || '[]');
        setRejectedRides(storedRejected);

        if (res.data?.success) {
          const rawData = res.data.data || [];
          const rawOngoing = res.data.ongoing || [];
          const normalizedOngoing = [...rawData.filter((r) => ONGOING_STATUSES.includes(r.status))];
          rawOngoing.forEach((r) => {
            if (ONGOING_STATUSES.includes(r.status) && !normalizedOngoing.some((x) => String(x._id) === String(r._id))) {
              normalizedOngoing.push(r);
            }
          });
          const normalizedCompleted = rawData.filter((r) => COMPLETED_STATUSES.includes(r.status));
          const normalizedRejected = storedRejected.filter(
            (r) => !ONGOING_STATUSES.includes(r.status) && !COMPLETED_STATUSES.includes(r.status)
          );

          setAllRides(rawData);
          setOngoingRides(normalizedOngoing);
          setCompletedRides(normalizedCompleted);
          setRejectedRides(normalizedRejected);

          try {
            localStorage.setItem(getHistoryCacheKey(), JSON.stringify({
              data: rawData,
              ongoing: normalizedOngoing,
              completed: normalizedCompleted,
              rejected: normalizedRejected
            }));
          } catch { }
        }
      }
    } catch (err) {
      console.warn('API history fetch notice:', err.message);
      // Keep cached data visible on transient network hiccup — never flash 0!
    } finally {
      setLoading(false);
    }
  };

  const getHubDropInfo = (ride) => {
    const isLastMile = Boolean(
      ride?.metadata?.lastMileRequested ||
      ride?.status === 'Out for Delivery' ||
      ride?.trackingHistory?.some(h => h.status === 'Destination Hub Received')
    );
    const isHubDrop = !isLastMile && (
      ride?.deliveryMode === 'HUB_RELAY' ||
      ride?.metadata?.deliveryType === 'Intercity Hub-and-Spoke'
    );
    const sHub = ride?.metadata?.sourceHub;
    const rawLat = sHub?.address?.lat ?? sHub?.lat;
    const rawLng = sHub?.address?.lng ?? sHub?.lng;
    const hubLat = (rawLat !== undefined && rawLat !== null && !isNaN(Number(rawLat)) && Number(rawLat) !== 0) ? Number(rawLat) : null;
    const hubLng = (rawLng !== undefined && rawLng !== null && !isNaN(Number(rawLng)) && Number(rawLng) !== 0) ? Number(rawLng) : null;
    const hubName = sHub?.name || 'Nearest ZyperGo Hub';
    const hubAddr = [
      sHub?.name,
      sHub?.address?.line1 || sHub?.addressLine1,
      sHub?.address?.city || sHub?.city,
      sHub?.address?.state,
      sHub?.address?.pincode
    ].filter(Boolean).join(', ') || hubName;
    return { isHubDrop, hubLat, hubLng, hubName, hubAddr };
  };

  useEffect(() => {
    fetchRiderHistory();
    const handleSync = () => fetchRiderHistory();
    const handleVis = () => {
      if (document.visibilityState === 'visible') fetchRiderHistory();
    };
    window.__onSyncOrders = handleSync;
    window.addEventListener('zypergo_refresh_orders', handleSync);
    document.addEventListener('visibilitychange', handleVis);
    return () => {
      window.removeEventListener('zypergo_refresh_orders', handleSync);
      document.removeEventListener('visibilitychange', handleVis);
      try { if (window.__onSyncOrders === handleSync) delete window.__onSyncOrders; } catch (e) { }
    };
  }, []);

  // 1. Start Ride to Pickup -> Open Turn-by-Turn GPS Navigation IMMEDIATELY on first click!
  const handleStartRideToPickup = (ride) => {
    const pickupAddr = ride.pickupLocation?.address || '';
    const lat = ride.pickupLocation?.lat;
    const lng = ride.pickupLocation?.lng;

    // Instant optimistic status update in UI (0ms delay)
    setOngoingRides(prev => prev.map(r => r._id === ride._id ? { ...r, status: 'Rider On the Way' } : r));
    setAllRides(prev => prev.map(r => r._id === ride._id ? { ...r, status: 'Rider On the Way' } : r));

    // Instant Navigation launch with Rapido-Style Floating PiP metadata
    openTurnByTurnNavigation({
      lat,
      lng,
      address: pickupAddr,
      orderId: ride._id,
      orderNumber: ride.trackingId || ride._id?.slice(-6)?.toUpperCase(),
      customerName: ride.sender?.name || ride.customerName || 'Customer',
      status: 'Rider On the Way'
    });
    setActionSuccessNotice('Starting Turn-by-Turn Navigation to Pickup!');
    setTimeout(() => setActionSuccessNotice(''), 3000);

    // Sync status with server in background
    if (ride.status === 'Rider Assigned') {
      api.post(`/rider/jobs/${ride._id}/update-status`, {
        status: 'Rider On the Way',
        reason: 'Captain started navigation to pickup location',
        userId: user?._id || user?.id
      }).catch(err => console.warn('Background sync notice:', err));
    }
  };

  // 1B. Arrived at Pickup Location -> Updates status to 'Arrived at Pickup' and alerts customer
  const handleArrivedAtPickup = (ride) => {
    // 1. Instant Optimistic UI Update: immediately transition this ride to 'Arrived at Pickup' in state (0ms delay!)
    setOngoingRides(prev => prev.map(r => r._id === ride._id ? { ...r, status: 'Arrived at Pickup' } : r));
    setAllRides(prev => prev.map(r => r._id === ride._id ? { ...r, status: 'Arrived at Pickup' } : r));
    setActionSuccessNotice('Arrived at Pickup! Customer has been notified.');
    setTimeout(() => setActionSuccessNotice(''), 3500);

    // 2. Perform API update in background & sync Floating Overlay
    try {
      if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'ORDER_STATUS_SYNC',
          orderId: ride._id,
          status: 'Arrived at Pickup'
        }));
      }
    } catch (e) { }

    api.post(`/rider/jobs/${ride._id}/update-status`, {
      status: 'Arrived at Pickup',
      reason: 'Captain arrived at pickup location. Waiting for customer.',
      userId: user?._id || user?.id
    }).catch(err => {
      console.warn('Status update sync error:', err);
    });
  };

  // 2. Verify Pickup OTP from customer & update status to Picked Up + Immediately Launch Drop Navigation
  const handleVerifyPickupOtp = async (ride) => {
    const enteredOtp = otpInputs[ride._id] || '';
    if (!enteredOtp || enteredOtp.trim().length < 4) {
      setOtpError('Please enter the 4-digit OTP provided by customer');
      setTimeout(() => setOtpError(''), 3500);
      return;
    }

    setActionLoading(true);
    setOtpError('');
    try {
      const res = await api.post(`/rider/jobs/${ride._id}/update-status`, {
        status: 'Picked Up',
        otp: enteredOtp.trim(),
        userId: user?._id || user?.id,
        reason: 'Parcel verified and picked up with customer OTP'
      });

      if (res.data?.success) {
        setOtpInputs(prev => ({ ...prev, [ride._id]: '' }));
        const { isHubDrop, hubLat, hubLng, hubName, hubAddr } = getHubDropInfo(ride);
        setActionSuccessNotice(isHubDrop ? `OTP Verified! Navigating to ${hubName}...` : 'OTP Verified! Launching Google Maps to Drop Location...');
        setTimeout(() => setActionSuccessNotice(''), 4000);
        await fetchRiderHistory();

        try {
          if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'ORDER_STATUS_SYNC',
              orderId: ride._id,
              status: 'Picked Up'
            }));
          }
        } catch (e) { }

        // For Hub-to-Hub Relay, ALWAYS navigate to Nearest Source Hub (never final destination city!)
        openTurnByTurnNavigation({
          lat: isHubDrop ? hubLat : ride.dropLocation?.lat,
          lng: isHubDrop ? hubLng : ride.dropLocation?.lng,
          address: isHubDrop ? hubAddr : (ride.dropLocation?.address || ''),
          orderId: ride._id,
          orderNumber: ride.trackingId || ride._id?.slice(-6)?.toUpperCase(),
          customerName: isHubDrop ? hubName : (ride.receiver?.name || ride.customerName || 'Customer'),
          status: 'In Transit'
        });
      }
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Invalid OTP. Please check with customer and try again.';
      setOtpError(errMsg);
      setTimeout(() => setOtpError(''), 4000);
    } finally {
      setActionLoading(false);
    }
  };

  // 3. Start Ride to Drop (or Nearest Hub for Hub-to-Hub Relay) -> Open Turn-by-Turn GPS Navigation IMMEDIATELY!
  const handleStartRideToDrop = (ride) => {
    const { isHubDrop, hubLat, hubLng, hubName, hubAddr } = getHubDropInfo(ride);

    openTurnByTurnNavigation({
      lat: isHubDrop ? hubLat : ride.dropLocation?.lat,
      lng: isHubDrop ? hubLng : ride.dropLocation?.lng,
      address: isHubDrop ? hubAddr : (ride.dropLocation?.address || ''),
      orderId: ride._id,
      orderNumber: ride.trackingId || ride._id?.slice(-6)?.toUpperCase(),
      customerName: isHubDrop ? hubName : (ride.receiver?.name || ride.customerName || 'Customer'),
      status: 'In Transit'
    });
    setActionSuccessNotice(isHubDrop ? `Navigating to ${hubName}!` : 'Starting Turn-by-Turn Navigation to Drop Location!');
    setTimeout(() => setActionSuccessNotice(''), 3500);

    // Sync status in background
    if (ride.status === 'Picked Up') {
      api.post(`/rider/jobs/${ride._id}/update-status`, {
        status: 'In Transit',
        reason: isHubDrop ? 'Rider navigating to nearest Origin Hub' : 'Rider navigating to drop destination',
        userId: user?._id || user?.id
      }).then(() => fetchRiderHistory()).catch(() => { });
    }
  };

  const handleArrivedAtOriginHub = async (ride) => {
    const { hubName } = getHubDropInfo(ride);
    setActionLoading(true);
    try {
      setOngoingRides(prev => prev.map(r => r._id === ride._id ? { ...r, status: 'Arrived at Origin Hub' } : r));
      setAllRides(prev => prev.map(r => r._id === ride._id ? { ...r, status: 'Arrived at Origin Hub' } : r));
      await api.post(`/rider/jobs/${ride._id}/update-status`, {
        status: 'Arrived at Origin Hub',
        reason: `Captain arrived at Origin Hub (${hubName}). Waiting for hub handoff scan.`,
        userId: user?._id || user?.id
      });
      setActionSuccessNotice(`Arrived at ${hubName}! Customer notified.`);
      setTimeout(() => setActionSuccessNotice(''), 4000);
      try {
        if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'ORDER_STATUS_SYNC',
            orderId: ride._id,
            status: 'Arrived at Origin Hub'
          }));
        }
      } catch (e) { }
      await fetchRiderHistory();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update hub arrival status.');
    } finally {
      setActionLoading(false);
    }
  };

  // 4. Complete Delivery - Clean Native In-App Modal Dialog (Zero Browser URL Popup)
  const promptCompleteDelivery = (ride) => {
    setCompleteModalRide(ride);
  };

  const executeCompleteDelivery = async () => {
    if (!completeModalRide) return;
    const ride = completeModalRide;
    setActionLoading(true);
    try {
      const res = await api.post(`/rider/jobs/${ride._id}/update-status`, {
        status: 'Delivered',
        userId: user?._id || user?.id,
        reason: 'Delivered to destination successfully'
      });

      if (res.data?.success) {
        setCompleteModalRide(null);
        setActionSuccessNotice('Delivery Completed! Payout credited to your wallet.');
        setTimeout(() => setActionSuccessNotice(''), 4000);
        await fetchRiderHistory();
        setActiveTab('completed');
      }
    } catch (err) {
      setCompleteModalRide(null);
      setActionSuccessNotice(err.response?.data?.error || 'Failed to complete delivery');
      setTimeout(() => setActionSuccessNotice(''), 4000);
    } finally {
      setActionLoading(false);
    }
  };

  const getFilteredRides = () => {
    let list = allRides;
    if (activeTab === 'ongoing') {
      list = ongoingRides;
    } else if (activeTab === 'completed') {
      list = completedRides;
    } else if (activeTab === 'rejected') {
      list = rejectedRides;
    }

    if (!searchQuery.trim()) return list;

    const query = searchQuery.toLowerCase();
    return list.filter(r =>
      (r.trackingId || '').toLowerCase().includes(query) ||
      (r.pickupLocation?.address || '').toLowerCase().includes(query) ||
      (r.dropLocation?.address || '').toLowerCase().includes(query) ||
      (r.status || '').toLowerCase().includes(query)
    );
  };

  const filteredRides = getFilteredRides();

  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 font-sans text-slate-900">

      {/* Top Header */}
      <div className="bg-white px-4 py-3 sticky top-0 z-20 shadow-xs border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (window.__handleAppBack) window.__handleAppBack();
              else if (window.history.length > 1) navigate(-1);
              else navigate(`${base}/dashboard`);
            }}
            className="p-1 -ml-1 text-slate-700 hover:bg-slate-50 rounded-full transition-colors cursor-pointer"
          >
            <ChevronLeft size={22} />
          </button>
          <div>
            <h1 className="text-base font-black text-slate-900 leading-tight">Orders</h1>
            <p className="text-[10px] font-bold text-slate-400">ONGOING, COMPLETED &amp; REJECTED</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchRiderHistory}
            className="w-8 h-8 rounded-full bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-600 transition-colors cursor-pointer border border-slate-200"
            title="Refresh Orders"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[#FFB703]' : ''} />
          </button>

          <button
            type="button"
            onClick={() => navigate(`${base}/profile`)}
            className="w-8 h-8 rounded-full overflow-hidden border-2 border-white ring-2 ring-amber-400 shadow-xs flex items-center justify-center bg-amber-100 hover:scale-105 transition-transform cursor-pointer"
            title="My Profile"
          >
            {profilePhoto && !photoError ? (
              <img src={getImageUrl(profilePhoto)} alt="Profile" className="w-full h-full object-cover" onError={() => setPhotoError(true)} />
            ) : (
              <span className="text-xs font-black text-amber-800 uppercase">{user?.name ? user.name.substring(0, 2) : 'RD'}</span>
            )}
          </button>
        </div>
      </div>

      <div className="max-w-md md:max-w-4xl mx-auto px-4 pt-3.5 space-y-3.5">

        {/* Success / Error Banners */}
        {actionSuccessNotice && (
          <div className="p-3 bg-emerald-50 text-emerald-800 rounded-2xl text-xs font-bold border border-emerald-200 flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>{actionSuccessNotice}</span>
          </div>
        )}

        {otpError && (
          <div className="p-3 bg-red-50 text-red-700 rounded-2xl text-xs font-bold border border-red-200 flex items-center gap-2 animate-in fade-in">
            <AlertCircle size={16} className="text-red-600 shrink-0" />
            <span>{otpError}</span>
          </div>
        )}

        {/* KPI Summary Row */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white rounded-2xl p-2.5 border border-slate-100 shadow-xs text-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase">Ongoing</p>
            <h3 className="text-sm font-black text-amber-600 mt-0.5">{ongoingRides.length} Active</h3>
          </div>

          <div className="bg-white rounded-2xl p-2.5 border border-slate-100 shadow-xs text-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase">Completed</p>
            <h3 className="text-sm font-black text-emerald-600 mt-0.5">{completedRides.length} Done</h3>
          </div>

          <div className="bg-white rounded-2xl p-2.5 border border-slate-100 shadow-xs text-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase">Rejected</p>
            <h3 className="text-sm font-black text-red-600 mt-0.5">{rejectedRides.length} Declined</h3>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Waybill, Location, or Status..."
            className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs font-semibold outline-none focus:border-[#FFB703] transition-colors shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Horizontal Scrollable Filter Tabs */}
        <div className="overflow-x-auto no-scrollbar py-0.5">
          <div className="flex bg-slate-200/70 p-1 rounded-2xl gap-1 min-w-max">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3.5 py-1.5 text-xs font-black rounded-xl transition-all cursor-pointer whitespace-nowrap ${activeTab === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
                }`}
            >
              All Orders ({allRides.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ongoing')}
              className={`px-3.5 py-1.5 text-xs font-black rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${activeTab === 'ongoing'
                  ? 'bg-white text-amber-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
                }`}
            >
              {ongoingRides.length > 0 && <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />}
              <span>Ongoing ({ongoingRides.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('completed')}
              className={`px-3.5 py-1.5 text-xs font-black rounded-xl transition-all cursor-pointer whitespace-nowrap ${activeTab === 'completed'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
                }`}
            >
              Completed ({completedRides.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rejected')}
              className={`px-3.5 py-1.5 text-xs font-black rounded-xl transition-all cursor-pointer whitespace-nowrap ${activeTab === 'rejected'
                  ? 'bg-white text-red-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
                }`}
            >
              Rejected ({rejectedRides.length})
            </button>
          </div>
        </div>

        {/* Orders List (Real Data ONLY) */}
        <div className="space-y-3">
          {filteredRides.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-xs text-center space-y-3">
              <div className="w-14 h-14 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto">
                <Clock size={26} />
              </div>
              <h3 className="text-base font-black text-slate-900">
                {activeTab === 'rejected' ? 'No Rejected Orders' : 'No Orders Found'}
              </h3>
              <p className="text-xs text-slate-500 font-medium max-w-xs mx-auto">
                {activeTab === 'ongoing'
                  ? 'You currently have no active deliveries in progress.'
                  : (activeTab === 'completed'
                    ? 'No completed delivery rides recorded yet.'
                    : (activeTab === 'rejected'
                      ? 'No orders have been rejected by you.'
                      : 'No real orders match your current filter.'))}
              </p>
              <button
                type="button"
                onClick={() => navigate(`${base}/dashboard`)}
                className="mt-2 py-2 px-4 bg-[#FFB703] hover:bg-[#e5a400] text-slate-950 font-black text-xs rounded-xl shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Go to Dashboard</span>
                <ArrowRight size={13} />
              </button>
            </div>
          ) : (
            filteredRides.map((ride) => {
              const isOngoing = ONGOING_STATUSES.includes(ride.status);
              const isRejected = activeTab === 'rejected' || ride.status === 'Rejected';
              const isDelivered = ride.status === 'Delivered';
              const { isHubDrop, hubName, hubAddr } = getHubDropInfo(ride);
              const payout = ride.pricing?.riderPayout || Math.round((ride.pricing?.total || ride.earnings || 120) * 0.80);

              const isAtPickupStage = ['Rider Assigned', 'Rider On the Way', 'Arrived at Pickup'].includes(ride.status);
              const isAtDropStage = ['Picked Up', 'In Transit', 'Arrived at Origin Hub', 'Out for Delivery'].includes(ride.status);

              return (
                <div
                  key={ride._id || ride.trackingId}
                  className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-3 hover:border-slate-200 transition-colors"
                >
                  {/* Card Header: Tracking ID + Status Pill */}
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold text-slate-400">ORDER:</span>
                      <span className="font-mono text-xs font-black text-slate-900">
                        {ride.trackingId || '#' + (ride._id?.slice(-8).toUpperCase() || 'ZYP8821')}
                      </span>
                    </div>

                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${isRejected
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : isOngoing
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}>
                      {isOngoing && <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />}
                      {isRejected && <XCircle size={10} />}
                      <span>{ride.status || 'Order'}</span>
                    </span>
                  </div>

                  {/* Route Timeline */}
                  <div className="space-y-2 text-xs">
                    {/* Pickup */}
                    <div className="flex items-start gap-2.5">
                      <div className="w-5 h-5 rounded-full bg-blue-100 text-[#0052CC] flex items-center justify-center shrink-0 mt-0.5 font-black text-[10px]">
                        A
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Pickup Location</p>
                          {ride.pickupLocation?.phone && (
                            <a href={`tel:${ride.pickupLocation.phone}`} className="text-blue-600 font-bold text-[10px] flex items-center gap-0.5">
                              <Phone size={10} /> Call Sender
                            </a>
                          )}
                        </div>
                        <p className="font-bold text-slate-800 text-[11px] line-clamp-2 mt-0.5">
                          {ride.pickupLocation?.address || 'Pickup Point'}
                        </p>
                      </div>
                    </div>

                    {/* Drop */}
                    <div className="flex items-start gap-2.5">
                      <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5 font-black text-[10px]">
                        B
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">
                            {isHubDrop ? 'Drop to Nearest Origin Hub' : 'Drop Location'}
                          </p>
                          <div className="flex items-center gap-2">
                            {(ride.receiver?.phone || ride.dropLocation?.phone) && (
                              <a href={`tel:${ride.receiver?.phone || ride.dropLocation?.phone}`} className="text-emerald-600 font-bold text-[10px] flex items-center gap-0.5">
                                <Phone size={10} /> Call 1
                              </a>
                            )}
                            {ride.receiver?.alternatePhone && (
                              <a href={`tel:${ride.receiver.alternatePhone}`} className="text-blue-600 font-bold text-[10px] flex items-center gap-0.5">
                                <Phone size={10} /> Call 2
                              </a>
                            )}
                          </div>
                        </div>
                        <p className="font-bold text-slate-800 text-[11px] line-clamp-2 mt-0.5">
                          {isHubDrop ? hubAddr : (ride.dropLocation?.address || 'Drop Address')}
                        </p>
                        {isHubDrop && ride.dropLocation?.address && (
                          <p className="text-[10px] font-semibold text-amber-700 mt-0.5 line-clamp-1">
                            Final Dest (via Hub): {ride.dropLocation.address}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Trip Details Strip & Payout */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                      <span className="bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Truck size={10} />
                        <span>{ride.metadata?.vehicleType || 'Bike'}</span>
                      </span>
                      {ride.metadata?.distanceKm && <span>{ride.metadata.distanceKm} km</span>}
                    </div>

                    <div className="text-right">
                      <span className="text-[9px] font-bold text-slate-400 uppercase block">Est. Payout</span>
                      <span className="text-xs font-black text-emerald-600">
                        ₹{payout}
                      </span>
                    </div>
                  </div>

                  {/* Ongoing Order Execution Workflow */}
                  {isOngoing && (
                    <div className="pt-2 border-t border-slate-100 space-y-2.5">

                      {/* Step A: Heading to Pickup Stage */}
                      {['Rider Assigned', 'Rider On the Way'].includes(ride.status) && (
                        <div className="space-y-2">
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleStartRideToPickup(ride)}
                            className="w-full py-3 bg-black hover:bg-slate-800 text-[#FFB703] font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] cursor-pointer border border-[#FFB703]/30"
                          >
                            <Navigation size={15} className="text-[#FFB703]" />
                            <span>GO TO PICKUP LOCATION (GOOGLE MAPS)</span>
                            <ArrowRight size={14} />
                          </button>

                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleArrivedAtPickup(ride)}
                            className="w-full py-2.5 bg-gradient-to-r from-purple-700 to-indigo-800 hover:from-purple-800 hover:to-indigo-900 text-white font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                          >
                            <CheckCircle2 size={15} />
                            <span>ARRIVED AT PICKUP LOCATION</span>
                          </button>
                        </div>
                      )}

                      {/* Step B: Arrived at Pickup -> Enter OTP & Start Ride */}
                      {ride.status === 'Arrived at Pickup' && (
                        <div className="space-y-2">
                          <div className="bg-amber-50/90 border-2 border-amber-300 rounded-2xl p-3.5 space-y-2.5 shadow-xs">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                                <KeyRound size={13} className="text-amber-600" />
                                <span>Customer Pickup OTP</span>
                              </span>
                              <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full font-bold">4 Digits</span>
                            </div>

                            <p className="text-[10.5px] text-amber-800 font-medium">Ask sender for the 4-digit start OTP, enter it below to start ride:</p>

                            <div className="flex gap-2">
                              <input
                                type="text"
                                maxLength={4}
                                placeholder="----"
                                value={otpInputs[ride._id] || ''}
                                onChange={(e) => {
                                  const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                                  setOtpInputs(prev => ({ ...prev, [ride._id]: val }));
                                }}
                                className="w-28 px-3 py-2 bg-white border border-amber-300 rounded-xl text-center font-mono font-black text-lg tracking-widest outline-none focus:ring-2 focus:ring-amber-400"
                              />
                              <button
                                type="button"
                                disabled={actionLoading || (otpInputs[ride._id] || '').length < 4}
                                onClick={() => handleVerifyPickupOtp(ride)}
                                className="flex-1 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                {actionLoading ? <Loader2 size={13} className="animate-spin" /> : <Navigation size={14} />}
                                <span>START RIDE (TO DROP LOCATION)</span>
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleStartRideToPickup(ride)}
                            className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Navigation size={12} />
                            <span>Re-open Pickup Map</span>
                          </button>
                        </div>
                      )}

                      {/* Step C: Drop Stage -> Hub Relay vs Direct Drop */}
                      {isAtDropStage && (
                        <div className="space-y-2">
                          {!(isHubDrop && ride.status === 'Arrived at Origin Hub') && (
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => handleStartRideToDrop(ride)}
                              className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] cursor-pointer"
                            >
                              <Navigation size={15} />
                              <span>{isHubDrop ? 'GO TO NEAREST HUB (GOOGLE MAPS)' : 'START RIDE TO DROP (GOOGLE MAPS)'}</span>
                              <ArrowRight size={14} />
                            </button>
                          )}

                          {isHubDrop ? (
                            ride.status === 'Arrived at Origin Hub' ? (() => {
                              const handoffCode = ride.hubHandoffCode || `HUB-${String(ride.trackingId || ride._id || '').slice(-6).toUpperCase()}`;
                              const qrPayload = String(ride.trackingId || handoffCode).trim();
                              return (
                                <div className="w-full p-4 bg-teal-50/80 border-2 border-[#006D77]/30 rounded-2xl flex flex-col items-center text-center space-y-2.5">
                                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase tracking-wider">
                                    <CheckCircle2 size={13} className="text-amber-600 shrink-0" />
                                    <span>Arrived at {hubName} — Waiting for Hub Scan</span>
                                  </div>
                                  <p className="text-[11px] font-medium text-slate-600">
                                    Show this QR code to <span className="font-bold text-slate-800">{hubName}</span> staff to complete handoff:
                                  </p>
                                  <div className="p-2.5 bg-white rounded-2xl border border-slate-200 shadow-xs">
                                    <HubQrCode value={qrPayload} size={180} />
                                  </div>
                                  <div className="bg-white border border-slate-200 rounded-xl px-4 py-1.5">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Manual Handoff Code</p>
                                    <p className="font-mono font-black text-sm text-[#006D77] tracking-wider">{handoffCode}</p>
                                  </div>
                                  <p className="text-[10px] font-mono font-bold text-slate-500">Order: {ride.trackingId}</p>
                                </div>
                              );
                            })() : (
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => handleArrivedAtOriginHub(ride)}
                                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-[#FFB703] font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] cursor-pointer"
                              >
                                <MapPin size={15} />
                                <span>ARRIVED AT HUB</span>
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => promptCompleteDelivery(ride)}
                              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] cursor-pointer"
                            >
                              <CheckCircle2 size={15} />
                              <span>COMPLETE DELIVERY</span>
                            </button>
                          )}
                        </div>
                      )}

                    </div>
                  )}

                  {/* Completed / Rejected Summary Button */}
                  {!isOngoing && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedRide(ride)}
                        className="w-full py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 border border-slate-200 transition-colors cursor-pointer"
                      >
                        <Eye size={13} />
                        <span>View Order Details</span>
                      </button>
                    </div>
                  )}

                </div>
              );
            })
          )}
        </div>

      </div>

      {/* Order Details Modal */}
      {selectedRide && (
        <div
          onClick={() => setSelectedRide(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl w-full max-w-sm max-h-[85vh] overflow-y-auto p-5 shadow-2xl relative space-y-4 animate-in zoom-in-95"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-black text-slate-900">Order Details</h3>
                <p className="font-mono text-xs font-bold text-[#0052CC]">{selectedRide.trackingId || selectedRide._id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRide(null)}
                className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold text-emerald-800 uppercase">Payout Earned</p>
                  <p className="text-base font-black text-emerald-700 mt-0.5">
                    ₹{selectedRide.pricing?.total || selectedRide.earnings || 120}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-emerald-800 uppercase">Status</p>
                  <span className="font-black text-xs text-emerald-700">{selectedRide.status}</span>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-black text-slate-400 uppercase">Pickup Location</span>
                <p className="font-bold text-slate-800 mt-0.5">{selectedRide.pickupLocation?.address}</p>
              </div>

              <div>
                <span className="text-[10px] font-black text-slate-400 uppercase">Delivery Location</span>
                <p className="font-bold text-slate-800 mt-0.5">{selectedRide.dropLocation?.address}</p>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Vehicle Type:</span>
                  <span className="font-bold text-slate-800">{selectedRide.metadata?.vehicleType || 'Bike'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Delivery Mode:</span>
                  <span className="font-bold text-slate-800">{selectedRide.deliveryMode || 'DIRECT_DEDICATED'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment:</span>
                  <span className="font-bold text-slate-800">{selectedRide.paymentStatus || 'Paid Online'}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedRide(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-black text-xs hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Sleek Custom Native In-App Delivery Completion Confirmation Modal (Zero Browser Popup) */}
      {completeModalRide && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-2xl border border-slate-100 animate-in slide-in-from-bottom-6 duration-200">
            <div className="flex flex-col items-center text-center pt-2">
              <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mb-3 ring-8 ring-emerald-50/50">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-lg font-black text-slate-900 tracking-tight">Complete Delivery?</h3>
              <p className="text-xs text-slate-500 font-medium mt-1 px-2">
                Are you sure you want to mark this delivery as complete?
              </p>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-bold">Order ID:</span>
                <span className="font-mono font-black text-slate-800">
                  #{completeModalRide.orderId || completeModalRide.trackingId || completeModalRide._id.slice(-8)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-bold">Payout:</span>
                <span className="font-black text-emerald-600 text-sm">
                  ₹{completeModalRide.estimatedPrice || completeModalRide.riderPayout || 60}
                </span>
              </div>
              <div className="flex justify-between items-start pt-1 border-t border-slate-200/60">
                <span className="text-slate-500 font-bold shrink-0">Drop:</span>
                <span className="font-semibold text-slate-700 text-right truncate max-w-[200px] ml-2">
                  {completeModalRide.dropLocation?.address}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setCompleteModalRide(null)}
                className="py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-black text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={executeCompleteDelivery}
                className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50"
              >
                {actionLoading ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Completing...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={14} />
                    <span>Yes, Complete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rapido-Style Order Cancelled by Customer Modal */}
      {cancelledOrderInfo && (
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-5 animate-in fade-in">
          <div className="w-full max-w-xs bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 text-center animate-in zoom-in-95">
            <div className="w-14 h-14 rounded-full bg-red-50 border-2 border-red-200 text-red-600 flex items-center justify-center mx-auto mb-3">
              <XCircle size={28} />
            </div>
            <h3 className="text-lg font-black text-slate-900">Order Cancelled</h3>
            <p className="text-xs text-slate-500 font-medium mt-1.5 leading-relaxed">
              Order <span className="font-mono font-bold text-slate-800">{cancelledOrderInfo.trackingId}</span> was cancelled by the customer.
            </p>
            <button
              type="button"
              onClick={() => setCancelledOrderInfo(null)}
              className="w-full mt-5 py-3 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs shadow-md transition-all active:scale-[0.98] cursor-pointer"
            >
              OK, Got It
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
