import React, { useState, useEffect, useRef } from 'react';
import { Truck, CheckCircle2, FileText, Headphones, Info, Package, MapPin, Share2, ArrowLeft, Phone, Calendar, Clock, Navigation, Radio, Bell, XCircle, AlertTriangle } from 'lucide-react';
import { useSearchParams, useParams, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { io } from 'socket.io-client';
import api from '../../api';
import { getCachedShipments, setCachedShipments, getCachedBookingById } from '../../utils/customerDataCache';
import { addCustomerNotification } from '../../utils/customerNotificationService';
import { createLiveVehicleMarkerIcon, getVehicleConfig } from '../../utils/mapVehicleIcons';
import SmoothVehicleMarker from '../../components/common/SmoothVehicleMarker';
import InvoiceModal from '../../components/common/InvoiceModal';

// Custom Leaflet Icons for Rapido-like Live Tracking
const createCustomPinIcon = (label, bgHex) => L.divIcon({
  className: 'custom-pin-marker',
  html: `
    <div style="
      background: ${bgHex};
      color: white;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 900;
      font-size: 13px;
      box-shadow: 0 4px 10px rgba(0,0,0,0.3);
      border: 2.5px solid white;
    ">
      ${label}
    </div>
  `,
  iconSize: [30, 30],
  iconAnchor: [15, 15]
});

const pickupPinIcon = createCustomPinIcon('A', '#16A34A');
const dropPinIcon = createCustomPinIcon('B', '#DC2626');

// Rapido Captain Moving Vehicle (Bike/Scooter/Auto/Truck) Marker with Live Radar Ring
const captainVehicleIcon = createLiveVehicleMarkerIcon('Bike');

// Haversine formula to calculate accurate real-time distance in kilometers
function calculateHaversineKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Dynamic Map View Bounds Controller (fits initial route/bounds once without fighting user zoom/pan)
function MapBoundsController({ routeCoords, riderPos, targetPos, defaultPos, stageKey }) {
  const map = useMap();
  const userInteractedRef = useRef(false);
  const lastStageRef = useRef(null);
  const hasFittedRef = useRef(false);

  useEffect(() => {
    if (!map) return;
    const markInteracted = () => {
      userInteractedRef.current = true;
    };
    map.on('dragstart', markInteracted);
    map.on('zoomstart', markInteracted);
    return () => {
      map.off('dragstart', markInteracted);
      map.off('zoomstart', markInteracted);
    };
  }, [map]);

  useEffect(() => {
    if (!map) return;
    if (lastStageRef.current !== stageKey) {
      lastStageRef.current = stageKey;
      hasFittedRef.current = false;
      userInteractedRef.current = false;
    }
    if (userInteractedRef.current || hasFittedRef.current) return;

    if (routeCoords && routeCoords.length > 1) {
      try {
        const bounds = L.latLngBounds(routeCoords);
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
        hasFittedRef.current = true;
        return;
      } catch (e) {}
    }
    const points = [];
    if (riderPos && riderPos[0] && riderPos[1]) points.push(riderPos);
    if (targetPos && targetPos[0] && targetPos[1]) points.push(targetPos);
    if (points.length >= 2) {
      try {
        const bounds = L.latLngBounds(points);
        map.fitBounds(bounds, { padding: [45, 45], maxZoom: 16 });
        hasFittedRef.current = true;
      } catch (e) {}
    } else if (points.length === 1) {
      map.setView(points[0], 15);
      hasFittedRef.current = true;
    } else if (defaultPos) {
      map.setView(defaultPos, 13);
    }
  }, [routeCoords, riderPos, targetPos, defaultPos, stageKey, map]);
  return null;
}

export default function TrackingTimeline() {
  const { id: paramId } = useParams();
  const [searchParams] = useSearchParams();
  const trackingId = paramId || searchParams.get('id');
  const navigate = useNavigate();
  const [booking, setBooking] = useState(() => (trackingId ? getCachedBookingById(trackingId) : null));
  const [activeShipments, setActiveShipments] = useState(() => getCachedShipments().data);
  const [loading, setLoading] = useState(() =>
    trackingId ? !getCachedBookingById(trackingId) : !getCachedShipments().hit
  );

  // Real-Time Captain Live GPS Coordinates & Route State
  const [riderLocation, setRiderLocation] = useState(null);
  const [routeCoordinates, setRouteCoordinates] = useState([]);
  const [routeRoadInfo, setRouteRoadInfo] = useState(null);
  const [showArrivalBanner, setShowArrivalBanner] = useState(false);
  const [arrivalBannerText, setArrivalBannerText] = useState('Your ZyperGo Captain is waiting for you at pickup location.');
  const [showInvoice, setShowInvoice] = useState(false);
  const [liveStatusText, setLiveStatusText] = useState('');
  const socketRef = useRef(null);
  const hasNotifiedArrivalRef = useRef(false);
  const lastFetchedPosRef = useRef(null);

  // Request browser Notification permission on mount for instant arrival alerts
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  const notifyStatusOnce = (status, bObj) => {
    const idKey = bObj?.trackingId || bObj?._id || trackingId;
    if (!idKey || !status) return;
    const storageKey = `zypergo_notified_${idKey}_${status}`;
    try {
      if (sessionStorage.getItem(storageKey)) return;
      sessionStorage.setItem(storageKey, '1');
    } catch (e) {}

    const captainName = bObj?.currentRider?.name || bObj?.assignedRider?.name || 'Your ZyperGo Captain';
    const map = {
      'Rider Assigned': {
        title: 'Captain Accepted Your Booking!',
        message: `${captainName} accepted your booking #${idKey}.`,
        type: 'accepted',
      },
      'Rider On the Way': {
        title: 'Captain Started to Pickup!',
        message: `${captainName} is on the way to your pickup location.`,
        type: 'order',
      },
      'Arrived at Pickup': {
        title: 'Captain Arrived at Pickup!',
        message: `${captainName} has arrived at your pickup location. Share OTP to start trip.`,
        type: 'arrived',
      },
      'Picked Up': {
        title: 'Captain Started to Delivery Location!',
        message: `Your parcel (#${idKey}) is picked up and heading to the delivery location.`,
        type: 'order',
      },
      'In Transit': {
        title: 'Captain Started to Delivery Location!',
        message: `Your parcel (#${idKey}) is on the way to the delivery location.`,
        type: 'order',
      },
      'Out for Delivery': {
        title: 'Captain Reached Delivery Location!',
        message: `${captainName} has reached the delivery location. Share delivery OTP to receive your parcel.`,
        type: 'arrived',
      },
      'Delivered': {
        title: 'Parcel Delivered Successfully!',
        message: `Your parcel (#${idKey}) has been delivered successfully. Thank you for choosing ZyperGo!`,
        type: 'delivered',
      },
    };
    const cfg = map[status];
    if (cfg) {
      addCustomerNotification({
        title: cfg.title,
        message: cfg.message,
        type: cfg.type,
        orderId: bObj?._id || idKey,
      });
    }
  };

  const fetchBooking = () => {
    if (!trackingId) return;
    api.get(`/bookings/${trackingId}`)
      .then(res => {
        if (res.data && res.data.data) {
          const b = res.data.data;
          setBooking(b);
          if (b.status && b.status !== 'Pending') {
            notifyStatusOnce(b.status, b);
          }
          // Seed rider location from populated booking if not already streaming
          const rObj = b.currentRider || b.assignedRider;
          if (rObj?.riderDetails?.currentLocation?.lat) {
            setRiderLocation(prev => prev || {
              lat: Number(rObj.riderDetails.currentLocation.lat),
              lng: Number(rObj.riderDetails.currentLocation.lng)
            });
          }
        }
        setLoading(false);
      })
      .catch(err => {
        console.error('Fetch booking error:', err);
        setLoading(false);
      });
  };

  // 100-Meter Geofence & Captain Arrival Alert Trigger
  const triggerCaptainArrivedNotification = (customTitle = '🔔 Captain is waiting for you!', customBody = 'Your ZyperGo Captain has arrived at your pickup location. Share OTP to start trip.') => {
    // A. Audio chime using Web Audio API (cross-platform, zero asset dependency)
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.15); // A5
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    } catch (e) {}

    // B. Physical device vibration
    if (navigator.vibrate) {
      try { navigator.vibrate([200, 100, 200, 100, 300]); } catch (e) {}
    }

    // C. Post message to native React Native WebView app wrapper
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      try {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'CAPTAIN_ARRIVED_NOTIFICATION',
          title: customTitle,
          body: customBody,
          trackingId
        }));
      } catch (e) {}
    }

    // D. Android / Browser Notification Bar Alert
    if ('Notification' in window) {
      const targetUrl = window.location.pathname.startsWith('/customer') ? '/customer/notifications' : '/notifications';
      const showSystemNotification = () => {
        try {
          const notif = new Notification(customTitle, {
            body: customBody,
            icon: '/favicon.ico',
            tag: 'captain-arrived',
            requireInteraction: true
          });
          notif.onclick = () => {
            window.focus();
            navigate(targetUrl);
          };
        } catch (e) {}
      };

      if (Notification.permission === 'granted') {
        showSystemNotification();
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(perm => {
          if (perm === 'granted') showSystemNotification();
        }).catch(() => {});
      }
    }

    // E. Prominent In-App Heads-up Alert Banner
    setArrivalBannerText(customBody);
    setShowArrivalBanner(true);
  };

  useEffect(() => {
    if (trackingId) {
      fetchBooking();

      // Real-Time Socket Connection to track captain movement & acceptance
      const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
      const socket = io(socketUrl, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 10
      });
      socketRef.current = socket;

      socket.on('connect', () => {
        socket.emit('join_tracking', { trackingId });
      });

      // INSTANT ACCEPTANCE UPDATE: When captain accepts, update map & route immediately without reload
      socket.on('rider_assigned', (data) => {
        if (data?.booking) {
          setBooking(data.booking);
          notifyStatusOnce('Rider Assigned', data.booking);
        } else {
          notifyStatusOnce('Rider Assigned', { trackingId, currentRider: data?.rider });
        }
        const r = data?.rider || data?.currentRider || data?.booking?.currentRider || data?.booking?.assignedRider;
        if (r?.riderDetails?.currentLocation?.lat) {
          setRiderLocation({
            lat: Number(r.riderDetails.currentLocation.lat),
            lng: Number(r.riderDetails.currentLocation.lng)
          });
        }
        triggerCaptainArrivedNotification(
          '🎉 Captain Assigned!',
          `${r?.name || 'Your Captain'} has accepted your booking and is on the way to pickup.`
        );
        fetchBooking();
      });

      socket.on('order_status_update', (data) => {
        if (data?.booking) {
          setBooking(data.booking);
          notifyStatusOnce(data.booking.status, data.booking);
          const b = data.booking;
          const r = b.currentRider || b.assignedRider;
          if (r?.riderDetails?.currentLocation?.lat && r?.riderDetails?.currentLocation?.lng) {
            setRiderLocation({
              lat: Number(r.riderDetails.currentLocation.lat),
              lng: Number(r.riderDetails.currentLocation.lng),
              heading: Number(b.captainHeading || r.riderDetails.currentLocation.heading || 0),
              speed: Number(b.captainSpeed || 0)
            });
          } else if (b.captainLat && b.captainLon) {
            setRiderLocation({
              lat: Number(b.captainLat),
              lng: Number(b.captainLon),
              heading: Number(b.captainHeading || 0),
              speed: Number(b.captainSpeed || 0)
            });
          }
        } else if (data?.status) {
          setBooking(prev => prev ? { ...prev, status: data.status } : prev);
          notifyStatusOnce(data.status, { trackingId });
        }
        fetchBooking();
      });

      socket.on('booking_cancelled', (data) => {
        if (data?.booking) {
          setBooking(data.booking);
        } else {
          setBooking(prev => prev ? { ...prev, status: data?.status || 'Cancelled', cancellationReason: data?.reason, cancelledBy: data?.cancelledBy || 'Captain' } : prev);
        }
      });

      // Real-Time Captain Arrived & Waiting Notification
      socket.on('captain_arrived_pickup', (data) => {
        triggerCaptainArrivedNotification(
          data?.title || '🔔 Captain is waiting for you!',
          data?.message || 'Your ZyperGo Captain has arrived at your pickup location. Share OTP to start trip.'
        );
        fetchBooking();
      });

      // Real-Time Live Moving Vehicle GPS Stream with Dynamic Heading & Speed
      const handleLiveCoords = (data) => {
        const rawLat = data?.lat;
        const rawLng = data?.lng ?? data?.lon;
        if (rawLat && rawLng) {
          setRiderLocation({
            lat: Number(rawLat),
            lng: Number(rawLng),
            heading: (data.heading !== undefined && data.heading !== null && !isNaN(Number(data.heading))) ? Number(data.heading) : null,
            speed: (data.speed !== undefined && data.speed !== null && !isNaN(Number(data.speed))) ? Number(data.speed) : null
          });
        }
      };

      socket.on('rider_location', handleLiveCoords);
      socket.on('captain_location_changed', handleLiveCoords);

      // 3-second polling fallback to keep live location & status synced in real time
      const pollTimer = setInterval(fetchBooking, 3000);

      return () => {
        clearInterval(pollTimer);
        socket.disconnect();
      };
    } else {
      api.get('/bookings/my-shipments')
        .then(res => {
          const shipments = Array.isArray(res.data?.data) ? res.data.data : [];
          setCachedShipments(shipments);
          setActiveShipments(shipments);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [trackingId]);

  // Also join per-order Socket.io room (`order_<orderId>`) once booking._id is loaded
  useEffect(() => {
    if (booking?._id && socketRef.current) {
      socketRef.current.emit('join_order', { orderId: String(booking._id) });
    }
  }, [booking?._id]);

  // Fetch Swiggy/Rapido-Style Turn-by-Turn Road Route via OSRM
  useEffect(() => {
    if (!booking) return;

    const pLat = booking.pickupLocation?.lat ? Number(booking.pickupLocation.lat) : null;
    const pLng = booking.pickupLocation?.lng ? Number(booking.pickupLocation.lng) : null;
    const dLat = booking.dropLocation?.lat ? Number(booking.dropLocation.lat) : null;
    const dLng = booking.dropLocation?.lng ? Number(booking.dropLocation.lng) : null;

    const isPickupStageActive = ['Pending', 'Booking Confirmed', 'Rider Assigned', 'Rider On the Way', 'Arrived at Pickup'].includes(booking.status);

    let start = null;
    let end = null;

    if (riderLocation && riderLocation.lat && riderLocation.lng) {
      start = [riderLocation.lng, riderLocation.lat];
      end = isPickupStageActive ? [pLng, pLat] : [dLng, dLat];
    } else if (pLat && pLng && dLat && dLng) {
      start = [pLng, pLat];
      end = [dLng, dLat];
    }

    if (!start || !end || !start[0] || !start[1] || !end[0] || !end[1]) return;

    const targetKey = `${Number(end[1]).toFixed(5)},${Number(end[0]).toFixed(5)}`;

    // Throttle OSRM calls: only refetch if start position moved > 25 meters or target changed
    if (lastFetchedPosRef.current && lastFetchedPosRef.current.targetKey === targetKey) {
      const dist = calculateHaversineKm(lastFetchedPosRef.current.lat, lastFetchedPosRef.current.lng, start[1], start[0]);
      if (dist !== null && dist < 0.025 && routeCoordinates.length > 0) {
        return;
      }
    }

    lastFetchedPosRef.current = { lat: start[1], lng: start[0], targetKey };

    api.get('/bookings/route-distance', {
      params: {
        originLat: start[1],
        originLng: start[0],
        destLat: end[1],
        destLng: end[0],
        withPolyline: '1'
      }
    })
      .then(res => {
        const d = res.data;
        if (d?.success && typeof d.distanceKm === 'number') {
          if (Array.isArray(d.coordinates) && d.coordinates.length > 0) {
            setRouteCoordinates(d.coordinates);
          } else {
            setRouteCoordinates([[start[1], start[0]], [end[1], end[0]]]);
          }
          setRouteRoadInfo({
            distanceKm: d.distanceKm,
            durationMin: d.durationMin || null,
            targetKey
          });
        } else {
          setRouteCoordinates([[start[1], start[0]], [end[1], end[0]]]);
          setRouteRoadInfo(null);
        }
      })
      .catch(() => {
        // Fallback straight line if route API is unreachable
        setRouteCoordinates([[start[1], start[0]], [end[1], end[0]]]);
        setRouteRoadInfo(null);
      });
  }, [riderLocation?.lat, riderLocation?.lng, booking?.status, booking?.pickupLocation?.lat, booking?.dropLocation?.lat]);

  // Monitor 100-Meter Geofence Distance for Captain Arrival
  useEffect(() => {
    if (!booking || hasNotifiedArrivalRef.current) return;

    const isPickupStageActive = ['Pending', 'Booking Confirmed', 'Rider Assigned', 'Rider On the Way', 'Arrived at Pickup'].includes(booking.status);
    if (!isPickupStageActive) return;

    const pLat = booking.pickupLocation?.lat ? Number(booking.pickupLocation.lat) : null;
    const pLng = booking.pickupLocation?.lng ? Number(booking.pickupLocation.lng) : null;

    if (riderLocation?.lat && riderLocation?.lng && pLat && pLng) {
      const distance = calculateHaversineKm(riderLocation.lat, riderLocation.lng, pLat, pLng);
      // Trigger notification when captain is within 100 meters (0.10 km) or marked Arrived
      if (distance !== null && (distance <= 0.10 || booking.status === 'Arrived at Pickup')) {
        hasNotifiedArrivalRef.current = true;
        triggerCaptainArrivedNotification();
      }
    }
  }, [riderLocation?.lat, riderLocation?.lng, booking?.status]);

  const [cancelling, setCancelling] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);

  const handleCancelBooking = () => {
    if (!booking?._id) return;
    setShowCancelModal(true);
  };

  const confirmCancelBooking = async () => {
    if (!booking?._id) return;
    setCancelling(true);
    try {
      const res = await api.post(`/bookings/${booking._id}/cancel`);
      if (res.data?.success) {
        setShowCancelModal(false);
        setBooking(prev => ({
          ...prev,
          status: 'Cancelled',
          trackingHistory: [
            {
              status: 'Cancelled',
              location: 'System',
              description: 'Booking cancelled by customer.',
              timestamp: new Date()
            },
            ...(prev?.trackingHistory || [])
          ]
        }));
      }
    } catch (err) {
      setShowCancelModal(false);
      alert(err.response?.data?.error || 'Failed to cancel booking.');
    } finally {
      setCancelling(false);
    }
  };

  const handleShare = () => {
    const publicTrackUrl = `${window.location.origin}/track/${booking?.trackingId}`;
    const text = `Track my ZyperGo parcel live! Tracking ID: ${booking?.trackingId}. Open link (no login needed): ${publicTrackUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const getStatusBadge = (status = '') => {
    const s = status.toUpperCase();
    if (s.includes('CONFIRMED')) {
      return <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wide bg-blue-50 text-[#0052CC]">Booking Confirmed</span>;
    }
    if (s.includes('ON THE WAY')) {
      return <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wide bg-amber-50 text-amber-700 animate-pulse">Captain On the Way</span>;
    }
    if (s.includes('ARRIVED')) {
      return <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wide bg-purple-50 text-purple-700">Arrived at Pickup</span>;
    }
    if (s.includes('PICKED')) {
      return <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wide bg-orange-50 text-[#FF6B00]">Picked Up</span>;
    }
    if (s.includes('TRANSIT')) {
      return <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wide bg-blue-50 text-[#0052CC]">In Transit</span>;
    }
    if (s.includes('DELIVERED')) {
      return <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wide bg-emerald-50 text-emerald-600">Delivered</span>;
    }
    return <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wide bg-slate-100 text-slate-700">{status}</span>;
  };

  if (loading) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center py-24 text-slate-400">
        <Truck className="animate-bounce text-[#0052CC] mb-3" size={36} />
        <p className="font-bold text-xs">Loading live tracking details...</p>
      </div>
    );
  }

  if (!trackingId || !booking) {
    return (
      <div className="bg-[#F8FAFC] min-h-full font-sans pb-24 px-4 pt-4 max-w-md md:max-w-4xl mx-auto space-y-4">
        <div className="flex items-center justify-between bg-white p-3.5 rounded-2xl border border-slate-100 shadow-xs">
          <div className="flex items-center gap-2">
            <button 
              type="button"
              onClick={() => {
                if (window.__handleAppBack) window.__handleAppBack();
                else if (window.history.length > 1) navigate(-1);
                else navigate('/dashboard');
              }}
              className="p-1 -ml-1 text-slate-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
              title="Go back"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="text-base font-black text-slate-900">Track Deliveries</h2>
          </div>
          <button onClick={() => navigate('/dashboard')} className="text-xs font-bold text-[#0052CC]">
            Dashboard
          </button>
        </div>

        <div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight">Active Deliveries</h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">Real-time status of your shipments</p>
        </div>

        <div className="space-y-3">
          {activeShipments.map(shipment => (
            <div
              key={shipment._id}
              onClick={() => navigate(`/track/${shipment.trackingId}`)}
              className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs hover:border-blue-200 active:scale-[0.99] transition-all cursor-pointer space-y-3"
            >
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0052CC] flex items-center justify-center">
                    <Truck size={18} />
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-slate-900">Order #{shipment.trackingId}</h3>
                    <p className="text-[10px] text-slate-400 font-medium">Click to view live route &amp; timeline</p>
                  </div>
                </div>
                {getStatusBadge(shipment.status)}
              </div>

              <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 flex items-center justify-between text-xs font-bold text-slate-700">
                <span className="truncate max-w-[120px]">{shipment.pickupLocation?.city || 'Origin'}</span>
                <span className="text-[#0052CC]">→</span>
                <span className="truncate max-w-[120px]">{shipment.dropLocation?.city || 'Destination'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Target Location and Position Calculation
  const pickupLat = booking.pickupLocation?.lat ? Number(booking.pickupLocation.lat) : null;
  const pickupLng = booking.pickupLocation?.lng ? Number(booking.pickupLocation.lng) : null;
  const dropLat = booking.dropLocation?.lat ? Number(booking.dropLocation.lat) : null;
  const dropLng = booking.dropLocation?.lng ? Number(booking.dropLocation.lng) : null;

  const isCancelledOrFailed = ['Cancelled', 'Failed'].includes(booking.status);
  const isPickupStage = ['Pending', 'Booking Confirmed', 'Rider Assigned', 'Rider On the Way', 'Arrived at Pickup'].includes(booking.status);
  const isLiveTrackingStarted = !isCancelledOrFailed && [
    'Rider On the Way',
    'Arrived at Pickup',
    'Picked Up',
    'Source Hub Received',
    'Sorted',
    'Partner Handover',
    'In Transit',
    'Destination Hub Received',
    'Out for Delivery',
    'Delivered'
  ].includes(booking.status);
  const targetCoords = isPickupStage ? [pickupLat, pickupLng] : [dropLat, dropLng];
  const defaultCenter = (pickupLat && pickupLng) ? [pickupLat, pickupLng] : ((dropLat && dropLng) ? [dropLat, dropLng] : [17.3850, 78.4867]);

  // Dynamic Rapido-Style Real-Time ETA & Live Distance Computation
  let dynamicEta = '';
  let distanceKm = null;
  let liveDistanceLabel = '';
  let liveEtaShortLabel = '';

  const effectiveSpeedKmh = (riderLocation?.speed && riderLocation.speed > 5) ? riderLocation.speed : 25;
  const formatLiveDistance = (km) => {
    if (km === null || km === undefined) return '';
    if (km < 1) return `${Math.max(10, Math.round(km * 1000))} m`;
    return `${km.toFixed(2)} km`;
  };

  if (isCancelledOrFailed) {
    dynamicEta = '';
  } else if (booking.status === 'Delivered') {
    dynamicEta = 'Delivered Successfully';
    liveDistanceLabel = '0 m';
    liveEtaShortLabel = 'Delivered';
  } else if (riderLocation && riderLocation.lat && riderLocation.lng) {
    if (isPickupStage && pickupLat && pickupLng) {
      const pickupKey = `${Number(pickupLat).toFixed(5)},${Number(pickupLng).toFixed(5)}`;
      const hasRoad = routeRoadInfo?.targetKey === pickupKey && typeof routeRoadInfo.distanceKm === 'number';
      const straightKm = calculateHaversineKm(riderLocation.lat, riderLocation.lng, pickupLat, pickupLng);
      distanceKm = hasRoad ? routeRoadInfo.distanceKm : straightKm;
      if (distanceKm !== null) {
        liveDistanceLabel = formatLiveDistance(distanceKm);
        if ((straightKm !== null && straightKm <= 0.12) || distanceKm <= 0.12 || booking.status === 'Arrived at Pickup') {
          dynamicEta = '⚡ Captain has arrived at pickup!';
          liveEtaShortLabel = 'Arrived';
        } else {
          const mins = (hasRoad && routeRoadInfo.durationMin) ? routeRoadInfo.durationMin : Math.round((distanceKm / effectiveSpeedKmh) * 60);
          liveEtaShortLabel = mins < 1 ? '< 1 min' : `~${mins} min${mins > 1 ? 's' : ''}`;
          dynamicEta = `Arriving in ${liveEtaShortLabel} (${liveDistanceLabel} away)`;
        }
      }
    } else if (!isPickupStage && dropLat && dropLng) {
      const dropKey = `${Number(dropLat).toFixed(5)},${Number(dropLng).toFixed(5)}`;
      const hasRoad = routeRoadInfo?.targetKey === dropKey && typeof routeRoadInfo.distanceKm === 'number';
      const straightKm = calculateHaversineKm(riderLocation.lat, riderLocation.lng, dropLat, dropLng);
      distanceKm = hasRoad ? routeRoadInfo.distanceKm : straightKm;
      if (distanceKm !== null) {
        liveDistanceLabel = formatLiveDistance(distanceKm);
        if ((straightKm !== null && straightKm <= 0.15) || distanceKm <= 0.15) {
          dynamicEta = '⚡ Arrived at destination!';
          liveEtaShortLabel = 'Arrived';
        } else {
          const mins = (hasRoad && routeRoadInfo.durationMin) ? routeRoadInfo.durationMin : Math.round((distanceKm / effectiveSpeedKmh) * 60);
          liveEtaShortLabel = mins < 1 ? '< 1 min' : `~${mins} min${mins > 1 ? 's' : ''}`;
          dynamicEta = `Reaching destination in ${liveEtaShortLabel} (${liveDistanceLabel} away)`;
        }
      }
    }
  }

  // Fallback if rider hasn't broadcasted yet
  if (!dynamicEta) {
    if (['Pending', 'Booking Confirmed'].includes(booking.status)) {
      dynamicEta = 'Assigning Captain nearby (~5-10 mins)';
    } else if (['Rider Assigned', 'Rider On the Way'].includes(booking.status)) {
      dynamicEta = 'Captain on the way (~10-15 mins)';
    } else {
      dynamicEta = booking.eta || 'Express (~20-30 mins)';
    }
  }

  const steps = [
    { title: 'Booking Confirmed', done: true },
    { title: 'Picked Up', done: ['Picked Up', 'In Transit', 'Out for Delivery', 'Delivered'].includes(booking.status) },
    { title: 'In Transit', done: ['In Transit', 'Out for Delivery', 'Delivered'].includes(booking.status) },
    { title: 'Out for Delivery', done: ['Out for Delivery', 'Delivered'].includes(booking.status) },
    { title: 'Delivered', done: booking.status === 'Delivered' }
  ];

  return (
    <div className="min-h-full bg-[#F8FAFC] font-sans pb-28 text-slate-900 animate-in fade-in">
      
      {/* Prominent 100-Meter Geofence Arrival Heads-Up Banner */}
      {showArrivalBanner && (
        <div className="fixed top-4 left-3 right-3 z-50 max-w-md mx-auto bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-800 text-white p-3.5 rounded-2xl shadow-2xl border-2 border-emerald-300 animate-in slide-in-from-top duration-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 animate-bounce">
              <Bell size={18} className="text-white" />
            </div>
            <div>
              <h4 className="text-xs font-black tracking-wide">🔔 Captain Alert</h4>
              <p className="text-[10px] text-emerald-100 font-semibold leading-tight">{arrivalBannerText}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button 
              onClick={() => {
                const target = window.location.pathname.startsWith('/customer') ? '/customer/notifications' : '/notifications';
                navigate(target);
              }}
              className="px-2.5 py-1.5 bg-white text-emerald-800 text-[10px] font-black rounded-xl shadow-xs hover:bg-emerald-50 active:scale-95 transition-all cursor-pointer"
            >
              View
            </button>
            <button 
              onClick={() => setShowArrivalBanner(false)}
              className="w-6 h-6 rounded-full bg-black/20 hover:bg-black/40 flex items-center justify-center text-xs font-bold cursor-pointer transition-colors"
            >
              ✕
            </button>
          </div>
        </div>
      )}
      
      {/* Top Map View Area (Within City Live Map, or Final Last-Mile Out for Delivery; Outstation Hub Transit uses Amazon-Style Milestones) */}
      {(() => {
        const isOutstationOrder = booking.deliveryMode === 'HUB_RELAY' || booking.deliveryMode === 'DIRECT_OUTSTATION';
        return isLiveTrackingStarted && (!isOutstationOrder || booking.status === 'Out for Delivery');
      })() ? (
      <div className="relative h-[260px] md:h-[340px] w-full shrink-0">
        <MapContainer center={defaultCenter} zoom={13} scrollWheelZoom={false} className="w-full h-full z-0">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Controller to keep initial vehicle & destination in frame without overriding user zoom */}
          <MapBoundsController 
            routeCoords={routeCoordinates}
            riderPos={riderLocation ? [riderLocation.lat, riderLocation.lng] : null}
            targetPos={(targetCoords[0] && targetCoords[1]) ? targetCoords : null}
            defaultPos={defaultCenter}
            stageKey={isPickupStage ? 'pickup' : 'drop'}
          />

          {/* Swiggy/Rapido-Style Turn-by-Turn Blue Road Polyline with Navigation Depth */}
          {routeCoordinates && routeCoordinates.length > 1 && (
            <>
              {/* Dark Navy Casing Border */}
              <Polyline 
                positions={routeCoordinates} 
                pathOptions={{ color: '#0F2942', weight: 6, opacity: 0.6, lineCap: 'round', lineJoin: 'round' }} 
              />
              {/* High-Visibility Vibrant Navigation Blue Core */}
              <Polyline 
                positions={routeCoordinates} 
                pathOptions={{ color: '#0052CC', weight: 4.5, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }} 
              />
            </>
          )}

          {/* Pickup Marker (Pin A) */}
          {pickupLat && pickupLng && (
            <Marker position={[pickupLat, pickupLng]} icon={pickupPinIcon}>
              <Popup>
                <div className="text-xs font-sans">
                  <p className="font-bold text-emerald-700">📍 Pickup Location (A)</p>
                  <p className="text-slate-600 mt-0.5">{booking.pickupLocation?.address || 'Pickup Point'}</p>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Drop Location Marker (Pin B) */}
          {dropLat && dropLng && (
            <Marker position={[dropLat, dropLng]} icon={dropPinIcon}>
              <Popup>
                <div className="text-xs font-sans">
                  <p className="font-bold text-red-600">🎯 Drop Destination (B)</p>
                  <p className="text-slate-600 mt-0.5">{booking.dropLocation?.address || 'Drop Point'}</p>
                </div>
              </Popup>
            </Marker>
          )}

          {/* REAL-TIME 60 FPS SMOOTH VEHICLE MARKER WITH DYNAMIC ROTATION (Production Blueprint) */}
          {riderLocation && riderLocation.lat && riderLocation.lng && (() => {
            const rawVehicleType = booking?.metadata?.vehicleType || 
              (booking?.currentRider || booking?.assignedRider)?.riderDetails?.vehicleType || 
              booking?.packageDetails?.vehicleType || 
              'Bike';
            const captainName = booking?.currentRider?.name || booking?.assignedRider?.name || 'ZyperGo Captain';
            const activeTargetCoords = isPickupStage ? [pickupLat, pickupLng] : [dropLat, dropLng];

            return (
              <SmoothVehicleMarker
                riderLocation={riderLocation}
                vehicleType={rawVehicleType}
                targetLocation={activeTargetCoords}
                captainName={captainName}
                statusText={isPickupStage ? 'Heading to Pickup' : 'Heading to Destination'}
              />
            );
          })()}
        </MapContainer>

        {/* Floating Top Controls */}
        <div className="absolute top-4 left-4 right-4 z-10 flex justify-between items-center pointer-events-none">
          <button 
            onClick={() => navigate(-1)} 
            className="pointer-events-auto w-9 h-9 bg-white/95 backdrop-blur-md rounded-full flex items-center justify-center shadow-md text-slate-700 hover:scale-105 active:scale-95 transition-all border border-slate-100 cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          
          <div className="bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-full shadow-md flex items-center gap-1.5 pointer-events-auto border border-slate-100">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
            <span className="font-black text-[#0052CC] text-xs tracking-tight">Live Tracking</span>
          </div>

          <button 
            onClick={handleShare} 
            className="pointer-events-auto w-9 h-9 bg-[#0052CC] hover:bg-[#0047cc] rounded-full flex items-center justify-center shadow-md text-white hover:scale-105 active:scale-95 transition-all cursor-pointer"
          >
            <Share2 size={16} />
          </button>
        </div>
      </div>
      ) : isCancelledOrFailed ? (
      <div className="relative w-full shrink-0 bg-gradient-to-br from-red-700 via-red-600 to-rose-700 text-white px-5 pt-4 pb-10">
        <div className="flex justify-between items-center mb-5">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 bg-white/15 backdrop-blur-md rounded-full flex items-center justify-center text-white hover:bg-white/25 transition-all border border-white/20 cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="bg-white/15 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/20 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-white" />
            <span className="font-mono font-bold text-xs text-white">{booking.trackingId}</span>
          </div>
        </div>
        <div className="flex items-center gap-3.5 bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl p-4">
          <div className="w-12 h-12 rounded-2xl bg-white text-red-600 flex items-center justify-center shrink-0 shadow-lg">
            <XCircle size={26} />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-red-100">
              Order {booking.status}
            </p>
            <h3 className="text-sm font-black text-white mt-0.5 leading-snug">
              {(() => {
                const lastHist = booking.trackingHistory?.[booking.trackingHistory.length - 1] || booking.trackingHistory?.[0];
                const byCustomer = lastHist?.description?.toLowerCase().includes('by customer');
                return byCustomer ? 'Order Cancelled by You' : 'Order Was Cancelled by Captain';
              })()}
            </h3>
            <p className="text-[11px] text-red-50 mt-1 leading-snug">
              {booking.cancellationReason || (booking.trackingHistory?.find((h) => ['Cancelled', 'Failed'].includes(h.status))?.description) || 'You can book a new delivery anytime.'}
            </p>
          </div>
        </div>
      </div>
      ) : (
      <div className="relative w-full shrink-0 bg-gradient-to-br from-[#0F172A] via-[#0B2253] to-[#0052CC] text-white px-5 pt-4 pb-10">
        <div className="flex justify-between items-center mb-5">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 bg-white/15 backdrop-blur-md rounded-full flex items-center justify-center text-white hover:bg-white/25 transition-all border border-white/20 cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="bg-white/15 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/20 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="font-mono font-bold text-xs text-white">{booking.trackingId}</span>
          </div>
        </div>
        <div className="flex items-center gap-3.5 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FF6B00] flex items-center justify-center text-white shrink-0 shadow-lg">
            <Truck size={24} className="animate-pulse" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-amber-300">
              {booking.status === 'Rider Assigned' ? 'Awaiting Captain Dispatch' : 'Booking Confirmed'}
            </p>
            <h3 className="text-sm font-black text-white mt-0.5 leading-snug">
              {booking.status === 'Rider Assigned'
                ? 'Captain Assigned! Preparing to start...'
                : 'Finding nearby ZyperGo Captain...'}
            </h3>
            <p className="text-[11px] text-blue-100/90 mt-1 leading-snug">
              {booking.deliveryMode === 'HUB_RELAY' || booking.deliveryMode === 'DIRECT_OUTSTATION'
                ? (booking.status === 'Delivered'
                    ? 'Your parcel has been delivered safely.'
                    : ['Destination Hub Received', 'Relay Handoff Pending', 'Out for Delivery'].includes(booking.status)
                      ? 'Arriving Today — Parcel reached destination city hub.'
                      : 'In Transit via ZyperGo Hub Network — Live milestone updates below.')
                : (booking.status === 'Rider Assigned'
                    ? 'Live GPS map tracking will appear as soon as your Captain starts towards pickup.'
                    : 'Live map & ETA will appear once your Captain starts heading to pickup.')}
            </p>
          </div>
        </div>
      </div>
      )}

      <div className="max-w-md md:max-w-4xl mx-auto px-4 -mt-6 relative z-20 space-y-4">
        
        {/* Status Card with Dynamic Real-Time Arrival Time (No Hardcoded 3 Days) */}
        <div className="bg-white rounded-3xl p-4.5 border border-slate-100 shadow-md">
          <div className="flex justify-between items-start mb-3">
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Tracking Number</p>
              <h2 className="text-base font-black text-slate-900 mt-0.5">#{booking.trackingId}</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowInvoice(true)}
                className="px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-[#0052CC] border border-blue-200 text-[10px] font-black flex items-center gap-1 cursor-pointer"
              >
                <FileText size={12} />
                <span>Invoice</span>
              </button>
              {getStatusBadge(booking.status)}
            </div>
          </div>

          {/* Amazon-Style 7-Step Outstation Hub Relay Milestone Tracker */}
          {(booking.deliveryMode === 'HUB_RELAY' || booking.deliveryMode === 'DIRECT_OUTSTATION') && !isCancelledOrFailed && (() => {
            const s = booking.status;
            const reachedOrderConfirmed = ['Rider Assigned', 'Rider On the Way', 'Arrived at Pickup', 'Picked Up', 'Source Hub Received', 'Sorted', 'Partner Handover', 'In Transit', 'Destination Hub Received', 'Relay Handoff Pending', 'Out for Delivery', 'Delivered'].includes(s);
            const reachedPickedUp = ['Picked Up', 'Source Hub Received', 'Sorted', 'Partner Handover', 'In Transit', 'Destination Hub Received', 'Relay Handoff Pending', 'Out for Delivery', 'Delivered'].includes(s);
            const reachedOriginHub = ['Source Hub Received', 'Sorted', 'Partner Handover', 'In Transit', 'Destination Hub Received', 'Relay Handoff Pending', 'Out for Delivery', 'Delivered'].includes(s);
            const reachedInTransit = ['In Transit', 'Destination Hub Received', 'Relay Handoff Pending', 'Out for Delivery', 'Delivered'].includes(s);
            const reachedDestHub = ['Destination Hub Received', 'Relay Handoff Pending', 'Out for Delivery', 'Delivered'].includes(s);
            const reachedOutForDelivery = ['Out for Delivery', 'Delivered'].includes(s);
            const reachedDelivered = s === 'Delivered';

            const milestones = [
              { title: 'Order Confirmed', sub: 'Captain accepted booking', done: reachedOrderConfirmed },
              { title: 'Picked Up', sub: 'Parcel collected with Pickup OTP', done: reachedPickedUp },
              ...(booking.deliveryMode === 'HUB_RELAY' ? [
                { title: 'Arrived at Origin Hub', sub: booking.metadata?.sourceHub?.name || 'Origin City Hub', done: reachedOriginHub },
                { title: 'Dispatched / In Transit', sub: `Moving to ${booking.metadata?.destinationHub?.name || 'Destination Hub'}`, done: reachedInTransit },
                { title: 'Arrived at Destination Hub', sub: booking.metadata?.destinationHub?.name || 'Destination City Hub', done: reachedDestHub }
              ] : [
                { title: 'In Transit (Direct Truck)', sub: 'Direct point-to-point outstation', done: reachedPickedUp }
              ]),
              { title: 'Out for Delivery', sub: 'Local Captain heading to receiver', done: reachedOutForDelivery },
              { title: 'Delivered', sub: 'Handed over to receiver', done: reachedDelivered }
            ];

            const etaBanner = reachedDelivered
              ? 'Delivered Successfully'
              : reachedOutForDelivery
                ? 'Out for Delivery — Arriving Today'
                : reachedDestHub
                  ? 'Arriving Today — At Destination Hub'
                  : reachedInTransit
                    ? 'Dispatched — In Transit to Destination Hub'
                    : reachedOriginHub
                      ? 'At Origin Hub — Preparing Dispatch'
                      : 'Pickup in Progress';

            return (
              <div className="mb-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                  <span className="text-[11px] font-black text-[#0052CC] flex items-center gap-1.5">
                    <Truck size={14} /> {etaBanner}
                  </span>
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Outstation</span>
                </div>
                <div className="space-y-2">
                  {milestones.map((m, idx) => (
                    <div key={idx} className="flex items-start gap-2.5">
                      <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        m.done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'
                      }`}>
                        <CheckCircle2 size={10} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-black leading-tight ${m.done ? 'text-slate-900' : 'text-slate-400'}`}>{m.title}</p>
                        <p className="text-[10px] font-medium text-slate-500 truncate">{m.sub}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Dynamic Real-Time ETA & Live Distance Strip */}
          {isLiveTrackingStarted && distanceKm !== null && booking.status !== 'Delivered' && (
            <div className="mb-3 grid grid-cols-2 gap-2.5">
              <div className="bg-[#0F172A] text-white rounded-2xl p-3 border border-[#0052CC]/60 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-black uppercase tracking-wider text-orange-400">Live Distance</p>
                  <p className="text-base font-black text-white mt-0.5 tabular-nums">{liveDistanceLabel} away</p>
                </div>
                <span className="w-2.5 h-2.5 rounded-full bg-[#FF6B00] animate-ping" />
              </div>
              <div className="bg-[#0052CC] text-white rounded-2xl p-3 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-black uppercase tracking-wider text-blue-100">Exact ETA</p>
                  <p className="text-base font-black text-white mt-0.5 tabular-nums">{liveEtaShortLabel}</p>
                </div>
                <Clock size={18} className="text-white/90" />
              </div>
            </div>
          )}

          {/* Dynamic Real-Time ETA Box (Within-City live map only — hidden for Outstation & Cancelled/Failed) */}
          {!isCancelledOrFailed && booking.deliveryMode !== 'HUB_RELAY' && booking.deliveryMode !== 'DIRECT_OUTSTATION' && (
          <div className="bg-gradient-to-r from-blue-50/80 to-indigo-50/80 rounded-2xl p-3.5 border border-blue-100/90 flex items-center justify-between shadow-2xs">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <p className="text-[10px] font-black text-[#0052CC] uppercase tracking-wider">Estimated Arrival</p>
              </div>
              <p className="text-sm font-black text-slate-900 mt-0.5 tracking-tight">{dynamicEta}</p>
            </div>
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-[#0052CC] shadow-xs border border-blue-100">
              <Clock size={19} />
            </div>
          </div>
          )}

          {/* Permanent 4-Digit Pickup OTP Card */}
          {['Pending', 'Booking Confirmed', 'Rider Assigned', 'Rider On the Way', 'Arrived at Pickup'].includes(booking.status || 'Booking Confirmed') && (() => {
            let cachedOtp = null;
            try { cachedOtp = JSON.parse(localStorage.getItem('zypergo_user') || 'null')?.pickupOtp; } catch {}
            const pickupPin = booking.pickupOtp || booking.sender?.pickupOtp || cachedOtp || booking.proofOfDelivery?.otp || '1234';
            return (
              <div className="mt-3.5 bg-gradient-to-r from-amber-50 to-amber-100/90 rounded-2xl p-4 border-2 border-amber-300 text-center shadow-xs">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-[9px] uppercase tracking-widest">
                    START RIDE OTP
                  </span>
                  <span className="text-[10px] text-amber-800 font-bold">Share at pickup</span>
                </div>
                <div className="bg-white rounded-xl py-2 px-4 inline-block border border-amber-200 shadow-2xs my-1">
                  <span className="font-mono text-2xl font-black text-slate-950 tracking-[0.25em]">{pickupPin}</span>
                </div>
                <p className="text-[10px] font-bold text-amber-900 mt-1">
                  Share this 4-digit OTP with your Captain when he arrives at your pickup point
                </p>
              </div>
            );
          })()}

          {/* Stepper Progress Bar (Within-City only — Outstation already has the clean 7-step Amazon tracker above) */}
          {booking.deliveryMode !== 'HUB_RELAY' && booking.deliveryMode !== 'DIRECT_OUTSTATION' && (
          <div className="mt-4 pt-3 border-t border-slate-100">
            <div className="flex justify-between relative mb-2">
              <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-slate-200 -translate-y-1/2 z-0"></div>
              {steps.map((st, i) => (
                <div key={i} className="relative z-10 flex flex-col items-center">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold border-2 ${
                    st.done ? 'bg-[#0052CC] border-white text-white shadow-xs' : 'bg-slate-100 border-white text-slate-400'
                  }`}>
                    {st.done ? '✓' : i + 1}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-[8.5px] font-black text-slate-500 uppercase tracking-wider">
              <span>Booked</span>
              <span>Pickup</span>
              <span>In Transit</span>
              <span>Out</span>
              <span>Delivered</span>
            </div>
          </div>
          )}
        </div>

        {/* Assigned Captain Card with Call Action (Hidden when Cancelled/Failed) */}
        {booking.currentRider && !isCancelledOrFailed && (
          <div className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-xs flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0052CC] font-black text-sm">
                {booking.currentRider.name?.charAt(0) || 'C'}
              </div>
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">ZyperGo Captain</p>
                <p className="text-xs font-black text-slate-900">{booking.currentRider.name}</p>
                <p className="text-[10px] font-bold text-amber-500">★ 4.9 Verified Partner</p>
              </div>
            </div>
            {booking.currentRider.phone && (
              <a 
                href={`tel:${booking.currentRider.phone}`}
                className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center hover:bg-emerald-100 active:scale-95 transition-all shadow-xs"
              >
                <Phone size={17} />
              </a>
            )}
          </div>
        )}

        {/* Helper (Loader / Unloader) Live Status Card (Status only, no map tracking) */}
        {(booking.helpers?.needed || (booking.assignedHelpers && booking.assignedHelpers.length > 0)) && (
          <div className="bg-white rounded-3xl p-4 border border-teal-100 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-teal-50 text-[#006D77] flex items-center justify-center shrink-0">
                  <Package size={16} />
                </div>
                <div>
                  <p className="text-xs font-black text-slate-900">Loader / Unloader Status</p>
                  <p className="text-[10px] font-bold text-slate-500">
                    {booking.helpers?.workType || 'Load & Unload'} • {booking.helpers?.count || booking.assignedHelpers?.length || 1} Helper(s)
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-teal-50 text-[#006D77] border border-teal-200">
                {booking.assignedHelpers?.length > 0
                  ? (booking.assignedHelpers[0].status === 'Completed'
                      ? 'Completed'
                      : booking.assignedHelpers[0].status === 'Arrived'
                        ? 'Arrived'
                        : 'On the Way')
                  : 'Finding Helper'}
              </span>
            </div>

            {booking.assignedHelpers && booking.assignedHelpers.length > 0 ? (
              <div className="space-y-1.5 pt-1 border-t border-slate-100">
                {booking.assignedHelpers.map((h, i) => (
                  <div key={i} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                    <div>
                      <p className="text-xs font-black text-slate-800">{h.name || `Helper #${i + 1}`}</p>
                      <p className="text-[10px] font-semibold text-slate-500">
                        {h.roleType || 'Loader / Unloader'} • {h.status === 'Assigned' ? 'On the way to location' : h.status}
                      </p>
                    </div>
                    {h.phone && (
                      <a
                        href={`tel:${h.phone}`}
                        className="px-2.5 py-1 rounded-lg bg-[#006D77] text-white text-[10px] font-black flex items-center gap-1"
                      >
                        <Phone size={11} /> Call
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] font-semibold text-slate-500 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                Alert sent to nearby Loaders / Unloaders. You will see arrival updates here once accepted.
              </p>
            )}
          </div>
        )}

        {/* Customer Cancel Order Option (Always available before parcel pickup, even after rider accepts) */}
        {['Pending', 'Booking Confirmed', 'Rider Assigned', 'Rider On the Way', 'Arrived at Pickup'].includes(booking.status) ? (
          <div className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-xs space-y-1.5">
            <button
              type="button"
              onClick={handleCancelBooking}
              disabled={cancelling}
              className="w-full py-3 px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 font-black text-xs transition-all flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer"
            >
              <XCircle size={16} />
              <span>{cancelling ? 'Cancelling Booking...' : 'Cancel This Order'}</span>
            </button>
            <p className="text-[10.5px] text-slate-400 text-center font-semibold">
              Free cancellation before parcel is picked up by Captain.
            </p>
          </div>
        ) : booking.status === 'Cancelled' ? (
          <div className="bg-red-50 rounded-2xl p-4 border border-red-200 text-center space-y-1">
            <div className="flex items-center justify-center gap-1.5 text-red-700 font-black text-xs">
              <XCircle size={16} />
              <span>This Order Has Been Cancelled</span>
            </div>
            <p className="text-[11px] text-red-500 font-medium">
              This shipment was cancelled. You can book a new delivery anytime.
            </p>
          </div>
        ) : null}

        {/* Raw Tracking History dump hidden for Outstation — clean 7-step Amazon checklist above is sufficient */}
        {booking.deliveryMode !== 'HUB_RELAY' && booking.deliveryMode !== 'DIRECT_OUTSTATION' && (
        <div className="bg-white rounded-3xl p-4.5 border border-slate-100 shadow-xs">
          <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider mb-4">Tracking History</h3>
          
          <div className="relative border-l-2 border-slate-100 ml-3 space-y-4 pb-1">
            {booking.trackingHistory && booking.trackingHistory.length > 0 ? (
              booking.trackingHistory.map((item, idx) => (
                <div key={idx} className="relative pl-5">
                  <div className={`absolute -left-[11px] top-0 w-5 h-5 rounded-full border-2 border-white flex items-center justify-center ${
                    idx === 0 ? 'bg-[#0052CC] text-white shadow-xs' : 'bg-slate-200 text-slate-500'
                  }`}>
                    <CheckCircle2 size={10} />
                  </div>
                  <div>
                    <h4 className={`text-xs font-black ${idx === 0 ? 'text-slate-900' : 'text-slate-700'}`}>{item.status}</h4>
                    <p className="text-[10px] font-medium text-slate-400 mt-0.5">
                      {new Date(item.timestamp).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} • {item.location || 'Hub'}
                    </p>
                    {item.description && (
                      <p className="text-[11px] font-semibold text-slate-600 mt-1 bg-slate-50 p-2 rounded-xl border border-slate-100">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs font-semibold text-slate-400 pl-4">No tracking entries recorded yet.</p>
            )}
          </div>
        </div>
        )}

        {/* Route Details Card */}
        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-3">
          <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">Route &amp; Shipment</h3>
          
          <div className="space-y-2.5">
            <div className="flex items-start gap-2.5">
              <div className="w-3 h-3 rounded-full bg-emerald-600 mt-0.5 shrink-0 flex items-center justify-center text-[7px] text-white font-black">A</div>
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Pickup Location</p>
                <p className="text-xs font-bold text-slate-800">{booking.pickupLocation?.address || booking.pickupLocation?.city}</p>
              </div>
            </div>
            
            <div className="flex items-start gap-2.5">
              <div className="w-3 h-3 rounded-full bg-red-600 mt-0.5 shrink-0 flex items-center justify-center text-[7px] text-white font-black">B</div>
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Delivery Location</p>
                <p className="text-xs font-bold text-slate-800">{booking.dropLocation?.address || booking.dropLocation?.city}</p>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* In-App Cancel Booking Confirmation Modal (Replaces browser confirm with URL) */}
      {showCancelModal && (
        <div
          onClick={() => !cancelling && setShowCancelModal(false)}
          className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-5 animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-white rounded-3xl p-5 shadow-2xl border border-slate-100 text-center animate-in zoom-in-95"
          >
            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-100 text-red-600 flex items-center justify-center mx-auto mb-3">
              <XCircle size={26} />
            </div>
            <h3 className="text-base font-black text-slate-900">Cancel This Order?</h3>
            <p className="text-xs text-slate-500 font-medium mt-1.5 leading-relaxed">
              Are you sure you want to cancel this booking? Free cancellation applies before parcel pickup.
            </p>
            <div className="grid grid-cols-2 gap-2.5 mt-5">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setShowCancelModal(false)}
                className="py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={confirmCancelBooking}
                className="py-2.5 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs shadow-md shadow-red-600/20 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50"
              >
                {cancelling ? 'Cancelling...' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
      {showInvoice && <InvoiceModal booking={booking} onClose={() => setShowInvoice(false)} />}
    </div>
  );
}
