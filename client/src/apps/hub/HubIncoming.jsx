import React, { useState, useEffect } from 'react';
import {
  Truck, Navigation, CheckCircle2, Phone, User, MapPin, Package,
  RefreshCcw, Loader2, CreditCard, AlertCircle, Building2, Clock, X
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import api from '../../api';
import { getImageUrl } from '../../utils/imageUrl';
import ParcelTimeline from '../../components/common/ParcelTimeline';

const VEHICLE_OPTIONS = [
  { name: 'Scooter', maxKg: 20, base: 40, perKm: 12 },
  { name: 'Mini 3W', maxKg: 90, base: 80, perKm: 18 },
  { name: '3 Wheeler', maxKg: 500, base: 150, perKm: 22 },
  { name: 'Tata Ace', maxKg: 750, base: 250, perKm: 28 },
  { name: 'Pickup 8ft', maxKg: 1200, base: 350, perKm: 35 },
  { name: 'Pickup 9ft', maxKg: 1700, base: 450, perKm: 42 },
  { name: '14ft', maxKg: 3500, base: 700, perKm: 55 },
  { name: '17ft', maxKg: 10000, base: 900, perKm: 65 }
];

function suggestVehicleByWeight(weightKg) {
  const w = Number(weightKg) || 10;
  const match = VEHICLE_OPTIONS.find(v => w <= v.maxKg);
  return (match || VEHICLE_OPTIONS[VEHICLE_OPTIONS.length - 1]).name;
}

const isRealUrl = (u) => Boolean(u && typeof u === 'string' && !u.includes('default-parcel.png'));

export default function HubIncoming() {
  const { selectedHub } = useOutletContext();
  const getCacheKey = (hubId) => `zypergo_cache_hub_dispatch_${hubId || 'anon'}`;
  const readCache = (hubId) => {
    if (!hubId) return null;
    try {
      const raw = localStorage.getItem(getCacheKey(hubId));
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };

  const initialCache = readCache(selectedHub?._id);
  const [tab, setTab] = useState('transit'); // 'transit' | 'pending' | 'completed'
  const [orders, setOrders] = useState(() => initialCache?.orders || []);
  const [loading, setLoading] = useState(false);
  const [actionBusyId, setActionBusyId] = useState(null);
  const [notice, setNotice] = useState('');
  const [lastMileModal, setLastMileModal] = useState(null);
  const [lmVehicle, setLmVehicle] = useState('Scooter');
  const [lmDistanceKm, setLmDistanceKm] = useState(null);
  const [lmDistLoading, setLmDistLoading] = useState(false);

  const openLastMileModal = async (order) => {
    const suggested = suggestVehicleByWeight(order.packageDetails?.weight);
    setLmVehicle(suggested);
    setLmDistanceKm(null);
    setLastMileModal(order);

    const hLat = selectedHub?.address?.lat;
    const hLng = selectedHub?.address?.lng;
    const dLat = order.dropLocation?.lat;
    const dLng = order.dropLocation?.lng;
    if (hLat != null && hLng != null && dLat != null && dLng != null) {
      setLmDistLoading(true);
      try {
        const res = await api.get(`/bookings/route-distance?originLat=${hLat}&originLng=${hLng}&destLat=${dLat}&destLng=${dLng}&static=1`);
        if (res.data?.success && typeof res.data.distanceKm === 'number') {
          setLmDistanceKm(Number(res.data.distanceKm.toFixed(1)));
        }
      } catch {}
      setLmDistLoading(false);
    }
  };

  const getEstimatedPayout = (order, vehicleName, distKm) => {
    const precomputed = Number(order?.paymentFlow?.last_mile_charge) || 0;
    const v = VEHICLE_OPTIONS.find(x => x.name === vehicleName) || VEHICLE_OPTIONS[0];
    if (distKm != null && distKm > 0) {
      const roadGross = Math.round(v.base + distKm * v.perKm);
      return Math.round(roadGross * 0.80); // 80% Captain net after 20% platform commission
    }
    return precomputed > 0 ? Math.round(precomputed * 0.80) : v.base;
  };

  const fetchOrders = async (hubId = selectedHub?._id) => {
    if (!hubId) return;
    if (!readCache(hubId)) setLoading(true);
    try {
      const r = await api.get(`/hub/${hubId}/orders`);
      if (r.data?.success && r.data?.data) {
        const nextOrders = r.data.data.orders || [];
        const nextHubs = r.data.data.hubs || [];
        setOrders(nextOrders);
        try {
          localStorage.setItem(getCacheKey(hubId), JSON.stringify({ orders: nextOrders.slice(0, 30), hubs: nextHubs }));
        } catch {}
      }
    } catch (err) {
      console.error('Failed to fetch incoming hub orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedHub?._id) {
      const cached = readCache(selectedHub._id);
      if (cached) setOrders(cached.orders || []);
      fetchOrders(selectedHub._id);
    }
  }, [selectedHub?._id]);

  const handleArriveDestination = async (order) => {
    setActionBusyId(order._id);
    setNotice('');
    try {
      const r = await api.post('/hub/arrive-destination', {
        bookingId: order._id,
        hubId: selectedHub?._id
      });
      if (r.data?.success) {
        setNotice(r.data.message || `Order #${order.trackingId} marked as Arrived at ${selectedHub.name}!`);
        await fetchOrders();
        setTab('pending');
      }
    } catch (err) {
      setNotice(err.response?.data?.error || 'Failed to mark arrival at destination hub.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleBookLastMile = async (order, vehicleType, estimatedPayout, distanceKm) => {
    setActionBusyId(order._id);
    setNotice('');
    try {
      const r = await api.post('/hub/book-last-mile', {
        bookingId: order._id,
        hubId: selectedHub?._id,
        vehicleType,
        estimatedPayout,
        distanceKm
      });
      if (r.data?.success) {
        setLastMileModal(null);
        setNotice(r.data.message || `Last-mile ${vehicleType} Captain alert sent for #${order.trackingId}!`);
        await fetchOrders();
      }
    } catch (err) {
      setNotice(err.response?.data?.error || 'Failed to alert last-mile Captain.');
    } finally {
      setActionBusyId(null);
    }
  };

  if (!selectedHub) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-slate-400 font-semibold text-sm">
        No hub selected. Please select a hub from the header.
      </div>
    );
  }

  const isDestHub = (o) => String(o.metadata?.destinationHub?._id || o.metadata?.destinationHub) === String(selectedHub._id);
  const transitOrders = orders.filter(o => o.status === 'In Transit' && isDestHub(o));
  const pendingOrders = orders.filter(o => ['Destination Hub Received', 'Relay Handoff Pending'].includes(o.status) && isDestHub(o));
  const completedOrders = orders.filter(o => ['Out for Delivery', 'Delivered'].includes(o.status) && isDestHub(o));

  const activeList = tab === 'transit' ? transitOrders : tab === 'pending' ? pendingOrders : completedOrders;

  return (
    <div className="max-w-6xl mx-auto space-y-4 animate-in fade-in duration-300">
      <div className="bg-white px-5 py-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Building2 size={18} className="text-[#006D77]" />
            <span>Incoming &amp; Last-Mile</span>
          </h1>
          <p className="text-slate-500 text-xs mt-0.5 font-medium">
            Track parcels arriving from other hubs, assign local Captains for final drop delivery, and monitor live status.
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchOrders()}
          className="p-2 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer self-start sm:self-auto"
          title="Refresh"
        >
          <RefreshCcw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* 3 Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-xl border border-slate-200/80 w-fit">
        <button
          type="button"
          onClick={() => setTab('transit')}
          className={`px-3.5 py-2 rounded-lg text-xs font-black transition cursor-pointer ${
            tab === 'transit' ? 'bg-[#006D77] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Incoming Transit ({transitOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('pending')}
          className={`px-3.5 py-2 rounded-lg text-xs font-black transition cursor-pointer ${
            tab === 'pending' ? 'bg-amber-500 text-slate-950 shadow-xs' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Pending Delivery ({pendingOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('completed')}
          className={`px-3.5 py-2 rounded-lg text-xs font-black transition cursor-pointer ${
            tab === 'completed' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Out for Delivery / Completed ({completedOrders.length})
        </button>
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loading && orders.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400 font-bold text-xs">
          <Loader2 size={24} className="animate-spin mx-auto mb-2 text-[#006D77]" />
          Loading incoming parcels...
        </div>
      ) : activeList.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400 font-semibold text-xs">
          {tab === 'transit'
            ? 'No parcels currently in transit to this hub.'
            : tab === 'pending'
            ? 'No parcels waiting for last-mile delivery.'
            : 'No out-for-delivery or completed parcels yet.'}
        </div>
      ) : (
        <div className="space-y-4">
          {activeList.map(order => {
            const parcelPhotos = [...new Set([
              ...(Array.isArray(order.photos?.parcelUrls) ? order.photos.parcelUrls : []),
              order.photos?.parcelUrl
            ].filter(isRealUrl))];
            const senderPhone = order.senderDetails?.phone || order.sender?.phone || '';
            const senderName = order.senderDetails?.name || order.sender?.name || 'Sender';
            const receiverPhone = order.receiver?.phone || '';
            const receiverAltPhone = order.receiver?.alternatePhone || '';
            const receiverName = order.receiver?.name || 'Receiver';

            return (
              <div key={order._id} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-black text-sm text-[#0052CC]">#{order.trackingId}</span>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-teal-50 text-[#006D77] border border-teal-200">
                      {order.status}
                    </span>
                    {order.packageDetails?.fragile && (
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-red-100 text-red-700 flex items-center gap-0.5">
                        <AlertCircle size={10} /> FRAGILE
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-slate-600 flex items-center gap-2">
                    <Package size={12} />
                    <span>{order.packageDetails?.weight || '-'} kg • {order.packageDetails?.category || 'Parcel'}</span>
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  {/* Amazon-Style Tracking Timeline */}
                  <ParcelTimeline status={order.status} />

                  {/* Transit & Collection Point Details (for Train / Air / Bus / Road Linehaul) */}
                  {order.metadata?.transitDetails?.mode && (
                    <div className="p-3.5 rounded-xl bg-teal-50/80 border-2 border-[#006D77]/25 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-black uppercase px-2.5 py-0.5 rounded bg-[#006D77] text-white text-[10px]">
                          {order.metadata.transitDetails.mode}
                        </span>
                        {order.metadata.transitDetails.expectedArrival && (
                          <span className="font-black text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full text-[10px] flex items-center gap-1">
                            <Clock size={11} /> ETA: {new Date(order.metadata.transitDetails.expectedArrival).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {order.metadata.transitDetails.collectionPoint && (
                          <div>
                            <span className="text-[10px] font-black uppercase text-slate-500 block">Collect From</span>
                            <span className="font-bold text-slate-900">{order.metadata.transitDetails.collectionPoint}</span>
                          </div>
                        )}
                        {(order.metadata.transitDetails.carrierRef || order.metadata.transitDetails.lrNumber) && (
                          <div>
                            <span className="text-[10px] font-black uppercase text-slate-500 block">Carrier / LR / Receipt No.</span>
                            <span className="font-bold text-slate-900 font-mono">
                              {[order.metadata.transitDetails.carrierRef, order.metadata.transitDetails.lrNumber].filter(Boolean).join(' • ')}
                            </span>
                          </div>
                        )}
                      </div>
                      {order.metadata.transitDetails.receiptPhoto && (
                        <a
                          href={getImageUrl(order.metadata.transitDetails.receiptPhoto)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 pt-1 font-black text-[#0052CC] hover:underline"
                        >
                          <img src={getImageUrl(order.metadata.transitDetails.receiptPhoto)} alt="Receipt" className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                          <span>View Booking / LR Receipt Photo</span>
                        </a>
                      )}
                    </div>
                  )}

                  {/* Parcel Photos */}
                  {parcelPhotos.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {parcelPhotos.map((url, idx) => (
                        <a
                          key={idx}
                          href={getImageUrl(url)}
                          target="_blank"
                          rel="noreferrer"
                          className="relative block w-20 h-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 shadow-2xs"
                        >
                          <img
                            src={getImageUrl(url)}
                            alt={`Photo ${idx + 1}`}
                            onError={(e) => {
                              const a = e.currentTarget.closest('a');
                              if (a) a.style.display = 'none';
                            }}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[9px] font-bold text-center py-0.5">
                            {parcelPhotos.length > 1 ? `Photo ${idx + 1}` : 'Parcel'}
                          </span>
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Origin Hub + Final Drop */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100 space-y-1">
                      <div className="text-[10px] font-black uppercase text-blue-700 flex items-center gap-1">
                        <Truck size={12} /> From Origin Hub &amp; Sender
                      </div>
                      <p className="font-bold text-slate-900">
                        {order.metadata?.sourceHub?.name || 'Origin Hub'}
                        {order.metadata?.sourceHub?.address?.city ? ` (${order.metadata.sourceHub.address.city})` : ''}
                      </p>
                      <div className="pt-1 border-t border-blue-100 flex flex-wrap items-center gap-2 font-bold text-slate-700">
                        <span className="flex items-center gap-1"><User size={11} className="text-blue-600" /> {senderName}</span>
                        {senderPhone && (
                          <a href={`tel:${senderPhone}`} className="text-blue-700 font-mono flex items-center gap-1 hover:underline">
                            <Phone size={11} /> {senderPhone}
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100 space-y-1">
                      <div className="text-[10px] font-black uppercase text-emerald-700 flex items-center gap-1">
                        <MapPin size={12} /> Final Drop &amp; Receiver
                      </div>
                      <p className="font-semibold text-slate-800">{order.dropLocation?.address || 'N/A'}</p>
                      <div className="pt-1 border-t border-emerald-100 flex flex-wrap items-center gap-2 font-bold text-slate-800">
                        <span className="flex items-center gap-1"><User size={11} className="text-emerald-600" /> {receiverName}</span>
                        {receiverPhone && (
                          <a href={`tel:${receiverPhone}`} className="text-emerald-700 font-mono flex items-center gap-1 hover:underline">
                            <Phone size={11} /> {receiverPhone}
                          </a>
                        )}
                        {receiverAltPhone && (
                          <a href={`tel:${receiverAltPhone}`} className="text-blue-700 font-mono flex items-center gap-1 hover:underline">
                            <Phone size={11} /> {receiverAltPhone}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Payment Summary */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs">
                    <span className="flex items-center gap-1.5 font-bold text-teal-300">
                      <CreditCard size={13} />
                      {order.paymentFlow?.payment_mode || order.payment?.mode || 'PREPAID'} • {order.payment?.status || 'Pending'}
                    </span>
                    <span className="font-black text-emerald-400">
                      Total: ₹{order.pricing?.total ?? 0}
                    </span>
                  </div>

                  {/* Stage Action Button */}
                  {tab === 'transit' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-teal-50/70 border border-teal-200 rounded-xl p-3">
                      <p className="text-xs font-bold text-teal-900">Confirm when this parcel physically arrives at <strong>{selectedHub.name}</strong>.</p>
                      <button
                        type="button"
                        disabled={actionBusyId === order._id}
                        onClick={() => handleArriveDestination(order)}
                        className="px-4 py-2 rounded-lg bg-[#006D77] hover:bg-[#00555d] text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        <CheckCircle2 size={14} />
                        <span>{actionBusyId === order._id ? 'Updating...' : 'Arrived at Destination Hub'}</span>
                      </button>
                    </div>
                  )}

                  {tab === 'pending' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50/70 border border-amber-200 rounded-xl p-3">
                      <p className="text-xs font-bold text-amber-900">
                        {order.status === 'Relay Handoff Pending'
                          ? 'Rider alert sent — waiting for a local Captain to accept.'
                          : 'Parcel is ready for final delivery to the customer drop location.'}
                      </p>
                      <button
                        type="button"
                        disabled={actionBusyId === order._id}
                        onClick={() => openLastMileModal(order)}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        <Navigation size={14} />
                        <span>
                          {actionBusyId === order._id
                            ? 'Sending...'
                            : order.status === 'Relay Handoff Pending'
                            ? 'Re-send Captain Alert'
                            : 'Book Last-Mile Captain'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Book Last-Mile Captain Modal (Vehicle Selector + Road KM Payout + 20km Radius Fallback) */}
      {lastMileModal && (() => {
        const estPayout = getEstimatedPayout(lastMileModal, lmVehicle, lmDistanceKm);
        return (
          <div
            onClick={() => setLastMileModal(null)}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-200 overflow-hidden"
            >
              <div className="px-5 py-4 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between">
                <div>
                  <h3 className="font-black text-base">Book Last-Mile Captain</h3>
                  <p className="text-xs text-emerald-100 font-semibold">
                    Order #{lastMileModal.trackingId} • {lastMileModal.packageDetails?.weight || '-'} kg
                  </p>
                </div>
                <button type="button" onClick={() => setLastMileModal(null)} className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer">
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500">
                    Select Vehicle Type (Auto-suggested by weight)
                  </label>
                  <select
                    value={lmVehicle}
                    onChange={(e) => setLmVehicle(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-emerald-600"
                  >
                    {VEHICLE_OPTIONS.map(v => (
                      <option key={v.name} value={v.name}>
                        {v.name} (up to {v.maxKg} kg)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Hub → Drop Distance</span>
                    <span className="text-base font-black text-slate-900 mt-0.5 block">
                      {lmDistLoading ? 'Calculating...' : (lmDistanceKm != null ? `${lmDistanceKm} km` : 'Est. Local')}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <span className="text-[10px] font-bold uppercase text-emerald-700 block">Captain Payout</span>
                    <span className="text-base font-black text-emerald-700 mt-0.5 block">
                      ₹{estPayout.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="px-3 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-900">
                  Alerts online <strong>{lmVehicle}</strong> Captains within <strong>20 km</strong> first; if none nearby, automatically alerts <strong>all online {lmVehicle} Captains</strong> (Socket + FCM Buzzer).
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setLastMileModal(null)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-black cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={actionBusyId === lastMileModal._id}
                    onClick={() => handleBookLastMile(lastMileModal, lmVehicle, estPayout, lmDistanceKm)}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Navigation size={14} />
                    <span>{actionBusyId === lastMileModal._id ? 'Sending...' : 'Send Captain Alert'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
