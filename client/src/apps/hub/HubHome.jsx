import React, { useState, useEffect } from 'react';
import { Package, Archive, FileText, AlertTriangle, Scan, ChevronRight, MapPin } from 'lucide-react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import api from '../../api';

export default function HubHome() {
  const { user, selectedHub, setSelectedHub, hubs, unscannedAlerts } = useOutletContext();
  const navigate = useNavigate();
  const [manifests, setManifests] = useState([]);

  useEffect(() => {
    fetchManifests();
  }, []);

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
