import React, { useState, useEffect } from 'react';
import { Package, Archive, FileText, AlertTriangle, Scan, ChevronRight, MapPin, Truck, Send, CheckCircle2, Navigation } from 'lucide-react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import api from '../../api';

function calcHubDistKm(lat1, lng1, lat2, lng2) {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export default function HubHome() {
  const { user, selectedHub, setSelectedHub, hubs, unscannedAlerts } = useOutletContext();
  const navigate = useNavigate();
  const [manifests, setManifests] = useState([]);
  const [relayOrders, setRelayOrders] = useState([]);
  const [allActiveHubs, setAllActiveHubs] = useState([]);
  const [relayTab, setRelayTab] = useState('origin'); // 'origin' | 'incoming' | 'destination'
  const [targetHubSelection, setTargetHubSelection] = useState({});
  const [actionBusyId, setActionBusyId] = useState(null);
  const [relayNotice, setRelayNotice] = useState('');
  const [hubEarnings, setHubEarnings] = useState({ balance: 0, totalEarned: 0, adminCommissionDeducted: 0, transactions: [] });

  useEffect(() => {
    fetchManifests();
  }, []);

  useEffect(() => {
    if (selectedHub?._id) {
      fetchHubRelayOrders(selectedHub._id);
      api.get(`/hub/${selectedHub._id}/earnings`)
        .then(r => {
          if (r.data?.success && r.data?.data) setHubEarnings(r.data.data);
        })
        .catch(() => {});
    }
  }, [selectedHub?._id]);

  const fetchHubRelayOrders = async (hubId = selectedHub?._id || 'all') => {
    try {
      const r = await api.get(`/hub/${hubId}/orders`);
      if (r.data?.success && r.data?.data) {
        setRelayOrders(r.data.data.orders || []);
        setAllActiveHubs(r.data.data.hubs || []);
      }
    } catch {}
  };

  const handleDispatchToHub = async (order, targetHubId) => {
    if (!targetHubId) return;
    setActionBusyId(order._id);
    setRelayNotice('');
    try {
      const r = await api.post('/hub/dispatch-to-hub', {
        bookingId: order._id,
        targetHubId,
        sourceHubId: selectedHub?._id
      });
      if (r.data?.success) {
        setRelayNotice(r.data.message || 'Dispatched to Destination Hub!');
        fetchHubRelayOrders();
      }
    } catch (err) {
      setRelayNotice(err.response?.data?.error || 'Failed to dispatch order');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleArriveDestination = async (order) => {
    setActionBusyId(order._id);
    setRelayNotice('');
    try {
      const r = await api.post('/hub/arrive-destination', {
        bookingId: order._id,
        hubId: selectedHub?._id
      });
      if (r.data?.success) {
        setRelayNotice(r.data.message || 'Marked as Arrived at Destination Hub!');
        fetchHubRelayOrders();
      }
    } catch (err) {
      setRelayNotice(err.response?.data?.error || 'Failed to mark arrival');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleBookLastMile = async (order) => {
    setActionBusyId(order._id);
    setRelayNotice('');
    try {
      const r = await api.post('/hub/book-last-mile', {
        bookingId: order._id,
        hubId: selectedHub?._id
      });
      if (r.data?.success) {
        setRelayNotice(r.data.message || 'Last-mile Captain alert sent!');
        fetchHubRelayOrders();
      }
    } catch (err) {
      setRelayNotice(err.response?.data?.error || 'Failed to request last-mile rider');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRequestHubLoader = async (order, workType = 'Load & Unload') => {
    setActionBusyId(order._id);
    setRelayNotice('');
    try {
      const r = await api.post('/hub/request-loader', {
        bookingId: order._id,
        hubId: selectedHub?._id,
        workType
      });
      if (r.data?.success) {
        setRelayNotice(r.data.message || 'Loader/Unloader alert sent to nearby Helpers!');
        fetchHubRelayOrders();
      }
    } catch (err) {
      setRelayNotice(err.response?.data?.error || 'Failed to request loader/unloader');
    } finally {
      setActionBusyId(null);
    }
  };

  const fetchManifests = async () => {
    try {
      const r = await api.get('/manifest');
      setManifests(r.data.data || []);
    } catch {}
  };

  const statusBadge = (s) => {
    const m = { Created: 'bg-slate-100 text-slate-700', Sealed: 'bg-blue-100 text-blue-700', Dispatched: 'bg-amber-100 text-amber-700', 'In Transit': 'bg-purple-100 text-purple-700', Completed: 'bg-green-100 text-green-700' };
    return m[s] || 'bg-slate-100 text-slate-600';
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300 max-w-6xl mx-auto">
      <div className="bg-white px-5 py-4 rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight">Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 17 ? 'Afternoon' : 'Evening'}, {user.name.split(' ')[0]}!</h1>
          <p className="text-slate-500 text-xs mt-0.5 font-medium">Hub operations overview for today.</p>
        </div>
      </div>

      {/* Hub Selector (mobile) */}
      {hubs.length > 0 && (
        <div className="md:hidden bg-white p-3 rounded-xl border border-slate-200/80 shadow-xs">
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">Active Hub</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <MapPin size={14} className="text-[#006D77]" />
            </div>
            {hubs.length === 1 ? (
              <div className="w-full bg-slate-50 text-slate-800 text-sm font-semibold pl-9 pr-3 py-2 rounded-lg border border-slate-200">
                {hubs[0].name}
              </div>
            ) : (
              <>
                <select value={selectedHub?._id || ''} onChange={e => setSelectedHub(hubs.find(h => h._id === e.target.value))} className="w-full bg-slate-50 text-slate-800 text-sm font-semibold pl-9 pr-8 py-2 rounded-lg border border-slate-200 outline-none focus:border-[#006D77] appearance-none">
                  {hubs.map(h => <option key={h._id} value={h._id}>{h.name}</option>)}
                </select>
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <ChevronRight size={14} className="text-slate-400 rotate-90" />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Stats Grid */}
      {selectedHub && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Current Load', value: selectedHub.capacity?.currentParcels || 0, max: selectedHub.capacity?.maxCapacity, color: '#006D77', icon: Package },
            { label: 'Max Capacity', value: selectedHub.capacity?.maxCapacity || 0, color: '#3B82F6', icon: Archive },
            { label: 'Manifests Today', value: manifests.filter(m => new Date(m.createdAt).toDateString() === new Date().toDateString()).length, color: '#8B5CF6', icon: FileText },
            { label: 'Unscanned Alerts', value: unscannedAlerts?.length || 0, color: unscannedAlerts?.length > 0 ? '#EF4444' : '#22C55E', icon: AlertTriangle }
          ].map(stat => (
            <div key={stat.label} className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs hover:border-slate-300 transition-colors group">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{stat.label}</span>
                <div className="p-1.5 rounded-lg" style={{ background: stat.color + '15' }}>
                  <stat.icon size={16} style={{ color: stat.color }} />
                </div>
              </div>
              <div className="text-2xl font-bold text-slate-900 tracking-tight">{stat.value.toLocaleString()}</div>
              {stat.max && (
                <div className="mt-2 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, (stat.value / stat.max) * 100)}%`, background: stat.color }} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        
        {/* Book Parcel Card */}
        <div className="bg-gradient-to-br from-[#0052CC] to-[#00388A] rounded-xl p-4 text-white shadow-sm relative overflow-hidden group flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm tracking-tight">+ Book Customer Parcel</h3>
              <p className="text-xs opacity-80 mt-0.5">Walk-in booking, live SMS & Email invoice</p>
            </div>
            <div className="p-2 rounded-lg bg-white/15 shrink-0">
              <Package size={18} className="text-amber-300" />
            </div>
          </div>
          <button onClick={() => navigate('/dashboard/book')} className="mt-3 w-fit bg-white hover:bg-slate-50 text-[#0052CC] font-bold px-3.5 py-1.5 rounded-lg text-xs transition-all flex items-center gap-1.5 shadow-xs">
            Book Parcel <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        {/* Scan Desk */}
        <div className="bg-gradient-to-br from-[#006D77] to-[#004d55] rounded-xl p-4 text-white shadow-sm relative overflow-hidden group flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm tracking-tight">Scan Desk</h3>
              <p className="text-xs opacity-80 mt-0.5">Process parcel scans at any checkpoint</p>
            </div>
            <div className="p-2 rounded-lg bg-white/15 shrink-0">
              <Scan size={18} />
            </div>
          </div>
          <button onClick={() => navigate('/dashboard/scan')} className="mt-3 w-fit bg-white/20 hover:bg-white/30 border border-white/25 text-white font-bold px-3.5 py-1.5 rounded-lg text-xs transition-all flex items-center gap-1.5">
            Open Scan Desk <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        {/* Create Manifest */}
        <div className="bg-gradient-to-br from-[#6366F1] to-[#4338ca] rounded-xl p-4 text-white shadow-sm relative overflow-hidden group flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm tracking-tight">Create Manifest</h3>
              <p className="text-xs opacity-80 mt-0.5">Group parcels into bags & consignments</p>
            </div>
            <div className="p-2 rounded-lg bg-white/15 shrink-0">
              <FileText size={18} />
            </div>
          </div>
          <button onClick={() => navigate('/dashboard/manifests')} className="mt-3 w-fit bg-white/20 hover:bg-white/30 border border-white/25 text-white font-bold px-3.5 py-1.5 rounded-lg text-xs transition-all flex items-center gap-1.5">
            Create Now <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      </div>

      {/* Hub Earnings & Admin Commission Summary */}
      {selectedHub && (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Hub Net Wallet Balance</p>
            <p className="text-2xl font-black text-emerald-700 mt-0.5">₹{Number(hubEarnings.balance || 0).toLocaleString('en-IN')}</p>
            <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
              Total Earned: ₹{Number(hubEarnings.totalEarned || 0).toLocaleString('en-IN')} • Admin Commission Deducted: ₹{Number(hubEarnings.adminCommissionDeducted || 0).toLocaleString('en-IN')}
            </p>
          </div>
          {hubEarnings.transactions?.length > 0 && (
            <div className="text-right">
              <p className="text-[10px] font-black uppercase text-slate-400">Latest Credit</p>
              <p className="text-xs font-bold text-slate-800">{hubEarnings.transactions[0].title}</p>
              <p className="text-xs font-black text-emerald-600">+₹{hubEarnings.transactions[0].netAmount} (Comm: ₹{hubEarnings.transactions[0].commissionAmount})</p>
            </div>
          )}
        </div>
      )}

      {/* Hub Relay Orders & Dispatch Board */}
      {selectedHub && (() => {
        const originOrders = relayOrders.filter(o =>
          o.status === 'Source Hub Received' &&
          (!o.metadata?.sourceHub || String(o.metadata.sourceHub?._id || o.metadata.sourceHub) === String(selectedHub._id))
        );
        const incomingOrders = relayOrders.filter(o =>
          o.status === 'In Transit' &&
          String(o.metadata?.destinationHub?._id || o.metadata?.destinationHub) === String(selectedHub._id)
        );
        const destinationOrders = relayOrders.filter(o =>
          ['Destination Hub Received', 'Relay Handoff Pending'].includes(o.status) &&
          String(o.metadata?.destinationHub?._id || o.metadata?.destinationHub) === String(selectedHub._id)
        );

        const activeList = relayTab === 'origin' ? originOrders : relayTab === 'incoming' ? incomingOrders : destinationOrders;

        return (
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
              <div>
                <h3 className="font-bold text-sm text-slate-900 tracking-tight flex items-center gap-2">
                  <Truck size={16} className="text-[#006D77]" />
                  <span>Hub Relay Orders &amp; Dispatch</span>
                </h3>
                <p className="text-[11px] text-slate-500 font-medium">Manage incoming parcels, dispatch to nearest destination hub, and assign last-mile riders.</p>
              </div>
              <div className="flex items-center gap-1.5 bg-white p-1 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setRelayTab('origin')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition ${
                    relayTab === 'origin' ? 'bg-[#0052CC] text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Received ({originOrders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRelayTab('incoming')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition ${
                    relayTab === 'incoming' ? 'bg-[#006D77] text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Incoming Transit ({incomingOrders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRelayTab('destination')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition ${
                    relayTab === 'destination' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Last-Mile ({destinationOrders.length})
                </button>
              </div>
            </div>

            {relayNotice && (
              <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-1.5">
                <CheckCircle2 size={14} />
                <span>{relayNotice}</span>
              </div>
            )}

            <div className="divide-y divide-slate-100">
              {activeList.length === 0 ? (
                <p className="text-slate-400 font-medium text-center py-6 text-xs">
                  No orders in this stage right now.
                </p>
              ) : (
                activeList.map((order) => {
                  const candidateHubs = allActiveHubs
                    .filter(h => String(h._id) !== String(selectedHub._id))
                    .map(h => ({
                      ...h,
                      distToDrop: calcHubDistKm(order.dropLocation?.lat, order.dropLocation?.lng, h.address?.lat, h.address?.lng)
                    }))
                    .sort((a, b) => (a.distToDrop ?? 99999) - (b.distToDrop ?? 99999));

                  const defaultTargetId = targetHubSelection[order._id]
                    || (order.metadata?.destinationHub?._id && String(order.metadata.destinationHub._id) !== String(selectedHub._id) ? order.metadata.destinationHub._id : '')
                    || candidateHubs[0]?._id
                    || '';

                  return (
                    <div key={order._id} className="p-4 space-y-3 hover:bg-slate-50/50 transition-colors">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm text-[#0052CC]">#{order.trackingId}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                              {order.status}
                            </span>
                            <span className="text-[11px] font-bold text-slate-500">
                              {order.packageDetails?.weight || 5} kg • {order.packageDetails?.category || 'Parcel'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">
                            <span className="font-bold text-slate-800">Pickup:</span> {order.pickupLocation?.address || 'Origin'}
                          </p>
                          <p className="text-xs text-slate-600">
                            <span className="font-bold text-slate-800">Final Drop:</span> {order.dropLocation?.address || 'Destination'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={actionBusyId === order._id}
                          onClick={() => handleRequestHubLoader(order, relayTab === 'origin' ? 'Load Only' : 'Unload Only')}
                          className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          <Package size={12} />
                          <span>{order.helpers?.needed ? 'Loader Requested' : 'Request Loader / Unloader'}</span>
                        </button>
                      </div>

                      {relayTab === 'origin' && (
                        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-2">
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider">
                            Select Nearest Destination Hub (Sorted by distance to Drop Location)
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <select
                              value={defaultTargetId}
                              onChange={(e) => setTargetHubSelection(prev => ({ ...prev, [order._id]: e.target.value }))}
                              className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-[#0052CC]"
                            >
                              {candidateHubs.length === 0 && <option value="">No other active hubs available</option>}
                              {candidateHubs.map(h => (
                                <option key={h._id} value={h._id}>
                                  {h.name} — {h.address?.city || ''} {h.distToDrop != null ? `(${h.distToDrop} km from drop)` : ''} • {h.address?.line1 || ''}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={!defaultTargetId || actionBusyId === order._id}
                              onClick={() => handleDispatchToHub(order, defaultTargetId)}
                              className="px-4 py-2 rounded-lg bg-[#0052CC] hover:bg-[#0047cc] text-white text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
                            >
                              <Send size={13} />
                              <span>{actionBusyId === order._id ? 'Dispatching...' : 'Dispatch to This Hub'}</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {relayTab === 'incoming' && (
                        <div className="flex items-center justify-between bg-teal-50/60 border border-teal-200 rounded-xl p-3">
                          <div className="text-xs">
                            <p className="font-bold text-teal-900">From: {order.metadata?.sourceHub?.name || 'Origin Hub'}</p>
                            <p className="text-[11px] text-teal-700">Confirm when parcel physically reaches this hub.</p>
                          </div>
                          <button
                            type="button"
                            disabled={actionBusyId === order._id}
                            onClick={() => handleArriveDestination(order)}
                            className="px-4 py-2 rounded-lg bg-[#006D77] hover:bg-[#00565e] text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
                          >
                            <CheckCircle2 size={14} />
                            <span>{actionBusyId === order._id ? 'Updating...' : 'Arrived at Destination Hub'}</span>
                          </button>
                        </div>
                      )}

                      {relayTab === 'destination' && (
                        <div className="flex items-center justify-between bg-emerald-50/60 border border-emerald-200 rounded-xl p-3">
                          <div className="text-xs">
                            <p className="font-bold text-emerald-900">
                              {order.status === 'Relay Handoff Pending'
                                ? 'Alert sent — Waiting for local Captain to accept'
                                : 'Ready for final delivery to receiver'}
                            </p>
                            <p className="text-[11px] text-emerald-700">
                              Receiver: {order.receiver?.name || 'Receiver'} ({order.receiver?.phone || ''})
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={actionBusyId === order._id}
                            onClick={() => handleBookLastMile(order)}
                            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
                          >
                            <Navigation size={14} />
                            <span>{actionBusyId === order._id ? 'Sending...' : order.status === 'Relay Handoff Pending' ? 'Re-send Rider Alert' : 'Book Last-Mile Rider'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })()}

      {/* Recent Manifests */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <h3 className="font-bold text-sm text-slate-800 tracking-tight">Recent Manifests</h3>
          <button onClick={() => navigate('/dashboard/manifests')} className="text-xs font-bold text-[#006D77] bg-white border border-slate-200 px-3 py-1 rounded-lg hover:bg-slate-50 transition-all">View All</button>
        </div>
        <div className="divide-y divide-slate-100">
          {manifests.slice(0, 5).map(m => (
            <div key={m._id} onClick={() => navigate('/dashboard/manifests')}
              className="flex items-center justify-between px-4 py-3 hover:bg-slate-50 cursor-pointer transition-all">
              <div>
                <div className="font-bold text-sm text-[#006D77]">{m.manifestId}</div>
                <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider mt-0.5">{m.manifestType} • {m.parcelCount} parcels</div>
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${statusBadge(m.status)}`}>{m.status}</span>
            </div>
          ))}
          {manifests.length === 0 && <p className="text-slate-400 font-medium text-center py-6 text-xs">No manifests yet</p>}
        </div>
      </div>

      {/* Unscanned Alerts */}
      {unscannedAlerts?.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <h3 className="font-bold text-sm text-red-700 flex items-center gap-2 mb-3"><AlertTriangle size={16} /> {unscannedAlerts.length} Unscanned Parcel Alert{unscannedAlerts.length > 1 ? 's' : ''}</h3>
          <div className="space-y-2">
            {unscannedAlerts.slice(0, 3).map(b => (
              <div key={b._id} className="flex items-center justify-between bg-white rounded-lg px-3.5 py-2.5 border border-red-100">
                <div>
                  <div className="font-bold text-xs text-red-700">{b.trackingId}</div>
                  <div className="text-[10px] font-semibold text-red-500/80 uppercase tracking-wider mt-0.5">Stuck at: {b.status}</div>
                </div>
                <button onClick={() => navigate('/dashboard/scan')} className="text-[10px] font-bold uppercase tracking-wider text-red-700 bg-red-100 border border-red-200 px-2.5 py-1.5 rounded-lg hover:bg-red-200 transition-all">Scan Now</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
