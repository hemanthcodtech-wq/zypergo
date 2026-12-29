import React, { useState, useEffect, useMemo } from 'react';
import {
  Package,
  Users,
  IndianRupee,
  Truck,
  CheckCircle2,
  Clock,
  Search,
  RefreshCcw,
  Download,
  MapPin,
  Loader2,
} from 'lucide-react';
import api from '../../../api';

function getVehicleLabel(b) {
  return (
    b?.vehicleType ||
    b?.metadata?.vehicleType ||
    b?.vehicle ||
    b?.packageDetails?.vehicleType ||
    'Standard'
  );
}

function getBookingAmount(b) {
  return Number(b?.pricing?.total ?? b?.pricing?.totalPrice ?? b?.fare ?? b?.totalFare ?? 0) || 0;
}

function getCustomerName(b) {
  return b?.senderDetails?.name || b?.sender?.name || 'Customer';
}

function getCustomerPhone(b) {
  return b?.senderDetails?.phone || b?.sender?.phone || '—';
}

function getStatusBadge(status) {
  if (status === 'Delivered') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  if (status === 'Cancelled' || status === 'Failed') return 'bg-red-100 text-red-700 border-red-200';
  if (['Picked Up', 'In Transit', 'Out for Delivery', 'Rider On the Way', 'Rider Assigned', 'Arrived at Pickup'].includes(status)) {
    return 'bg-blue-100 text-blue-800 border-blue-200';
  }
  return 'bg-amber-100 text-amber-800 border-amber-200';
}

