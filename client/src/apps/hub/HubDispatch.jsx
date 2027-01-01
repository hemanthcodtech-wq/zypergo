import React, { useState, useEffect } from 'react';
import {
  Truck, Send, CheckCircle2, Phone, User, MapPin, Package,
  RefreshCcw, Loader2, CreditCard, AlertCircle, X, Clock, Upload
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import api from '../../api';
import { getImageUrl } from '../../utils/imageUrl';
import ParcelTimeline from '../../components/common/ParcelTimeline';

function calcHubDistKm(lat1, lng1, lat2, lng2) {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const isRealUrl = (u) => Boolean(u && typeof u === 'string' && !u.includes('default-parcel.png'));

export default function HubDispatch() {
  const { selectedHub } = useOutletContext();
  const getCacheKey = (hubId) => `zypergo_cache_hub_dispatch_${hubId || 'anon'}`;
  const getDistCacheKey = (hubId) => `zypergo_cache_hub_dist_${hubId || 'anon'}`;
  const readCache = (hubId) => {
    if (!hubId) return null;
    try {
      const raw = localStorage.getItem(getCacheKey(hubId));
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };
  const readDistCache = (hubId) => {
    if (!hubId) return {};
    try {
      const raw = localStorage.getItem(getDistCacheKey(hubId));
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  };

  const initialCache = readCache(selectedHub?._id);
  const [tab, setTab] = useState('pending'); // 'pending' | 'completed'
  const [orders, setOrders] = useState(() => initialCache?.orders || []);
  const [allActiveHubs, setAllActiveHubs] = useState(() => initialCache?.hubs || []);
  const [loading, setLoading] = useState(false);
  const [targetHubSelection, setTargetHubSelection] = useState({});
  const [roadDistances, setRoadDistances] = useState(() => readDistCache(selectedHub?._id));
  const [actionBusyId, setActionBusyId] = useState(null);
  const [notice, setNotice] = useState('');
  const [dispatchModal, setDispatchModal] = useState(null); // { order, targetHubId, targetHubName }
  const [transitForm, setTransitForm] = useState({
    transitMode: 'Train',
    customTransitMode: '',
    collectionPoint: '',
    carrierRef: '',
    lrNumber: '',
    expectedArrival: '',
    receiptPhoto: ''
  });

  const handleReceiptUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 1000;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
          else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        setTransitForm(prev => ({ ...prev, receiptPhoto: canvas.toDataURL('image/jpeg', 0.72) }));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const openDispatchModal = (order, targetHubId) => {
    if (!targetHubId) return;
    const targetHub = allActiveHubs.find(h => String(h._id) === String(targetHubId));
    setTransitForm({
      transitMode: 'Train',
      customTransitMode: '',
      collectionPoint: '',
      carrierRef: '',
      lrNumber: '',
      expectedArrival: '',
      receiptPhoto: ''
    });
    setDispatchModal({ order, targetHubId, targetHubName: targetHub?.name || 'Destination Hub' });
  };

  const fetchOrders = async (hubId = selectedHub?._id) => {
    if (!hubId) return;
    const cached = readCache(hubId);
    if (!cached) setLoading(true);
    try {
      const r = await api.get(`/hub/${hubId}/orders`);
      if (r.data?.success && r.data?.data) {
        const nextOrders = r.data.data.orders || [];
        const nextHubs = r.data.data.hubs || [];
        setOrders(nextOrders);
        setAllActiveHubs(nextHubs);
        try {
          localStorage.setItem(getCacheKey(hubId), JSON.stringify({
            orders: nextOrders.slice(0, 30),
            hubs: nextHubs
          }));
        } catch {
          // If base64 photos exceed localStorage quota, cache lightweight copy without inline base64
          try {
            const liteOrders = nextOrders.slice(0, 30).map(o => ({
              ...o,
              photos: {
                parcelUrl: (o.photos?.parcelUrl && !o.photos.parcelUrl.startsWith('data:')) ? o.photos.parcelUrl : undefined,
                parcelUrls: Array.isArray(o.photos?.parcelUrls) ? o.photos.parcelUrls.filter(u => u && !u.startsWith('data:')) : []
              }
            }));
            localStorage.setItem(getCacheKey(hubId), JSON.stringify({ orders: liteOrders, hubs: nextHubs }));
          } catch {}
        }
      }
    } catch (err) {
      console.error('Failed to load hub dispatch orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedHub?._id) {
      const cached = readCache(selectedHub._id);
      if (cached) {
        setOrders(cached.orders || []);
        setAllActiveHubs(cached.hubs || []);
      }
      setRoadDistances(readDistCache(selectedHub._id));
      fetchOrders(selectedHub._id);
    }
  }, [selectedHub?._id]);

  // Fetch exact static road driving distances (Google Routes API TRAFFIC_UNAWARE / OSRM fallback)
  useEffect(() => {
    if (!selectedHub?._id || orders.length === 0 || allActiveHubs.length === 0) return;
    const pendingList = orders.filter(o =>
      o.status === 'Source Hub Received' &&
      (!o.metadata?.sourceHub || String(o.metadata.sourceHub?._id || o.metadata.sourceHub) === String(selectedHub._id))
    );
    const candidates = allActiveHubs.filter(h => String(h._id) !== String(selectedHub._id));
    let cancelled = false;

    const tasks = [];
    pendingList.forEach(order => {
      const dLat = order.dropLocation?.lat;
      const dLng = order.dropLocation?.lng;
      if (dLat == null || dLng == null) return;
      candidates.forEach(h => {
        const hLat = h.address?.lat;
        const hLng = h.address?.lng;
        if (hLat == null || hLng == null) return;
        const key = `${order._id}_${h._id}`;
        if (roadDistances[key] !== undefined) return;
        tasks.push({ key, dLat, dLng, hLat, hLng });
      });
    });

    if (tasks.length === 0) return;

    Promise.allSettled(
      tasks.map(t =>
        api.get(`/bookings/route-distance?originLat=${t.hLat}&originLng=${t.hLng}&destLat=${t.dLat}&destLng=${t.dLng}&static=1`)
          .then(res => ({
            key: t.key,
            km: res.data?.success && typeof res.data.distanceKm === 'number'
              ? Number(res.data.distanceKm.toFixed(1))
              : null
          }))
      )
    ).then(results => {
      if (cancelled) return;
      const updates = {};
      results.forEach(r => {
        if (r.status === 'fulfilled' && r.value.km !== null) {
          updates[r.value.key] = r.value.km;
        }
      });
      if (Object.keys(updates).length > 0) {
        setRoadDistances(prev => {
          const next = { ...prev, ...updates };
          try { localStorage.setItem(getDistCacheKey(selectedHub?._id), JSON.stringify(next)); } catch {}
          return next;
        });
      }
    });

    return () => { cancelled = true; };
  }, [orders, allActiveHubs, selectedHub?._id]);

  const handleDispatch = async (order, targetHubId, details = {}) => {
    if (!targetHubId) return;
    setActionBusyId(order._id);
    setNotice('');
    try {
      const r = await api.post('/hub/dispatch-to-hub', {
        bookingId: order._id,
        targetHubId,
        sourceHubId: selectedHub?._id,
        ...details
      });
      if (r.data?.success) {
        setDispatchModal(null);
        setNotice(r.data.message || `Order #${order.trackingId} dispatched to Destination Hub! Notification sent.`);
        await fetchOrders();
        setTab('completed');
      }
    } catch (err) {
      setNotice(err.response?.data?.error || 'Failed to dispatch order.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRequestLoader = async (order) => {
    setActionBusyId(order._id);
    setNotice('');
    try {
      const r = await api.post('/hub/request-loader', {
        bookingId: order._id,
        hubId: selectedHub?._id,
        workType: 'Load Only'
      });
      if (r.data?.success) {
        setNotice(r.data.message || 'Loader request sent to nearby Helpers!');
        await fetchOrders();
      }
    } catch (err) {
      setNotice(err.response?.data?.error || 'Failed to request loader.');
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

  const pendingOrders = orders.filter(o =>
    o.status === 'Source Hub Received' &&
    (!o.metadata?.sourceHub || String(o.metadata.sourceHub?._id || o.metadata.sourceHub) === String(selectedHub._id))
  );

  const completedDispatches = orders.filter(o =>
    ['In Transit', 'Destination Hub Received', 'Out for Delivery', 'Delivered'].includes(o.status) &&
    String(o.metadata?.sourceHub?._id || o.metadata?.sourceHub) === String(selectedHub._id)
  );

  const activeList = tab === 'pending' ? pendingOrders : completedDispatches;

  return (
    <div className="max-w-6xl mx-auto space-y-4 animate-in fade-in duration-300">
      {/* Header */}
      <div className="bg-white px-5 py-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Truck size={18} className="text-[#006D77]" />
            <span>Pending Parcels to Dest Hub</span>
          </h1>
          <p className="text-slate-500 text-xs mt-0.5 font-medium">
            View full parcel photos, customer/receiver phone numbers, and dispatch to the nearest destination hub.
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

      {/* Tabs */}
      <div className="flex items-center gap-2 bg-white p-1.5 rounded-xl border border-slate-200/80 w-fit">
        <button
          type="button"
          onClick={() => setTab('pending')}
          className={`px-4 py-2 rounded-lg text-xs font-black transition cursor-pointer ${
            tab === 'pending' ? 'bg-[#0052CC] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Pending to Dispatch ({pendingOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('completed')}
          className={`px-4 py-2 rounded-lg text-xs font-black transition cursor-pointer ${
            tab === 'completed' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Completed Dispatches ({completedDispatches.length})
        </button>
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Orders List */}
      {loading && orders.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400 font-bold text-xs">
          <Loader2 size={24} className="animate-spin mx-auto mb-2 text-[#006D77]" />
          Loading parcels...
        </div>
      ) : activeList.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400 font-semibold text-xs">
          {tab === 'pending'
            ? 'No pending parcels waiting to dispatch to destination hub.'
            : 'No completed dispatches yet.'}
        </div>
      ) : (
        <div className="space-y-4">
          {activeList.map(order => {
            const parcelPhotos = [...new Set([
              ...(Array.isArray(order.photos?.parcelUrls) ? order.photos.parcelUrls : []),
              order.photos?.parcelUrl
            ].filter(isRealUrl))];
            const billUrl = isRealUrl(order.photos?.billUrl) ? order.photos.billUrl : null;
            const senderPhone = order.senderDetails?.phone || order.sender?.phone || '';
            const senderName = order.senderDetails?.name || order.sender?.name || 'Sender';
            const receiverPhone = order.receiver?.phone || '';
            const receiverAltPhone = order.receiver?.alternatePhone || '';
            const receiverName = order.receiver?.name || 'Receiver';

            const rawCandidates = allActiveHubs
              .filter(h => String(h._id) !== String(selectedHub._id))
              .map(h => {
                const roadKm = roadDistances[`${order._id}_${h._id}`];
                const fallbackKm = calcHubDistKm(order.dropLocation?.lat, order.dropLocation?.lng, h.address?.lat, h.address?.lng);
                return {
                  ...h,
                  isRoadDist: roadKm !== undefined,
                  distToDrop: roadKm !== undefined ? roadKm : fallbackKm
                };
              })
              .sort((a, b) => (a.distToDrop ?? 99999) - (b.distToDrop ?? 99999));

            const normalizeCity = (c) => String(c || '').trim().toLowerCase().replace(/\bbangalore\b/g, 'bengaluru');
            const dropAddrNorm = normalizeCity(order.dropLocation?.address);
            const cityMatched = rawCandidates.filter(h => {
              const hCity = normalizeCity(h.address?.city);
              return hCity && dropAddrNorm.includes(hCity);
            });
            const nearby = cityMatched.length > 0 ? cityMatched : rawCandidates.filter(h => h.distToDrop != null && h.distToDrop <= 100);
            const candidateHubs = nearby.length > 0 ? nearby : rawCandidates;

            const defaultTargetId = targetHubSelection[order._id]
              || (order.metadata?.destinationHub?._id && String(order.metadata.destinationHub._id) !== String(selectedHub._id) ? order.metadata.destinationHub._id : '')
              || candidateHubs[0]?._id
              || '';

            return (
              <div key={order._id} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                {/* Card Header */}
                <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-black text-sm text-[#0052CC]">#{order.trackingId}</span>
                    {order.hubHandoffCode && (
                      <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded bg-teal-50 text-[#006D77] border border-teal-200">
                        Code: {order.hubHandoffCode}
                      </span>
                    )}
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                      tab === 'completed'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}>
                      {order.status}
                    </span>
                    {order.packageDetails?.fragile && (
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-red-100 text-red-700 flex items-center gap-0.5">
                        <AlertCircle size={10} /> FRAGILE
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                    <span>{order.packageDetails?.weight || '-'} kg • {order.packageDetails?.category || 'Parcel'}</span>
                    {tab === 'pending' && (
                      <button
                        type="button"
                        disabled={actionBusyId === order._id}
                        onClick={() => handleRequestLoader(order)}
                        className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Package size={11} />
                        <span>{order.helpers?.needed ? 'Loader Requested' : 'Request Loader'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  {/* Amazon-Style Tracking Timeline */}
                  <ParcelTimeline status={order.status} />

                  {/* Parcel Photos */}
                  {(parcelPhotos.length > 0 || billUrl) && (
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                        Parcel Photos ({parcelPhotos.length + (billUrl ? 1 : 0)})
                      </span>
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
                        {billUrl && (
                          <a
                            href={getImageUrl(billUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="relative block w-20 h-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 shadow-2xs"
                          >
                            <img
                              src={getImageUrl(billUrl)}
                              alt="Bill"
                              onError={(e) => {
                                const a = e.currentTarget.closest('a');
                                if (a) a.style.display = 'none';
                              }}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[9px] font-bold text-center py-0.5">
                              Bill
                            </span>
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Sender & Receiver Details + Locations */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100 space-y-1">
                      <div className="text-[10px] font-black uppercase text-blue-700 flex items-center gap-1">
                        <MapPin size={12} /> Pickup &amp; Sender
                      </div>
                      <p className="font-semibold text-slate-800">{order.pickupLocation?.address || 'N/A'}</p>
                      <div className="pt-1 border-t border-blue-100 flex flex-wrap items-center gap-2 font-bold text-slate-800">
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

                  {/* Payment Summary Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs">
                    <span className="flex items-center gap-1.5 font-bold text-teal-300">
                      <CreditCard size={13} />
                      {order.paymentFlow?.payment_mode || order.payment?.mode || 'PREPAID'} • {order.payment?.status || 'Pending'}
                    </span>
                    <span className="font-black text-emerald-400">
                      Total: ₹{order.pricing?.total ?? 0}
                    </span>
                  </div>

                  {/* Action / Dispatched Info */}
                  {tab === 'pending' ? (
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-2 min-w-0 overflow-hidden">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider">
                        Select Nearest Destination Hub (Sorted by road distance to Drop Location)
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2 min-w-0">
                        <select
                          value={defaultTargetId}
                          onChange={(e) => setTargetHubSelection(prev => ({ ...prev, [order._id]: e.target.value }))}
                          className="flex-1 min-w-0 w-full max-w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-[#0052CC] truncate"
                        >
                          {candidateHubs.length === 0 && <option value="">No destination hubs available</option>}
                          {candidateHubs.map(h => (
                            <option key={h._id} value={h._id}>
                              {h.name} — {h.address?.city || ''} {h.distToDrop != null ? `(${h.distToDrop} km${h.isRoadDist ? '' : ' est.'} to drop location)` : ''} • {h.address?.line1 || ''}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!defaultTargetId || actionBusyId === order._id}
                          onClick={() => openDispatchModal(order, defaultTargetId)}
                          className="px-4 py-2 rounded-lg bg-[#0052CC] hover:bg-[#0047cc] text-white text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          <Send size={13} />
                          <span>{actionBusyId === order._id ? 'Dispatching...' : 'Dispatch to This Hub'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="px-3 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                          <CheckCircle2 size={14} className="text-emerald-600" />
                          Dispatched to: <strong>{order.metadata?.destinationHub?.name || 'Destination Hub'}</strong>
                          {order.metadata?.destinationHub?.address?.city ? ` (${order.metadata.destinationHub.address.city})` : ''}
                        </span>
                        <span className="text-[11px] font-semibold text-emerald-700">
                          {order.updatedAt ? new Date(order.updatedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : ''}
                        </span>
                      </div>
                      {order.metadata?.transitDetails?.mode && (
                        <div className="px-3 py-2.5 rounded-xl bg-teal-50/70 border border-teal-200 text-xs flex flex-wrap items-center gap-x-4 gap-y-1.5">
                          <span className="font-black uppercase px-2 py-0.5 rounded bg-[#006D77] text-white text-[10px]">
                            {order.metadata.transitDetails.mode}
                          </span>
                          {order.metadata.transitDetails.collectionPoint && (
                            <span className="font-bold text-slate-800">
                              Collect: <strong className="text-[#006D77]">{order.metadata.transitDetails.collectionPoint}</strong>
                            </span>
                          )}
                          {order.metadata.transitDetails.carrierRef && (
                            <span className="font-semibold text-slate-700">No.: {order.metadata.transitDetails.carrierRef}</span>
                          )}
                          {order.metadata.transitDetails.lrNumber && (
                            <span className="font-mono font-bold text-slate-800">LR: {order.metadata.transitDetails.lrNumber}</span>
                          )}
                          {order.metadata.transitDetails.expectedArrival && (
                            <span className="font-bold text-amber-800 flex items-center gap-1">
                              <Clock size={12} /> ETA: {new Date(order.metadata.transitDetails.expectedArrival).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                            </span>
                          )}
                          {order.metadata.transitDetails.receiptPhoto && (
                            <a href={getImageUrl(order.metadata.transitDetails.receiptPhoto)} target="_blank" rel="noreferrer" className="text-[#0052CC] font-bold underline">
                              View Receipt
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Dispatch Transit Details Modal (5 Fields) */}
      {dispatchModal && (
        <div
          onClick={() => setDispatchModal(null)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200"
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#0052CC] to-[#00388A] text-white flex items-center justify-between sticky top-0 z-10">
              <div>
                <h3 className="font-black text-base">Dispatch Details — #{dispatchModal.order.trackingId}</h3>
                <p className="text-xs text-blue-100 font-semibold">Sending to: <strong>{dispatchModal.targetHubName}</strong></p>
              </div>
              <button type="button" onClick={() => setDispatchModal(null)} className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleDispatch(dispatchModal.order, dispatchModal.targetHubId, transitForm);
              }}
              className="p-5 space-y-4 text-xs"
            >
              {/* 1. Transit Mode */}
              <div className="space-y-1.5">
                <label className="block font-black uppercase tracking-wider text-slate-600 text-[10px]">
                  1. Transit Mode *
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {['Train', 'Air Cargo', 'Bus Parcel', 'Road / Truck', 'Other'].map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTransitForm(prev => ({ ...prev, transitMode: m }))}
                      className={`py-2 px-2 rounded-lg font-black text-[11px] border transition cursor-pointer ${
                        transitForm.transitMode === m
                          ? 'bg-[#006D77] border-[#006D77] text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                {transitForm.transitMode === 'Other' && (
                  <input
                    type="text"
                    required
                    value={transitForm.customTransitMode}
                    onChange={(e) => setTransitForm(prev => ({ ...prev, customTransitMode: e.target.value }))}
                    placeholder="Enter custom transit mode (e.g. Tempo, Courier, Cargo Van)"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                  />
                )}
              </div>

              {/* 2. Collection Point */}
              <div className="space-y-1">
                <label className="block font-black uppercase tracking-wider text-slate-600 text-[10px]">
                  2. Collection Point (Where Destination Hub collects) *
                </label>
                <input
                  type="text"
                  required
                  value={transitForm.collectionPoint}
                  onChange={(e) => setTransitForm(prev => ({ ...prev, collectionPoint: e.target.value }))}
                  placeholder="e.g. KSR Bengaluru Railway Station Parcel Office / BLR Air Cargo Gate 2"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>

              {/* 3. Carrier / Vehicle No. & LR / Receipt No. */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block font-black uppercase tracking-wider text-slate-600 text-[10px]">
                    3. Train / Flight / Bus / Vehicle No.
                  </label>
                  <input
                    type="text"
                    value={transitForm.carrierRef}
                    onChange={(e) => setTransitForm(prev => ({ ...prev, carrierRef: e.target.value }))}
                    placeholder="e.g. 12785 Kacheguda Exp / TS09AB1234"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-black uppercase tracking-wider text-slate-600 text-[10px]">
                    LR / PNR / AWB / Receipt No.
                  </label>
                  <input
                    type="text"
                    value={transitForm.lrNumber}
                    onChange={(e) => setTransitForm(prev => ({ ...prev, lrNumber: e.target.value }))}
                    placeholder="e.g. PRL-847329"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-mono font-bold outline-none focus:border-[#006D77]"
                  />
                </div>
              </div>

              {/* 4. Expected Arrival Date & Time */}
              <div className="space-y-1">
                <label className="block font-black uppercase tracking-wider text-slate-600 text-[10px]">
                  4. Expected Arrival Date &amp; Time *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={transitForm.expectedArrival}
                  onChange={(e) => setTransitForm(prev => ({ ...prev, expectedArrival: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-semibold outline-none focus:border-[#006D77]"
                />
              </div>

              {/* 5. Receipt Photo (Optional) */}
              <div className="space-y-1.5">
                <label className="block font-black uppercase tracking-wider text-slate-600 text-[10px]">
                  5. Parcel / Booking Receipt Photo (Optional)
                </label>
                <div className="flex items-center gap-3">
                  <label className="px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer">
                    <Upload size={14} className="text-[#006D77]" />
                    <span>{transitForm.receiptPhoto ? 'Change Photo' : 'Upload Receipt Photo'}</span>
                    <input type="file" accept="image/*" onChange={handleReceiptUpload} className="hidden" />
                  </label>
                  {transitForm.receiptPhoto && (
                    <div className="relative w-14 h-14 rounded-lg overflow-hidden border border-slate-200">
                      <img src={transitForm.receiptPhoto} alt="Receipt" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setTransitForm(prev => ({ ...prev, receiptPhoto: '' }))}
                        className="absolute top-0.5 right-0.5 bg-red-600 text-white rounded-full p-0.5 cursor-pointer"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDispatchModal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-black cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusyId === dispatchModal.order._id}
                  className="flex-1 py-2.5 rounded-xl bg-[#0052CC] hover:bg-[#0047cc] text-white font-black flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Send size={14} />
                  <span>{actionBusyId === dispatchModal.order._id ? 'Dispatching...' : 'Confirm & Notify Dest Hub'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
