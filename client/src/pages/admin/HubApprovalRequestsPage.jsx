import React, { useState, useEffect } from 'react';
import {
  Building2, MapPin, Phone, Mail, User, CheckCircle, XCircle, RefreshCcw
} from 'lucide-react';
import api from '../../api';

export default function HubApprovalRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('Pending');
  const [actionId, setActionId] = useState(null);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const res = await api.get('/hub/requests');
      setRequests(res.data?.data || []);
    } catch (err) {
      console.error('Failed to load hub requests:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleApprove = async (hub) => {
    if (!window.confirm(`Approve "${hub.name}" and activate its Hub Manager account?`)) return;
    setActionId(hub._id);
    try {
      await api.put(`/hub/${hub._id}/approve`);
      fetchRequests();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to approve hub');
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (hub) => {
    const reason = window.prompt(`Reason for rejecting "${hub.name}":`, 'Incomplete or invalid hub details');
    if (reason === null) return;
    setActionId(hub._id);
    try {
      await api.put(`/hub/${hub._id}/reject`, { reason });
      fetchRequests();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to reject hub');
    } finally {
      setActionId(null);
    }
  };

  const filtered = requests.filter(r => r.approvalStatus === tab);

  return (
    <div className="space-y-4 max-w-6xl mx-auto animate-in fade-in duration-300">
      <div className="bg-white px-5 py-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Building2 size={18} className="text-[#006D77]" /> Hub Approval Requests
          </h1>
          <p className="text-slate-500 text-xs mt-0.5 font-medium">
            Review onboarding applications from Hub partners and approve or reject them.
          </p>
        </div>
        <button
          onClick={fetchRequests}
          className="flex items-center gap-1.5 text-[#006D77] font-bold text-xs bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-lg hover:bg-slate-100 transition-all self-start sm:self-auto"
        >
          <RefreshCcw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="flex gap-2">
        {['Pending', 'Rejected'].map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              tab === t ? 'bg-[#006D77] text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t} ({requests.filter(r => r.approvalStatus === t).length})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400 text-xs font-medium">
          Loading hub requests...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400 text-xs font-medium">
          No {tab.toLowerCase()} hub requests found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(hub => (
            <div key={hub._id} className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-4 flex flex-col justify-between gap-4">
              <div className="flex gap-3.5">
                <div className="w-20 h-20 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                  {hub.imageUrl ? (
                    <img src={hub.imageUrl} alt={hub.name} className="w-full h-full object-cover" />
                  ) : (
                    <Building2 size={24} className="text-slate-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-sm truncate">{hub.name}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      hub.approvalStatus === 'Pending' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {hub.approvalStatus}
                    </span>
                  </div>
                  <p className="text-slate-600 flex items-start gap-1">
                    <MapPin size={12} className="text-[#006D77] shrink-0 mt-0.5" />
                    <span>{[hub.address?.line1, hub.address?.city, hub.address?.state, hub.address?.pincode].filter(Boolean).join(', ')}</span>
                  </p>
                  <p className="text-slate-700 font-semibold flex items-center gap-1.5">
                    <User size={12} className="text-slate-400" /> {hub.contactDetails?.managerName || '—'}
                  </p>
                  <p className="text-slate-600 flex items-center gap-1.5">
                    <Phone size={12} className="text-slate-400" /> {hub.contactDetails?.phone || '—'}
                    {hub.contactDetails?.email && (
                      <span className="flex items-center gap-1 ml-2 truncate"><Mail size={12} className="text-slate-400" /> {hub.contactDetails.email}</span>
                    )}
                  </p>
                </div>
              </div>

              {hub.approvalStatus === 'Pending' && (
                <div className="flex gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => handleApprove(hub)}
                    disabled={actionId === hub._id}
                    className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle size={14} /> Approve Hub
                  </button>
                  <button
                    onClick={() => handleReject(hub)}
                    disabled={actionId === hub._id}
                    className="flex-1 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <XCircle size={14} /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
