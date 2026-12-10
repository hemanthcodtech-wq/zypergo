import React, { useState, useEffect } from 'react';
import {
  Gift,
  Copy,
  Check,
  Share2,
  Users,
  Wallet,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  Sparkles,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  MessageCircle,
  Send
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../../api';

export default function ReferAndEarn() {
  const navigate = useNavigate();
  const location = useLocation();
  const isCustomerPrefix = location.pathname.startsWith('/customer');
  const base = isCustomerPrefix ? '/customer' : '';

  const [loading, setLoading] = useState(true);
  const [referralCode, setReferralCode] = useState('');
  const [walletBalance, setWalletBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState({ totalInvites: 0, successful: 0, pending: 0, rewardsEarned: 0 });
  const [referralHistory, setReferralHistory] = useState([]);
  const [config, setConfig] = useState({ referrerReward: 100, refereeReward: 50, maxWalletUsagePerOrder: 50 });

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeTab, setActiveTab] = useState('refer'); // 'refer' | 'wallet'
  const [showShareFallback, setShowShareFallback] = useState(false);

  useEffect(() => {
    api.get('/referrals/me')
      .then((res) => {
        if (res.data?.success && res.data?.data) {
          const d = res.data.data;
          setReferralCode(d.referralCode || '');
          setWalletBalance(Number(d.walletBalance) || 0);
          setTransactions(d.transactions || []);
          setStats(d.stats || { totalInvites: 0, successful: 0, pending: 0, rewardsEarned: 0 });
          setReferralHistory(d.history || []);
          if (d.config) setConfig(d.config);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const referralLink = referralCode
    ? `${window.location.origin}/customer/signup?ref=${referralCode}`
    : `${window.location.origin}/customer/signup`;
  const shareMessage = `Use my ZyperGo referral code ${referralCode} to get ₹${config.refereeReward} in your Rewards Wallet after your first parcel delivery! Sign up here: ${referralLink}`;

  const handleCopyCode = () => {
    if (!referralCode) return;
    navigator.clipboard?.writeText(referralCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(referralLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join ZyperGo & Earn ₹${config.refereeReward}`,
          text: shareMessage,
          url: referralLink
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    setShowShareFallback(true);
  };

  const openRewardsWalletPage = () => {
    navigate(`${base}/profile?view=wallet`);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 font-sans text-slate-900">
      {/* Header */}
      <div className="bg-white px-4 py-3.5 sticky top-0 z-20 border-b border-slate-100 shadow-xs">
        <div className="max-w-md md:max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition-colors cursor-pointer"
            >
              <ChevronLeft size={20} />
            </button>
            <h1 className="text-lg font-black text-slate-900 tracking-tight">
              {activeTab === 'refer' ? 'Refer & Earn' : 'Rewards Wallet'}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('refer')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'refer' ? 'bg-[#0052CC] text-white shadow-xs' : 'text-slate-600'
              }`}
            >
              Refer
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('wallet')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                activeTab === 'wallet' ? 'bg-[#0052CC] text-white shadow-xs' : 'text-slate-600'
              }`}
            >
              <Wallet size={13} />
              <span>₹{walletBalance}</span>
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'refer' ? (
        <div className="p-4 space-y-4 max-w-md md:max-w-4xl mx-auto animate-in fade-in duration-200">
          {/* Hero Reward Card */}
          <div className="bg-gradient-to-br from-[#0052CC] via-[#0044aa] to-[#002d73] rounded-3xl p-5 text-white shadow-lg relative overflow-hidden">
            <div className="flex items-center justify-between gap-4 relative z-10">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 bg-white/15 px-2.5 py-1 rounded-full text-[11px] font-bold">
                  <Sparkles size={12} className="text-amber-300" />
                  <span>One-Time New User Referral</span>
                </div>
                <h2 className="text-xl font-black leading-snug">
                  Refer Friends &amp; Earn <span className="text-amber-300">₹{config.referrerReward}</span>
                </h2>
                <p className="text-xs text-blue-100 font-medium leading-relaxed max-w-md">
                  Invite friends with your unique code. When they sign up and complete their first parcel delivery, you get ₹{config.referrerReward} and your friend gets ₹{config.refereeReward}!
                </p>
              </div>
              <div className="w-14 h-14 bg-white/15 rounded-2xl flex items-center justify-center shrink-0 border border-white/20">
                <Gift size={28} className="text-amber-300" />
              </div>
            </div>
          </div>

          {/* Referral Code & Share Link Card (No QR Code) */}
          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs space-y-4">
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Your Unique Referral Code</p>
              <div className="flex items-center justify-between gap-3 bg-slate-50 border border-dashed border-blue-300 rounded-2xl px-4 py-3">
                <span className="font-mono text-lg font-black text-[#0052CC] tracking-wider">
                  {loading ? 'LOADING...' : (referralCode || 'ZYPUSER')}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    copiedCode ? 'bg-emerald-500 text-white' : 'bg-[#0052CC] text-white hover:bg-[#0044aa]'
                  }`}
                >
                  {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedCode ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Your Referral Link</p>
              <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-700">
                <span className="truncate">{referralLink}</span>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="text-[#0052CC] font-bold hover:underline shrink-0 cursor-pointer"
                >
                  {copiedLink ? 'Copied!' : 'Copy Link'}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleNativeShare}
              className="w-full py-3.5 rounded-2xl bg-[#0052CC] hover:bg-[#0044aa] text-white font-black text-sm shadow-sm flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              <Share2 size={17} />
              <span>Share &amp; Invite Friends</span>
            </button>
          </div>

          {/* How It Works */}
          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-slate-900">How It Works?</h3>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="space-y-1.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0052CC] mx-auto flex items-center justify-center">
                  <Users size={18} />
                </div>
                <p className="text-xs font-black text-slate-800">1. Invite Friends</p>
                <p className="text-[10px] text-slate-500">Share your unique code or link</p>
              </div>
              <div className="space-y-1.5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#FF6B00] mx-auto flex items-center justify-center">
                  <Send size={18} />
                </div>
                <p className="text-xs font-black text-slate-800">2. Friend Books</p>
                <p className="text-[10px] text-slate-500">Friend signs up &amp; completes 1st delivery</p>
              </div>
              <div className="space-y-1.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                  <Gift size={18} />
                </div>
                <p className="text-xs font-black text-slate-800">3. Earn Rewards</p>
                <p className="text-[10px] text-slate-500">You get ₹{config.referrerReward}, friend gets ₹{config.refereeReward}!</p>
              </div>
            </div>
          </div>

          {/* Real Referral Progress Stats */}
          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-slate-900">Your Referral Progress</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Total Invites</p>
                <p className="text-lg font-black text-slate-900 mt-0.5">{stats.totalInvites}</p>
              </div>
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Successful</p>
                <p className="text-lg font-black text-emerald-600 mt-0.5">{stats.successful}</p>
              </div>
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Pending</p>
                <p className="text-lg font-black text-amber-600 mt-0.5">{stats.pending}</p>
              </div>
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Rewards Earned</p>
                <p className="text-lg font-black text-[#0052CC] mt-0.5">₹{stats.rewardsEarned}</p>
              </div>
            </div>
          </div>

          {/* Rewards Wallet Shortcut (Fixed — Opens Real Rewards Wallet) */}
          <button
            type="button"
            onClick={openRewardsWalletPage}
            className="w-full bg-amber-50/80 hover:bg-amber-100/70 border border-amber-200 rounded-2xl p-4 flex items-center justify-between text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <Wallet size={19} />
              </div>
              <div>
                <p className="text-sm font-black text-slate-900">Rewards Wallet (₹{walletBalance})</p>
                <p className="text-xs text-slate-600 font-medium">View credited &amp; debited transactions</p>
              </div>
            </div>
            <ChevronRight size={18} className="text-slate-400" />
          </button>

          {/* Real Referral History */}
          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-slate-900">Referral History</h3>
            {referralHistory.length === 0 ? (
              <div className="py-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <p className="text-xs font-bold text-slate-500">No referrals yet</p>
                <p className="text-[10px] text-slate-400 mt-1">Share your referral link above to invite friends</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {referralHistory.map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-blue-50 text-[#0052CC] font-black text-xs flex items-center justify-center">
                        {item.initial}
                      </div>
                      <div>
                        <p className="text-xs font-black text-slate-900">{item.name}</p>
                        <p className="text-[10px] text-slate-500">{item.subtitle} • {item.date}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        item.status === 'Successful' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                      }`}>
                        {item.status}
                      </span>
                      {item.reward > 0 && (
                        <p className="text-xs font-black text-emerald-600 mt-0.5">+₹{item.reward}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Rewards Wallet Tab (PhonePe-style Credited & Debited) */
        <div className="p-4 space-y-4 max-w-md md:max-w-4xl mx-auto animate-in fade-in duration-200">
          <div className="bg-gradient-to-br from-[#0052CC] to-[#003B99] rounded-3xl p-5 text-white shadow-lg">
            <p className="text-[10px] font-black uppercase tracking-wider text-blue-200">Rewards Wallet Balance</p>
            <h2 className="text-3xl font-black mt-1">₹{Number(walletBalance || 0).toFixed(2)}</h2>
            <p className="text-xs text-blue-100 mt-3 bg-white/10 p-2.5 rounded-xl">
              Use up to ₹{config.maxWalletUsagePerOrder} per parcel booking automatically at checkout
            </p>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">Wallet Transactions</h3>
              <span className="text-[11px] font-bold text-slate-400">{transactions.length} entries</span>
            </div>
            {transactions.length === 0 ? (
              <div className="py-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <p className="text-xs font-bold text-slate-500">No reward transactions yet</p>
                <p className="text-[10px] text-slate-400 mt-1">Earn ₹{config.referrerReward} when your referred friend completes their first delivery</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {transactions.map((tx, i) => {
                  const isCredit = tx.type === 'credit';
                  return (
                    <div key={tx._id || i} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isCredit ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                        }`}>
                          {isCredit ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{tx.title}</p>
                          <p className="text-[10px] text-slate-400">
                            {tx.createdAt ? new Date(tx.createdAt).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                          </p>
                        </div>
                      </div>
                      <span className={`text-sm font-black shrink-0 ${isCredit ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {isCredit ? `+₹${tx.amount}` : `-₹${tx.amount}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Share Sheet Fallback Modal (if browser doesn't support native navigator.share) */}
      {showShareFallback && (
        <div
          onClick={() => setShowShareFallback(false)}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end md:items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-sm rounded-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">Share Referral Link</h3>
              <button type="button" onClick={() => setShowShareFallback(false)} className="p-1.5 rounded-full bg-slate-100 text-slate-500 cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex flex-col items-center gap-1.5 font-bold text-xs"
              >
                <MessageCircle size={20} />
                <span>WhatsApp</span>
              </a>
              <a
                href={`https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent(shareMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3 rounded-2xl bg-sky-50 border border-sky-200 text-sky-700 flex flex-col items-center gap-1.5 font-bold text-xs"
              >
                <Send size={20} />
                <span>Telegram</span>
              </a>
              <button
                type="button"
                onClick={() => { handleCopyLink(); setShowShareFallback(false); }}
                className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 flex flex-col items-center gap-1.5 font-bold text-xs cursor-pointer"
              >
                <Copy size={20} />
                <span>Copy Link</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
