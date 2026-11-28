import React, { useState, useEffect } from 'react';
import { Calendar, Clock, MapPin, Package, Lock, CheckCircle2, AlertCircle, ArrowRight, Truck, RefreshCw, ChevronRight } from 'lucide-react';
import api from '../../api';

export default function ScheduledMissionsView({ user, onStartMission }) {
  const [subTab, setSubTab] = useState('available'); // 'available' | 'reserved'
  const [availableList, setAvailableList] = useState([]);
  const [reservedList, setReservedList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchScheduled = async () => {
    setLoading(true);
    const userId = user?._id || user?.id;
    try {
      const res = await api.get(`/rider/scheduled-jobs?userId=${userId}`);
      if (res.data?.success) {
        setAvailableList(res.data.data?.available || []);
        setReservedList(res.data.data?.reserved || []);
      }
    } catch (err) {
      console.warn('Failed to fetch scheduled jobs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScheduled();
  }, [user?._id]);

  const handleReserve = async (job) => {
    setActionLoading(true);
    const userId = user?._id || user?.id;
    try {
      const res = await api.post(`/rider/jobs/${job._id}/reserve-scheduled`, { userId, riderId: userId });
      if (res.data?.success) {
        window.dispatchEvent(new CustomEvent('zypergo_toast', {
          detail: { message: '✅ Scheduled mission reserved for tomorrow! Checked into My Deliveries.', type: 'success' }
        }));
        setSubTab('reserved');
        fetchScheduled();
      }
    } catch (err) {
      window.dispatchEvent(new CustomEvent('zypergo_toast', {
        detail: { message: err.response?.data?.error || 'Failed to reserve job', type: 'error' }
      }));
    } finally {
      setActionLoading(false);
    }
  };

  // Helper to check if scheduled time is today or ready to start
  const isReadyToStart = (job) => {
    const sDate = (job.scheduling?.date || '').toLowerCase();
    return sDate === 'today' || sDate === 'now';
  };

  return (
    <div className="w-full max-w-lg mx-auto pb-24 text-slate-800">
      
      {/* Sub-tab Navigation */}
      <div className="flex items-center gap-2 p-1.5 bg-slate-200/70 rounded-2xl mb-4 text-xs font-black">
        <button
          type="button"
          onClick={() => setSubTab('available')}
          className={`flex-1 py-2.5 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 ${
            subTab === 'available' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Calendar size={14} className="text-[#FFB703]" />
          <span>Available Advance Bookings</span>
          {availableList.length > 0 && (
            <span className="bg-[#FFB703] text-slate-950 text-[10px] font-black px-1.5 py-0.2 rounded-full">
              {availableList.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab('reserved')}
          className={`flex-1 py-2.5 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 ${
            subTab === 'reserved' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <CheckCircle2 size={14} className="text-emerald-600" />
          <span>My Reserved Orders</span>
          {reservedList.length > 0 && (
            <span className="bg-emerald-600 text-white text-[10px] font-black px-1.5 py-0.2 rounded-full">
              {reservedList.length}
            </span>
          )}
        </button>
      </div>

      {/* Info Card */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 mb-4 flex items-start gap-2.5 shadow-2xs">
        <Clock size={16} className="text-amber-600 shrink-0 mt-0.5" />
        <p className="text-[11px] text-amber-900 font-medium leading-relaxed">
          <strong>Advance Reservation System:</strong> Accept jobs today for tomorrow's scheduled pickup. Navigation stays safely locked today and unlocks automatically 30 minutes before the pickup window opens!
        </p>
      </div>

      {/* ============================================================== */}
      {/* 1. AVAILABLE SCHEDULED BOOKINGS                                */}
      {/* ============================================================== */}
      {subTab === 'available' && (
        <div className="space-y-3">
          {availableList.map((job) => (
            <div key={job._id} className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs hover:border-[#FFB703] transition space-y-4">
              
              {/* Header: Date + Payout */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center font-black">
                    <Calendar size={18} />
                  </div>
                  <div>
                    <span className="text-[10px] font-black text-amber-800 uppercase tracking-wide block">
                      Scheduled Date
                    </span>
                    <span className="text-xs font-black text-slate-900">
                      {job.scheduling?.date || 'Tomorrow'}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xl font-black text-slate-950">
                    ₹{job.pricing?.total || job.estimatedPrice || 180}
                  </span>
                  <span className="text-[9px] text-slate-400 font-bold uppercase block">Guaranteed Payout</span>
                </div>
              </div>

              {/* Time Window */}
              <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock size={15} className="text-[#0052CC]" />
                  <span className="text-xs font-bold text-slate-700">Pickup Window:</span>
                </div>
                <span className="text-xs font-black text-[#0052CC] bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                  {job.scheduling?.timeSlot || '09:00 AM - 12:00 PM'}
                </span>
              </div>

              {/* Locations */}
              <div className="space-y-2 text-xs">
                <div className="flex items-start gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0"></span>
                  <div className="min-w-0">
                    <span className="text-[9px] font-bold text-slate-400 uppercase">Pickup Location</span>
                    <p className="text-xs font-bold text-slate-800 line-clamp-1">{job.pickupLocation?.address}</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 mt-1 shrink-0"></span>
                  <div className="min-w-0">
                    <span className="text-[9px] font-bold text-slate-400 uppercase">Drop Location</span>
                    <p className="text-xs font-bold text-slate-800 line-clamp-1">{job.dropLocation?.address}</p>
                  </div>
                </div>
              </div>

              {/* Parcel Details */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
                <span>Vehicle: <strong className="text-slate-800">{job.metadata?.vehicleType || 'Scooter'}</strong></span>
                <span>Category: <strong className="text-slate-800">{job.packageDetails?.category || 'General'}</strong></span>
                <span>Weight: <strong className="text-slate-800">{job.packageDetails?.weight || 5} kg</strong></span>
              </div>

              {/* Accept & Reserve Button */}
              <button
                type="button"
                onClick={() => handleReserve(job)}
                disabled={actionLoading}
                className="w-full py-3 bg-[#FFB703] hover:bg-[#e5a400] text-slate-950 rounded-2xl font-black text-xs uppercase tracking-wider shadow-md transition active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Accept &amp; Reserve for Tomorrow</span>
                <ArrowRight size={14} />
              </button>

            </div>
          ))}

          {availableList.length === 0 && !loading && (
            <div className="bg-white rounded-3xl p-8 text-center border border-slate-200/80 shadow-2xs">
              <Calendar size={36} className="text-slate-300 mx-auto mb-2.5" />
              <h4 className="text-sm font-black text-slate-800">No Advance Bookings Right Now</h4>
              <p className="text-xs text-slate-500 mt-1">Check back later as customers schedule pickups for tomorrow.</p>
              <button
                type="button"
                onClick={fetchScheduled}
                className="mt-4 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={13} /> Refresh
              </button>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. MY RESERVED ORDERS (WITH NAVIGATION LOCK)                   */}
      {/* ============================================================== */}
      {subTab === 'reserved' && (
        <div className="space-y-3">
          {reservedList.map((job) => {
            const ready = isReadyToStart(job);
            return (
              <div key={job._id} className="bg-white rounded-3xl p-5 border-2 border-emerald-400 shadow-xs space-y-4">
                
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black">
                      <CheckCircle2 size={18} />
                    </div>
                    <div>
                      <span className="text-[10px] font-black text-emerald-700 uppercase tracking-wide block">
                        Reserved For You
                      </span>
                      <span className="text-xs font-black text-slate-900">
                        {job.scheduling?.date || 'Tomorrow'}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-xl font-black text-slate-950">
                      ₹{job.pricing?.total || job.estimatedPrice || 180}
                    </span>
                    <span className="text-[9px] text-emerald-600 font-black uppercase block">Confirmed</span>
                  </div>
                </div>

                {/* Scheduled Slot */}
                <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock size={15} className="text-emerald-800" />
                    <span className="text-xs font-bold text-emerald-950">Pickup Window:</span>
                  </div>
                  <span className="text-xs font-black text-emerald-900 bg-white px-2.5 py-0.5 rounded-lg border border-emerald-300">
                    {job.scheduling?.timeSlot || '09:00 AM - 12:00 PM'}
                  </span>
                </div>

                {/* Locations */}
                <div className="space-y-2 text-xs">
                  <div className="flex items-start gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0"></span>
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-slate-400 uppercase">Pickup Location</span>
                      <p className="text-xs font-bold text-slate-800 line-clamp-1">{job.pickupLocation?.address}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 mt-1 shrink-0"></span>
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-slate-400 uppercase">Drop Location</span>
                      <p className="text-xs font-bold text-slate-800 line-clamp-1">{job.dropLocation?.address}</p>
                    </div>
                  </div>
                </div>

                {/* Smart Navigation Button (Locked or Active) */}
                {ready ? (
                  <button
                    type="button"
                    onClick={() => onStartMission && onStartMission(job)}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-md transition active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>Start Pickup Now (Open Navigation)</span>
                    <ArrowRight size={15} />
                  </button>
                ) : (
                  <div className="bg-slate-100 border border-slate-200 rounded-2xl p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Lock size={15} className="text-slate-500" />
                      <span className="text-xs font-bold text-slate-600">Navigation Locked Today</span>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400">
                      Opens {job.scheduling?.date || 'Tomorrow'}
                    </span>
                  </div>
                )}

              </div>
            );
          })}

          {reservedList.length === 0 && !loading && (
            <div className="bg-white rounded-3xl p-8 text-center border border-slate-200/80 shadow-2xs">
              <Lock size={36} className="text-slate-300 mx-auto mb-2.5" />
              <h4 className="text-sm font-black text-slate-800">No Reserved Deliveries Yet</h4>
              <p className="text-xs text-slate-500 mt-1">Accept an advance booking from the "Available" tab to lock your income for tomorrow!</p>
            </div>
          )}
        </div>
      )}

    </div>
  );
}
