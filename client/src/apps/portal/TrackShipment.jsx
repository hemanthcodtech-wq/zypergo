import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Search, Package, CheckCircle2, ArrowLeft, Truck, MapPin, ArrowRight, Radio } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { io } from 'socket.io-client';
import api from '../../api';
import { ZYPERGO_LOGO } from '../../assets/logoDataUri';
import { createLiveVehicleMarkerIcon } from '../../utils/mapVehicleIcons';

const createPin = (label, bg) => L.divIcon({
  className: 'custom-public-pin',
  html: `<div style="background:${bg};color:#fff;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:12px;border:2px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,0.3);">${label}</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

const pickupPin = createPin('A', '#16A34A');
const dropPin = createPin('B', '#DC2626');

export default function TrackShipment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [trackingId, setTrackingId] = useState(id || '');
  const [shipment, setShipment] = useState(null);
  const [riderLoc, setRiderLoc] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (id) {
      handleSearch(null, id);
    }
  }, [id]);

  // Real-time socket updates for Receiver (No login or receiver GPS required)
  useEffect(() => {
    if (!shipment?.trackingId) return;
    const baseUrl = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace('/api', '') : window.location.origin;
    const socket = io(baseUrl, { transports: ['websocket', 'polling'] });
    socket.emit('join_tracking_room', shipment.trackingId);

    socket.on('order_status_update', (payload) => {
      if (payload?.booking) {
        setShipment(payload.booking);
      } else if (payload?.status) {
        setShipment(prev => prev ? { ...prev, status: payload.status } : prev);
      }
    });

    socket.on('rider_location_update', (loc) => {
      if (loc?.lat != null && loc?.lng != null) {
        setRiderLoc({ lat: loc.lat, lng: loc.lng });
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [shipment?.trackingId]);

  const handleSearch = async (e, forceId = null) => {
    if (e) e.preventDefault();
    const searchId = (forceId || trackingId || '').trim().toUpperCase();
    if (!searchId) return;

    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/bookings/${searchId}`);
      if (res.data && res.data.data) {
        const b = res.data.data;
        setShipment(b);
        const cur = b.currentRider?.riderDetails?.currentLocation;
        if (cur?.lat != null && cur?.lng != null) {
          setRiderLoc({ lat: cur.lat, lng: cur.lng });
        }
        if (!forceId) navigate(`/track/${searchId}`);
      } else {
        setError('Tracking ID not found. Please check and try again.');
        setShipment(null);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Tracking ID not found. Please verify the code.');
      setShipment(null);
    } finally {
      setLoading(false);
    }
  };

  if (!shipment && !loading) {
    return (
      <div className="flex-1 bg-[#F8FAFC] min-h-screen py-12 px-4 flex flex-col items-center justify-center font-sans">
        <div className="w-full max-w-md bg-white p-6 rounded-3xl shadow-sm border border-slate-100 space-y-6">
          <div className="text-center">
            <img src={ZYPERGO_LOGO} alt="ZyperGo" className="h-9 mx-auto mb-3 object-contain" />
            <h1 className="text-2xl font-black text-slate-900 leading-tight">
              Track Your <span className="text-[#FF6B00]">Package</span>
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-1">
              Enter your Tracking ID — no login or location permission needed
            </p>
          </div>

          <form onSubmit={handleSearch} className="space-y-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="text"
                value={trackingId}
                onChange={(e) => setTrackingId(e.target.value.toUpperCase())}
                placeholder="e.g. ZYP95589497"
                className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:border-[#0052CC] focus:ring-2 focus:ring-[#0052CC]/20 outline-none font-mono font-bold text-base uppercase text-slate-900 transition-all"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading || !trackingId}
              className="w-full bg-[#0052CC] hover:bg-[#0047cc] text-white py-3.5 rounded-2xl font-black text-sm shadow-md active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Track Order</span>
              <ArrowRight size={17} />
            </button>
          </form>

          {error && (
            <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-bold text-center border border-red-200">
              {error}
            </div>
          )}

          <div className="pt-2 text-center">
            <p className="text-[11px] font-bold text-slate-400">Fast • Secure • Live Public Parcel Tracking</p>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex-1 bg-[#F8FAFC] min-h-screen flex flex-col items-center justify-center text-slate-400">
        <Truck className="animate-bounce text-[#0052CC] mb-3" size={36} />
        <p className="text-xs font-bold">Searching shipment records...</p>
      </div>
    );
  }

  const isOutstation = shipment.deliveryMode === 'HUB_RELAY' || shipment.deliveryMode === 'DIRECT_OUTSTATION';
  const showLiveMap = (!isOutstation || shipment.status === 'Out for Delivery') &&
    ['Rider Assigned', 'Rider On the Way', 'Arrived at Pickup', 'Picked Up', 'In Transit', 'Out for Delivery'].includes(shipment.status);

  const pLat = shipment.pickupLocation?.lat;
  const pLng = shipment.pickupLocation?.lng;
  const dLat = shipment.dropLocation?.lat;
  const dLng = shipment.dropLocation?.lng;
  const mapCenter = riderLoc
    ? [riderLoc.lat, riderLoc.lng]
    : (pLat && pLng) ? [pLat, pLng]
    : (dLat && dLng) ? [dLat, dLng]
    : [17.3850, 78.4867];

  const vehicleIcon = createLiveVehicleMarkerIcon(shipment.metadata?.vehicleType || 'Bike');

  const s = shipment.status;
  const reachedOrderConfirmed = ['Rider Assigned', 'Rider On the Way', 'Arrived at Pickup', 'Picked Up', 'Source Hub Received', 'Sorted', 'Partner Handover', 'In Transit', 'Destination Hub Received', 'Relay Handoff Pending', 'Out for Delivery', 'Delivered'].includes(s);
  const reachedPickedUp = ['Picked Up', 'Source Hub Received', 'Sorted', 'Partner Handover', 'In Transit', 'Destination Hub Received', 'Relay Handoff Pending', 'Out for Delivery', 'Delivered'].includes(s);
  const reachedOriginHub = ['Source Hub Received', 'Sorted', 'Partner Handover', 'In Transit', 'Destination Hub Received', 'Relay Handoff Pending', 'Out for Delivery', 'Delivered'].includes(s);
  const reachedInTransit = ['In Transit', 'Destination Hub Received', 'Relay Handoff Pending', 'Out for Delivery', 'Delivered'].includes(s);
  const reachedDestHub = ['Destination Hub Received', 'Relay Handoff Pending', 'Out for Delivery', 'Delivered'].includes(s);
  const reachedOutForDelivery = ['Out for Delivery', 'Delivered'].includes(s);
  const reachedDelivered = s === 'Delivered';

  const milestones = isOutstation
    ? [
        { title: 'Order Confirmed', sub: 'Captain accepted booking', done: reachedOrderConfirmed },
        { title: 'Picked Up', sub: 'Parcel collected from sender', done: reachedPickedUp },
        ...(shipment.deliveryMode === 'HUB_RELAY'
          ? [
              { title: 'Arrived at Origin Hub', sub: shipment.metadata?.sourceHub?.name || 'Origin City Hub', done: reachedOriginHub },
              { title: 'Dispatched / In Transit', sub: `Moving to ${shipment.metadata?.destinationHub?.name || 'Destination Hub'}`, done: reachedInTransit },
              { title: 'Arrived at Destination Hub', sub: shipment.metadata?.destinationHub?.name || 'Destination City Hub', done: reachedDestHub }
            ]
          : [{ title: 'In Transit (Direct Truck)', sub: 'Direct outstation route', done: reachedPickedUp }]),
        { title: 'Out for Delivery', sub: 'Local Captain heading to receiver', done: reachedOutForDelivery },
        { title: 'Delivered', sub: 'Handed over to receiver', done: reachedDelivered }
      ]
    : [
        { title: 'Order Confirmed', sub: 'Captain assigned to pickup', done: reachedOrderConfirmed },
        { title: 'Picked Up', sub: 'Parcel collected', done: reachedPickedUp },
        { title: 'Out for Delivery', sub: 'Heading to drop location', done: reachedPickedUp || reachedOutForDelivery },
        { title: 'Delivered', sub: 'Handed over to receiver', done: reachedDelivered }
      ];

  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-24 font-sans text-slate-900">
      {/* Top Header */}
      <div className="bg-white px-4 py-3.5 flex items-center justify-between sticky top-0 z-20 shadow-xs border-b border-slate-100">
        <button onClick={() => navigate(-1)} className="p-1.5 rounded-full hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer">
          <ArrowLeft size={20} />
        </button>
        <img src={ZYPERGO_LOGO} alt="ZyperGo" className="h-7 w-auto object-contain" />
        <button onClick={() => { setShipment(null); setTrackingId(''); navigate('/track'); }} className="text-xs font-bold text-[#0052CC] cursor-pointer">
          New Search
        </button>
      </div>

      <div className="max-w-md md:max-w-3xl mx-auto p-4 space-y-4">
        {/* Live Map (Within City or Final Last-Mile Out for Delivery) */}
        {showLiveMap && (
          <div className="rounded-3xl overflow-hidden shadow-md border border-slate-200 h-[260px] md:h-[320px] relative">
            <div className="absolute top-3 left-3 z-[400] bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-full shadow-sm border border-emerald-200 flex items-center gap-1.5 text-[11px] font-black text-emerald-700">
              <Radio size={13} className="animate-pulse text-emerald-600" />
              <span>Live Tracking Active</span>
            </div>
            <MapContainer center={mapCenter} zoom={13} scrollWheelZoom={false} className="w-full h-full z-0">
              <TileLayer
                attribution='&copy; OpenStreetMap'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {pLat && pLng && (
                <Marker position={[pLat, pLng]} icon={pickupPin}>
                  <Popup>Pickup: {shipment.pickupLocation?.address}</Popup>
                </Marker>
              )}
              {dLat && dLng && (
                <Marker position={[dLat, dLng]} icon={dropPin}>
                  <Popup>Drop: {shipment.dropLocation?.address}</Popup>
                </Marker>
              )}
              {riderLoc && (
                <Marker position={[riderLoc.lat, riderLoc.lng]} icon={vehicleIcon}>
                  <Popup>ZyperGo Captain Live Location</Popup>
                </Marker>
              )}
            </MapContainer>
          </div>
        )}

        {/* Status Hero Card */}
        <div className="bg-white p-5 rounded-3xl shadow-xs border border-slate-100 space-y-4">
          <div className="flex justify-between items-start gap-2">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 bg-blue-50 text-[#0052CC] rounded-2xl flex items-center justify-center shrink-0">
                <Package size={22} />
              </div>
              <div>
                <h2 className="font-black text-slate-900 text-sm">{shipment.packageDetails?.category || 'Parcel Delivery'}</h2>
                <p className="text-slate-400 text-xs font-mono font-bold mt-0.5">#{shipment.trackingId}</p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wide bg-blue-50 text-[#0052CC]">
              {shipment.status}
            </span>
          </div>

          {/* Amazon-Style Milestones */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2.5">
            {milestones.map((m, i) => (
              <div key={i} className="flex items-start gap-2.5">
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

        {/* Route Details */}
        <div className="bg-white p-5 rounded-3xl shadow-xs border border-slate-100 space-y-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
            <MapPin size={14} className="text-[#0052CC]" /> Delivery Route
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Origin</p>
              <p className="font-bold text-slate-800 mt-0.5">{shipment.pickupLocation?.address || 'Origin'}</p>
            </div>
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Destination</p>
              <p className="font-bold text-slate-800 mt-0.5">{shipment.dropLocation?.address || 'Destination'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
