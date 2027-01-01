import React, { useState, useEffect, useMemo } from 'react';
import {
  Wallet, ArrowDownLeft, ArrowUpRight, Search, RefreshCcw,
  ExternalLink, Calendar, Filter, CheckCircle2, Clock, XCircle,
  X, Package, MapPin, Phone, User, Loader2, ChevronRight
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import api from '../../api';
import { getImageUrl } from '../../utils/imageUrl';
import WithdrawalFormPanel from '../../components/common/WithdrawalFormPanel';
import ParcelTimeline from '../../components/common/ParcelTimeline';

const isRealUrl = (u) => Boolean(u && typeof u === 'string' && !u.includes('default-parcel.png'));

const DATE_RANGES = [
  { id: 'all', label: 'All Time' },
  { id: 'month', label: 'This Month' },
  { id: '3m', label: 'Last 3 Months' },
  { id: '6m', label: 'Last 6 Months' },
  { id: 'year', label: 'This Year' },
  { id: 'custom', label: 'Custom Date' }
];

export default function HubWallet() {
  const { selectedHub } = useOutletContext();
  const getCacheKey = (hubId) => `zypergo_cache_hub_wallet_${hubId || 'anon'}`;
  const readCache = (hubId) => {
    if (!hubId) return null;
    try {
      const raw = localStorage.getItem(getCacheKey(hubId));
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };

  const initial = readCache(selectedHub?._id);
  const [earnings, setEarnings] = useState(() => initial?.earnings || { balance: 0, totalEarned: 0, adminCommissionDeducted: 0, transactions: [] });
  const [withdrawals, setWithdrawals] = useState(() => initial?.withdrawals || []);
  const [loading, setLoading] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [withdrawBusy, setWithdrawBusy] = useState(false);
  const [withdrawNotice, setWithdrawNotice] = useState(null);

  // Filters
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'credit' | 'debit'
  const [dateRange, setDateRange] = useState('all'); // 'all' | 'month' | '3m' | '6m' | 'year' | 'custom'
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTxn, setSelectedTxn] = useState(null);
  const [orderDetails, setOrderDetails] = useState(null);
  const [orderLoading, setOrderLoading] = useState(false);

  const openTransactionOrder = async (tx) => {
    if (tx.type !== 'credit') return;
    setSelectedTxn(tx);
    setOrderDetails(null);
    setOrderLoading(true);
    try {
      const r = await api.get(`/hub/${selectedHub._id}/orders`);
      const list = r.data?.data?.orders || [];
      const match = list.find(o =>
        (tx.bookingId && String(o._id) === String(tx.bookingId)) ||
        (tx.trackingId && String(o.trackingId).toUpperCase() === String(tx.trackingId).toUpperCase())
      );
      setOrderDetails(match || null);
    } catch {
      setOrderDetails(null);
    } finally {
      setOrderLoading(false);
    }
  };

  const fetchWallet = async (hubId = selectedHub?._id) => {
    if (!hubId) return;
    if (!readCache(hubId)) setLoading(true);
    try {
      const [eRes, wRes] = await Promise.allSettled([
        api.get(`/hub/${hubId}/earnings`),
        api.get(`/hub/${hubId}/withdrawals`)
      ]);
      const current = readCache(hubId) || {};
      let nextEarnings = current.earnings || earnings;
      let nextWithdrawals = current.withdrawals || withdrawals;

      if (eRes.status === 'fulfilled' && eRes.value?.data?.success && eRes.value.data.data) {
        nextEarnings = eRes.value.data.data;
        setEarnings(nextEarnings);
      }
      if (wRes.status === 'fulfilled' && wRes.value?.data?.success && Array.isArray(wRes.value.data.data)) {
        nextWithdrawals = wRes.value.data.data;
        setWithdrawals(nextWithdrawals);
      }
      try {
        localStorage.setItem(getCacheKey(hubId), JSON.stringify({
          earnings: nextEarnings,
          withdrawals: nextWithdrawals
        }));
      } catch {}
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedHub?._id) {
      const cached = readCache(selectedHub._id);
      if (cached) {
        if (cached.earnings) setEarnings(cached.earnings);
        if (cached.withdrawals) setWithdrawals(cached.withdrawals);
      }
      fetchWallet(selectedHub._id);
    }
  }, [selectedHub?._id]);

  const handleWithdraw = async (payload) => {
    if (!selectedHub?._id) return false;
    setWithdrawBusy(true);
    setWithdrawNotice(null);
    try {
      const res = await api.post(`/hub/${selectedHub._id}/withdraw`, payload);
      if (res.data?.success) {
        setWithdrawNotice({ type: 'success', text: res.data.message || 'Withdrawal request submitted!' });
        setShowWithdraw(false);
        await fetchWallet(selectedHub._id);
        return true;
      }
      return false;
    } catch (err) {
      setWithdrawNotice({ type: 'error', text: err.response?.data?.error || 'Failed to submit withdrawal request.' });
      return false;
    } finally {
      setWithdrawBusy(false);
    }
  };

  // Merge credits (wallet.transactions) + debits (withdrawal requests) into one unified statement
  const unifiedTransactions = useMemo(() => {
    const items = [];
    const walletTxns = Array.isArray(earnings?.transactions) ? earnings.transactions : [];
    walletTxns.forEach((tx, i) => {
      const matchTracking = String(tx.title || '').match(/#(ZYP[A-Z0-9]+)/i);
      items.push({
        id: tx._id || `tx-${i}`,
        type: tx.type === 'debit' ? 'debit' : 'credit',
        title: tx.title || 'Order Earning',
        amount: Number(tx.netAmount ?? tx.grossAmount ?? 0),
        bookingId: tx.bookingId || null,
        trackingId: matchTracking ? matchTracking[1].toUpperCase() : '',
        status: tx.type === 'debit' ? 'Debited' : 'Credited',
        date: tx.createdAt ? new Date(tx.createdAt) : new Date(),
        meta: tx.bookingId ? 'Tap to view order details' : 'Wallet Entry'
      });
    });

    const wdList = Array.isArray(withdrawals) ? withdrawals : [];
    wdList.forEach((wd) => {
      items.push({
        id: wd._id,
        type: 'debit',
        title: `Withdrawal (${wd.payoutMethod || 'UPI'})`,
        amount: Number(wd.amount || 0),
        grossAmount: Number(wd.amount || 0),
        commissionAmount: 0,
        status: wd.status || 'Pending',
        date: wd.createdAt ? new Date(wd.createdAt) : new Date(),
        ref: wd.transactionRef || '',
        proofUrl: wd.paymentProofUrl || '',
        meta: wd.status === 'Rejected' ? 'Refunded / Rejected' : (wd.status === 'Approved' ? 'Paid to Account' : 'Pending Admin Transfer')
      });
    });

    return items.sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [earnings, withdrawals]);

  const filteredTransactions = useMemo(() => {
    const now = new Date();
    let cutoff = null;
    if (dateRange === 'month') {
      cutoff = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (dateRange === '3m') {
      cutoff = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
    } else if (dateRange === '6m') {
      cutoff = new Date(now.getFullYear(), now.getMonth() - 6, now.getDate());
    } else if (dateRange === 'year') {
      cutoff = new Date(now.getFullYear(), 0, 1);
    }

    const fromTs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
    const toTs = toDate ? new Date(`${toDate}T23:59:59`).getTime() : null;
    const q = searchQuery.trim().toLowerCase();

    return unifiedTransactions.filter(tx => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      const t = tx.date.getTime();
      if (cutoff && t < cutoff.getTime()) return false;
      if (dateRange === 'custom') {
        if (fromTs && t < fromTs) return false;
        if (toTs && t > toTs) return false;
      }
      if (q) {
        const hay = `${tx.title} ${tx.ref || ''} ${tx.status} ${tx.amount}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [unifiedTransactions, typeFilter, dateRange, fromDate, toDate, searchQuery]);

  // Group by date header (PhonePe style)
  const grouped = useMemo(() => {
    const map = {};
    filteredTransactions.forEach(tx => {
      const key = tx.date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      if (!map[key]) map[key] = [];
      map[key].push(tx);
    });
    return Object.entries(map);
  }, [filteredTransactions]);

  const totalWithdrawn = withdrawals
    .filter(w => w.status === 'Approved')
    .reduce((sum, w) => sum + Number(w.amount || 0), 0);

  if (!selectedHub) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-slate-400 font-semibold text-sm">
        No hub selected. Please select a hub from the header.
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4 animate-in fade-in duration-300">
      {/* Header */}
      <div className="bg-white px-5 py-4 rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Wallet size={19} className="text-[#006D77]" />
            <span>Hub Wallet &amp; Passbook</span>
          </h1>
          <p className="text-slate-500 text-xs mt-0.5 font-medium">
            {selectedHub.name} — Live balance, order credits, withdrawals &amp; date-wise statement.
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchWallet()}
          className="p-2 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
          title="Refresh Wallet"
        >
          <RefreshCcw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Balance Hero Card */}
      <div className="bg-gradient-to-br from-slate-900 via-[#004d55] to-[#006D77] rounded-2xl p-5 sm:p-6 text-white shadow-md space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-teal-200">Available Wallet Balance</p>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight mt-1">
              ₹{Number(earnings.balance || 0).toLocaleString('en-IN')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowWithdraw(v => !v)}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-[#006D77] font-black text-xs shadow-sm transition cursor-pointer"
          >
            {showWithdraw ? 'Close Withdraw Form' : 'Withdraw Earnings'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/15">
          <div>
            <p className="text-[10px] font-bold uppercase text-teal-200/80">Total Earned</p>
            <p className="text-base sm:text-lg font-black text-emerald-300 mt-0.5">
              ₹{Number(earnings.totalEarned || 0).toLocaleString('en-IN')}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-teal-200/80">Withdrawn</p>
            <p className="text-base sm:text-lg font-black text-white mt-0.5">
              ₹{totalWithdrawn.toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </div>

      {withdrawNotice && (
        <div className={`px-4 py-3 rounded-xl text-xs font-bold border ${
          withdrawNotice.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-red-50 border-red-200 text-red-700'
        }`}>
          {withdrawNotice.text}
        </div>
      )}

      {showWithdraw && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <WithdrawalFormPanel
            balance={Number(earnings.balance || 0)}
            defaultHolderName={selectedHub.contactDetails?.managerName || selectedHub.name || ''}
            loading={withdrawBusy}
            onSubmit={handleWithdraw}
          />
        </div>
      )}

      {/* Statement Filters (PhonePe / Bank App Style) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Type Chips */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl w-fit">
            {[
              { id: 'all', label: 'All' },
              { id: 'credit', label: 'Credited' },
              { id: 'debit', label: 'Debited' }
            ].map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                  typeFilter === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative flex-1 sm:max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order ID, ref, amount..."
              className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-[#006D77]"
            />
          </div>
        </div>

        {/* Date Range Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Filter size={13} className="text-slate-400 mr-1" />
          {DATE_RANGES.map(r => (
            <button
              key={r.id}
              type="button"
              onClick={() => setDateRange(r.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                dateRange === r.id
                  ? 'bg-[#006D77] border-[#006D77] text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {dateRange === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <div className="flex items-center gap-1.5 text-xs">
              <Calendar size={13} className="text-slate-400" />
              <span className="font-bold text-slate-500">From:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold outline-none focus:border-[#006D77]"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-bold text-slate-500">To:</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold outline-none focus:border-[#006D77]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Grouped Transaction History */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-3 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
            Transaction History ({filteredTransactions.length})
          </h3>
        </div>

        {grouped.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs font-semibold">
            No transactions found for the selected filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {grouped.map(([dateLabel, txns]) => (
              <div key={dateLabel}>
                <div className="px-5 py-2 bg-slate-50/90 text-[10px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-100">
                  {dateLabel}
                </div>
                <div className="divide-y divide-slate-100">
                  {txns.map(tx => {
                    const isCredit = tx.type === 'credit';
                    return (
                      <div
                        key={tx.id}
                        onClick={() => isCredit && openTransactionOrder(tx)}
                        className={`px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 transition ${
                          isCredit ? 'hover:bg-teal-50/50 cursor-pointer' : 'hover:bg-slate-50/60'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                            isCredit ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
                          }`}>
                            {isCredit ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">{tx.title}</p>
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-500 mt-0.5">
                              <span>{tx.date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              {isCredit && (
                                <>
                                  <span>•</span>
                                  <span className="text-[#006D77] font-bold">Tap to view order details</span>
                                </>
                              )}
                              {!isCredit && tx.ref && (
                                <>
                                  <span>•</span>
                                  <span className="font-mono">Ref: {tx.ref}</span>
                                </>
                              )}
                              {!isCredit && (
                                <>
                                  <span>•</span>
                                  <span className={`inline-flex items-center gap-0.5 font-black uppercase ${
                                    tx.status === 'Approved' ? 'text-emerald-600' : tx.status === 'Rejected' ? 'text-red-600' : 'text-amber-600'
                                  }`}>
                                    {tx.status === 'Approved' ? <CheckCircle2 size={10} /> : tx.status === 'Rejected' ? <XCircle size={10} /> : <Clock size={10} />}
                                    {tx.status}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0 flex items-center gap-2">
                          <div>
                            <p className={`text-sm sm:text-base font-black ${isCredit ? 'text-emerald-600' : 'text-red-600'}`}>
                              {isCredit ? '+' : '-'}₹{tx.amount.toLocaleString('en-IN')}
                            </p>
                            {tx.proofUrl && (
                              <a
                                href={getImageUrl(tx.proofUrl)}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-[10px] font-bold text-[#006D77] hover:underline inline-flex items-center gap-0.5"
                              >
                                Proof <ExternalLink size={9} />
                              </a>
                            )}
                          </div>
                          {isCredit && <ChevronRight size={15} className="text-slate-400" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Order Details Modal when clicking a credited transaction */}
      {selectedTxn && (
        <div
          onClick={() => setSelectedTxn(null)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-2xl max-h-[88vh] overflow-y-auto shadow-2xl border border-slate-200"
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#006D77] to-teal-700 text-white flex items-center justify-between sticky top-0 z-10">
              <div>
                <h3 className="font-black text-base">
                  {orderDetails?.trackingId ? `Order #${orderDetails.trackingId}` : selectedTxn.title}
                </h3>
                <p className="text-xs text-teal-100 font-semibold">
                  Your Hub Earning: <strong className="text-emerald-300">+₹{selectedTxn.amount.toLocaleString('en-IN')}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTxn(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {orderLoading ? (
                <div className="py-10 text-center text-slate-400 text-xs font-bold">
                  <Loader2 size={22} className="animate-spin mx-auto mb-2 text-[#006D77]" />
                  Loading order details...
                </div>
              ) : !orderDetails ? (
                <div className="py-8 text-center text-slate-500 text-xs font-semibold">
                  Order details could not be loaded. Credit recorded: <strong>+₹{selectedTxn.amount.toLocaleString('en-IN')}</strong>.
                </div>
              ) : (() => {
                const photos = [...new Set([
                  ...(Array.isArray(orderDetails.photos?.parcelUrls) ? orderDetails.photos.parcelUrls : []),
                  orderDetails.photos?.parcelUrl
                ].filter(isRealUrl))];
                const senderName = orderDetails.senderDetails?.name || orderDetails.sender?.name || 'Sender';
                const senderPhone = orderDetails.senderDetails?.phone || orderDetails.sender?.phone || '';
                const receiverName = orderDetails.receiver?.name || 'Receiver';
                const receiverPhone = orderDetails.receiver?.phone || '';
                const receiverAltPhone = orderDetails.receiver?.alternatePhone || '';
                return (
                  <>
                    <ParcelTimeline status={orderDetails.status} />

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-black px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800">
                        #{orderDetails.trackingId}
                      </span>
                      {orderDetails.hubHandoffCode && (
                        <span className="font-mono font-black px-2.5 py-1 rounded-lg bg-teal-50 text-[#006D77] border border-teal-200">
                          Code: {orderDetails.hubHandoffCode}
                        </span>
                      )}
                      <span className="font-black uppercase px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {orderDetails.status}
                      </span>
                      <span className="font-bold text-slate-600 flex items-center gap-1 ml-auto">
                        <Package size={13} /> {orderDetails.packageDetails?.weight || '-'} kg • {orderDetails.packageDetails?.category || 'Parcel'}
                      </span>
                    </div>

                    {photos.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {photos.map((url, i) => (
                          <a
                            key={i}
                            href={getImageUrl(url)}
                            target="_blank"
                            rel="noreferrer"
                            className="block w-20 h-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
                          >
                            <img src={getImageUrl(url)} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                          </a>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100 space-y-1">
                        <div className="text-[10px] font-black uppercase text-blue-700 flex items-center gap-1">
                          <MapPin size={12} /> Pickup &amp; Sender
                        </div>
                        <p className="font-semibold text-slate-800">{orderDetails.pickupLocation?.address || 'N/A'}</p>
                        <div className="pt-1 border-t border-blue-100 flex flex-wrap items-center gap-2 font-bold">
                          <span className="flex items-center gap-1"><User size={11} /> {senderName}</span>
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
                        <p className="font-semibold text-slate-800">{orderDetails.dropLocation?.address || 'N/A'}</p>
                        <div className="pt-1 border-t border-emerald-100 flex flex-wrap items-center gap-2 font-bold">
                          <span className="flex items-center gap-1"><User size={11} /> {receiverName}</span>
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

                    {orderDetails.metadata?.destinationHub && (
                      <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-700">
                          Dispatched To: <strong>{orderDetails.metadata.destinationHub.name}</strong>
                          {orderDetails.metadata.destinationHub.address?.city ? ` (${orderDetails.metadata.destinationHub.address.city})` : ''}
                        </span>
                        <span className="font-black text-emerald-600">
                          Credited: +₹{selectedTxn.amount.toLocaleString('en-IN')}
                        </span>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