export default function AnalyticsDashboard() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [vehicleFilter, setVehicleFilter] = useState('All');

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/bookings');
      if (res.data?.success && Array.isArray(res.data.data)) {
        setBookings(res.data.data);
      }
    } catch (err) {
      console.error('Failed to load platform bookings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const stats = useMemo(() => {
    const uniqueCustomers = new Set();
    const vehicleCounts = {};
    let totalAmount = 0;
    let deliveredCount = 0;
    let activeCount = 0;

    bookings.forEach((b) => {
      const key = getCustomerPhone(b) !== '—' ? getCustomerPhone(b) : String(b.sender?._id || b.sender || b._id);
      uniqueCustomers.add(key);

      const v = getVehicleLabel(b);
      vehicleCounts[v] = (vehicleCounts[v] || 0) + 1;

      totalAmount += getBookingAmount(b);

      if (b.status === 'Delivered') deliveredCount += 1;
      else if (b.status !== 'Cancelled' && b.status !== 'Failed') activeCount += 1;
    });

    return {
      totalBookings: bookings.length,
      uniqueCustomers: uniqueCustomers.size,
      totalAmount,
      deliveredCount,
      activeCount,
      vehicleCounts,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter === 'Delivered' && b.status !== 'Delivered') return false;
      if (statusFilter === 'Cancelled' && !['Cancelled', 'Failed'].includes(b.status)) return false;
      if (statusFilter === 'Active' && ['Delivered', 'Cancelled', 'Failed'].includes(b.status)) return false;

      if (vehicleFilter !== 'All' && getVehicleLabel(b) !== vehicleFilter) return false;

      if (!q) return true;
      const hay = [
        b.trackingId,
        getCustomerName(b),
        getCustomerPhone(b),
        getVehicleLabel(b),
        b.pickupLocation?.address,
        b.dropLocation?.address,
        b.serviceType,
        b.packageDetails?.category,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [bookings, search, statusFilter, vehicleFilter]);

  const exportCsv = () => {
    const headers = ['Tracking ID', 'Date', 'Customer Name', 'Phone', 'Vehicle', 'Weight (kg)', 'Category', 'Service Type', 'Delivery Mode', 'Pickup', 'Drop', 'Payment Mode', 'Amount (INR)', 'Status'];
    const rows = filteredBookings.map((b) => [
      b.trackingId || '',
      b.createdAt ? new Date(b.createdAt).toLocaleString('en-IN') : '',
      getCustomerName(b),
      getCustomerPhone(b),
      getVehicleLabel(b),
      b.packageDetails?.weight || '',
      b.packageDetails?.category || '',
      b.serviceType || '',
      b.deliveryMode || '',
      (b.pickupLocation?.address || '').replace(/,/g, ' '),
      (b.dropLocation?.address || '').replace(/,/g, ' '),
      b.payment?.mode || b.paymentFlow?.payment_mode || '',
      getBookingAmount(b),
      b.status || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zypergo_platform_bookings_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Platform Bookings</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Live overview of all customer bookings, selected vehicles, routes, and payment amounts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchBookings}
            className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <RefreshCcw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button
            onClick={exportCsv}
            className="px-4 py-2 bg-[#006D77] hover:bg-[#00585f] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">Total Bookings</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Package size={16} />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900">{stats.totalBookings}</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">Customers Booked</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <Users size={16} />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900">{stats.uniqueCustomers}</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">Total Paid / Value</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <IndianRupee size={16} />
            </div>
          </div>
          <p className="text-2xl font-black text-emerald-700">₹{stats.totalAmount.toLocaleString('en-IN')}</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">Active / Delivered</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900">
            <span className="text-blue-600">{stats.activeCount}</span>
            <span className="text-slate-300 mx-1.5">/</span>
            <span className="text-emerald-600">{stats.deliveredCount}</span>
          </p>
        </div>
      </div>

      {/* Vehicle Type Breakdown Filter Pills */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-2 mb-2.5">
          <Truck size={15} className="text-[#006D77]" />
          <span className="text-xs font-black text-slate-700 uppercase tracking-wider">Bookings by Vehicle Type</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setVehicleFilter('All')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition ${
              vehicleFilter === 'All'
                ? 'bg-[#006D77] text-white border-[#006D77]'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            All Vehicles ({stats.totalBookings})
          </button>
          {Object.entries(stats.vehicleCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([veh, count]) => (
              <button
                key={veh}
                onClick={() => setVehicleFilter(veh)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition ${
                  vehicleFilter === veh
                    ? 'bg-[#0052CC] text-white border-[#0052CC]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {veh} ({count})
              </button>
            ))}
        </div>
      </div>

      {/* Search + Status Filters */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tracking ID, customer name, phone, vehicle, or route..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#006D77]"
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {['All', 'Active', 'Delivered', 'Cancelled'].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                statusFilter === s ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Full Live Bookings Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-slate-400 gap-2">
            <Loader2 size={26} className="animate-spin text-[#006D77]" />
            <span className="text-xs font-bold">Loading live platform bookings...</span>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="py-16 text-center text-slate-400 font-bold text-sm">
            No bookings found matching your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Booking / Date</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Vehicle &amp; Parcel</th>
                  <th className="py-3 px-4">Route &amp; Mode</th>
                  <th className="py-3 px-4">Amount &amp; Payment</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredBookings.map((b) => (
                  <tr key={b._id} className="hover:bg-slate-50/70 transition-colors align-top">
                    <td className="py-3.5 px-4">
                      <p className="font-black text-slate-900">#{b.trackingId || b._id?.slice(-6)}</p>
                      <p className="text-[11px] text-slate-400 font-medium mt-0.5 flex items-center gap-1">
                        <Clock size={11} />
                        {b.createdAt ? new Date(b.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900">{getCustomerName(b)}</p>
                      <p className="text-[11px] text-slate-500 font-semibold mt-0.5">{getCustomerPhone(b)}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0052CC] border border-blue-200 font-black text-[11px]">
                        <Truck size={11} /> {getVehicleLabel(b)}
                      </span>
                      <p className="text-[11px] text-slate-500 font-semibold mt-1">
                        {b.packageDetails?.weight ? `${b.packageDetails.weight} kg` : '—'}
                        {b.packageDetails?.category ? ` • ${b.packageDetails.category}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 max-w-[260px]">
                      <p className="text-slate-700 font-semibold truncate flex items-start gap-1" title={b.pickupLocation?.address}>
                        <MapPin size={12} className="text-emerald-600 shrink-0 mt-0.5" />
                        <span className="truncate">{b.pickupLocation?.address || '—'}</span>
                      </p>
                      <p className="text-slate-700 font-semibold truncate flex items-start gap-1 mt-0.5" title={b.dropLocation?.address}>
                        <MapPin size={12} className="text-red-500 shrink-0 mt-0.5" />
                        <span className="truncate">{b.dropLocation?.address || '—'}</span>
                      </p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase mt-1">
                        {b.serviceType || 'Intracity'}
                        {b.deliveryMode ? ` • ${b.deliveryMode.replace(/_/g, ' ')}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-sm font-black text-emerald-700">₹{getBookingAmount(b).toLocaleString('en-IN')}</p>
                      <p className="text-[11px] text-slate-500 font-bold mt-0.5">
                        {b.payment?.mode || b.paymentFlow?.payment_mode || 'Cash'}
                        {b.payment?.status ? ` • ${b.payment.status}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-block px-2.5 py-1 rounded-full border text-[11px] font-black ${getStatusBadge(b.status)}`}>
                        {b.status || 'Pending'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
