import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, Gift, Share2, Copy, Check, ChevronRight, ChevronDown, ChevronUp,
  Wallet, Clock, CheckCircle2, AlertCircle, Users, Sparkles, Send, MessageSquare, 
  ExternalLink, ArrowUpRight, ArrowDownLeft, X, ShieldCheck, HeartHandshake,
  QrCode
} from 'lucide-react';

export default function ReferAndEarn({ defaultTab = 'refer' }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(defaultTab); // 'refer' | 'wallet'
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [termsExpanded, setTermsExpanded] = useState(false);
  
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const stored = localStorage.getItem('zypergo_user');
      return stored ? JSON.parse(stored) : null;
    } catch (e) {
      return null;
    }
  });

  // Unique referral code for this user
  const referralCode = currentUser?.referralCode || (currentUser?.phone ? `ZYPER${currentUser.phone.slice(-4)}` : 'ZYPER100');
  const referralLink = `https://zypergo.com/refer/${referralCode}`;
  const shareMessage = `Hey! Use my referral code *${referralCode}* to get ₹50 OFF on your first parcel delivery on ZyperGo! 🚚📦 Sign up here: ${referralLink}`;

  const copyCode = () => {
    navigator.clipboard?.writeText(referralCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyLink = () => {
    navigator.clipboard?.writeText(referralLink);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Refer & Earn with ZyperGo',
          text: shareMessage,
          url: referralLink,
        });
      } catch (err) {
        console.log('Share canceled or not supported');
      }
    } else {
      setShareModalOpen(true);
    }
  };

  const shareViaWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
    window.open(url, '_blank');
  };

  const shareViaSMS = () => {
    const url = `sms:?body=${encodeURIComponent(shareMessage)}`;
    window.open(url, '_blank');
  };

  const shareViaTelegram = () => {
    const url = `https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent(shareMessage)}`;
    window.open(url, '_blank');
  };

  // Referral History mock data (loaded from localStorage or realistic demo)
  const [referralHistory] = useState([
    { id: 1, name: 'Ravi Kumar', initial: 'RK', date: 'Nov 20, 2026', creditDate: 'Credited on Nov 22, 2026', status: 'Successful', reward: 100, color: 'bg-emerald-100 text-emerald-800' },
    { id: 2, name: 'Suresh P', initial: 'SP', date: 'Nov 18, 2026', creditDate: 'Waiting for first parcel', status: 'Pending', reward: 0, color: 'bg-amber-100 text-amber-800' },
    { id: 3, name: 'Mahesh D', initial: 'MD', date: 'Nov 15, 2026', creditDate: 'Credited on Nov 17, 2026', status: 'Successful', reward: 100, color: 'bg-emerald-100 text-emerald-800' },
    { id: 4, name: 'Anil Naik', initial: 'AN', date: 'Nov 10, 2026', creditDate: 'No eligible delivery in 7 days', status: 'Expired', reward: 0, color: 'bg-slate-100 text-slate-500' }
  ]);

  // Wallet stats
  const walletStats = {
    available: 1200,
    totalEarned: 2000,
    redeemed: 800,
    expirySoon: 300
  };

  const walletTransactions = [
    { id: 'tx-1', title: 'Referral Reward - Ravi Kumar', date: 'Nov 22, 2026', amount: 100, type: 'credit', icon: 'gift' },
    { id: 'tx-2', title: 'Reward Redeemed - Parcel Booking', date: 'Nov 21, 2026', amount: -500, type: 'debit', icon: 'booking' },
    { id: 'tx-3', title: 'Referral Reward - Mahesh D', date: 'Nov 17, 2026', amount: 100, type: 'credit', icon: 'gift' },
    { id: 'tx-4', title: 'Welcome Reward Bonus', date: 'Nov 01, 2026', amount: 50, type: 'credit', icon: 'welcome' }
  ];

  return (
    <div className="min-h-full bg-slate-50 pb-24 text-slate-800">
      
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 px-4 py-3 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition cursor-pointer active:scale-95"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-base font-black text-slate-900 tracking-tight">
            {activeTab === 'refer' ? 'Refer & Earn' : 'Rewards Wallet'}
          </h1>
        </div>

        {/* Header Tab Switcher */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('refer')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
              activeTab === 'refer' ? 'bg-[#0052CC] text-white shadow-xs font-black' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Refer
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('wallet')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1 ${
              activeTab === 'wallet' ? 'bg-[#0052CC] text-white shadow-xs font-black' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wallet size={13} />
            <span>₹{walletStats.available}</span>
          </button>
        </div>
      </header>

      {/* ============================================================== */}
      {/* VIEW 1: REFER & EARN TAB                                       */}
      {/* ============================================================== */}
      {activeTab === 'refer' && (
        <div className="p-4 space-y-4 max-w-lg mx-auto animate-in fade-in duration-200">
          
          {/* Hero Banner with Friendly Illustration */}
          <div className="bg-gradient-to-br from-blue-600 via-[#0052CC] to-indigo-700 rounded-3xl p-5 text-white relative overflow-hidden shadow-md">
            {/* Background glowing ambient rings */}
            <div className="absolute -top-10 -right-10 w-44 h-44 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>
            <div className="absolute -bottom-10 -left-10 w-44 h-44 bg-amber-400/20 rounded-full blur-2xl pointer-events-none"></div>

            <div className="relative z-10 flex items-center justify-between gap-3">
              <div>
                <span className="inline-block bg-white/20 backdrop-blur-xs text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full mb-2">
                  ZyperGo Rewards
                </span>
                <h2 className="text-xl font-black leading-tight tracking-tight">
                  Refer &amp; Earn with ZyperGo
                </h2>
                <p className="text-xs text-blue-100 font-medium mt-1 leading-relaxed max-w-[240px]">
                  Share the joy of faster deliveries and earn rewards together!
                </p>
              </div>

              {/* 3D-styled graphic */}
              <div className="w-20 h-20 shrink-0 bg-white/15 rounded-3xl border border-white/30 backdrop-blur-md flex items-center justify-center text-4xl shadow-inner">
                🎁
              </div>
            </div>

            {/* Split Reward Cards */}
            <div className="mt-4 pt-3.5 border-t border-white/20 grid grid-cols-2 gap-2.5">
              <div className="bg-white/15 backdrop-blur-md rounded-2xl p-2.5 border border-white/20 text-center">
                <span className="text-[10px] font-bold text-blue-100 uppercase tracking-wide block">You Earn</span>
                <span className="text-xl font-black text-amber-300">₹100</span>
              </div>
              <div className="bg-white/15 backdrop-blur-md rounded-2xl p-2.5 border border-white/20 text-center">
                <span className="text-[10px] font-bold text-blue-100 uppercase tracking-wide block">Your Friend Gets</span>
                <span className="text-xl font-black text-white">₹50</span>
              </div>
            </div>
          </div>

          {/* Referral Code & QR Card */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Your Referral Code
              </span>
              <div className="flex items-center justify-between bg-slate-50 border-2 border-dashed border-[#0052CC]/40 rounded-2xl p-3">
                <span className="text-lg font-black text-[#0052CC] tracking-widest uppercase">
                  {referralCode}
                </span>
                <button
                  type="button"
                  onClick={copyCode}
                  className="bg-[#0052CC] text-white px-3 py-1.5 rounded-xl text-xs font-bold hover:bg-blue-700 transition active:scale-95 flex items-center gap-1 cursor-pointer shadow-xs"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Referral Link & QR Code row */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Referral Link
                </span>
                <button
                  type="button"
                  onClick={copyLink}
                  className="w-full text-left bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 truncate hover:border-[#0052CC] transition flex items-center justify-between"
                >
                  <span className="truncate">{referralLink}</span>
                  <Copy size={13} className="text-slate-400 shrink-0 ml-1" />
                </button>
              </div>

              {/* Vector QR Code preview */}
              <div className="w-14 h-14 shrink-0 bg-white border border-slate-200 rounded-2xl p-1 shadow-2xs flex items-center justify-center">
                <QrCode size={42} className="text-slate-900" />
              </div>
            </div>

            {/* Big Share & Invite Button */}
            <button
              type="button"
              onClick={handleNativeShare}
              className="w-full py-3.5 bg-[#0052CC] hover:bg-blue-700 text-white rounded-2xl font-black text-sm shadow-md hover:shadow-lg transition active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
            >
              <Share2 size={18} />
              <span>Share &amp; Invite Friends</span>
            </button>
          </div>

          {/* How It Works (3 Steps) */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs">
            <h3 className="text-sm font-black text-slate-900 mb-3.5 tracking-tight flex items-center gap-1.5">
              <span>How It Works?</span>
            </h3>

            <div className="grid grid-cols-3 gap-2 text-center relative">
              {/* Step 1 */}
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0052CC] flex items-center justify-center font-black text-base mb-2 border border-blue-100 shadow-2xs">
                  <Users size={22} />
                </div>
                <h4 className="text-xs font-black text-slate-900 leading-tight">1. Invite Friends</h4>
                <p className="text-[10px] text-slate-500 font-medium mt-1 leading-snug">
                  Share your unique referral code or link.
                </p>
              </div>

              {/* Step 2 */}
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-black text-base mb-2 border border-amber-100 shadow-2xs">
                  <Send size={20} />
                </div>
                <h4 className="text-xs font-black text-slate-900 leading-tight">2. Friend Books</h4>
                <p className="text-[10px] text-slate-500 font-medium mt-1 leading-snug">
                  Friend signs up and completes first delivery.
                </p>
              </div>

              {/* Step 3 */}
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-black text-base mb-2 border border-emerald-100 shadow-2xs">
                  <Gift size={22} />
                </div>
                <h4 className="text-xs font-black text-slate-900 leading-tight">3. Earn Rewards</h4>
                <p className="text-[10px] text-slate-500 font-medium mt-1 leading-snug">
                  You get ₹100, friend gets ₹50 credits!
                </p>
              </div>
            </div>
          </div>

          {/* Your Referral Progress Cards */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs">
            <h3 className="text-sm font-black text-slate-900 mb-3 tracking-tight">
              Your Referral Progress
            </h3>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                  <Users size={12} className="text-blue-500" /> Total Invites
                </span>
                <span className="text-xl font-black text-slate-900 mt-1 block">25</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                  <CheckCircle2 size={12} className="text-emerald-500" /> Successful
                </span>
                <span className="text-xl font-black text-emerald-600 mt-1 block">12</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                  <Clock size={12} className="text-amber-500" /> Pending
                </span>
                <span className="text-xl font-black text-amber-600 mt-1 block">5</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                  <Gift size={12} className="text-[#0052CC]" /> Rewards Earned
                </span>
                <span className="text-xl font-black text-[#0052CC] mt-1 block">₹1,200</span>
              </div>
            </div>
          </div>

          {/* Quick Rewards Wallet Link */}
          <div
            onClick={() => setActiveTab('wallet')}
            className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 rounded-3xl p-4 flex items-center justify-between shadow-2xs cursor-pointer hover:border-amber-300 transition-all active:scale-[0.99]"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-black shadow-xs">
                <Wallet size={20} />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900">Rewards Wallet</h4>
                <p className="text-[11px] text-amber-900/80 font-medium mt-0.5">
                  Manage your referral rewards and use for bookings
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="text-amber-600 shrink-0" />
          </div>

          {/* Referral History List */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 tracking-tight">Referral History</h3>
              <span className="text-xs font-bold text-[#0052CC] cursor-pointer hover:underline">
                View All →
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {referralHistory.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 font-black text-xs flex items-center justify-center border border-slate-200">
                      {item.initial}
                    </div>
                    <div>
                      <span className="text-xs font-black text-slate-800 block">{item.name}</span>
                      <span className="text-[10px] text-slate-400 font-medium">{item.creditDate}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full inline-block ${
                      item.status === 'Successful' ? 'bg-emerald-100 text-emerald-800' :
                      item.status === 'Pending' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {item.status}
                    </span>
                    {item.reward > 0 && (
                      <span className="text-xs font-black text-emerald-600 block mt-0.5">
                        +₹{item.reward}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Referral Terms & Conditions Accordion */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs">
            <button
              type="button"
              onClick={() => setTermsExpanded(!termsExpanded)}
              className="w-full flex items-center justify-between text-left cursor-pointer"
            >
              <span className="text-xs font-black text-slate-900 tracking-tight flex items-center gap-1.5">
                <ShieldCheck size={16} className="text-[#0052CC]" /> Referral Terms &amp; Conditions
              </span>
              {termsExpanded ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
            </button>

            {termsExpanded && (
              <ul className="mt-3.5 space-y-2 text-[11px] text-slate-600 font-medium leading-relaxed border-t border-slate-100 pt-3 animate-in fade-in duration-150">
                <li className="flex items-start gap-2">
                  <CheckCircle2 size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span>₹100 is credited after your referred friend completes their first eligible parcel delivery.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Gift size={13} className="text-amber-500 shrink-0 mt-0.5" />
                  <span>Your friend gets ₹50 as welcome reward on sign up.</span>
                </li>
                <li className="flex items-start gap-2">
                  <AlertCircle size={13} className="text-blue-500 shrink-0 mt-0.5" />
                  <span>Only new users (not existing ZyperGo accounts) are eligible.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Clock size={13} className="text-purple-500 shrink-0 mt-0.5" />
                  <span>Rewards are credited within 24 hours after verified delivery completion.</span>
                </li>
                <li className="flex items-start gap-2">
                  <HeartHandshake size={13} className="text-slate-400 shrink-0 mt-0.5" />
                  <span>ZyperGo reserves the right to modify or discontinue the referral rewards at any time.</span>
                </li>
              </ul>
            )}
          </div>

        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 2: REWARDS WALLET TAB                                     */}
      {/* ============================================================== */}
      {activeTab === 'wallet' && (
        <div className="p-4 space-y-4 max-w-lg mx-auto animate-in fade-in duration-200">
          
          {/* Main Gradient Wallet Card */}
          <div className="bg-gradient-to-br from-[#0052CC] via-[#0047cc] to-blue-800 rounded-3xl p-6 text-white shadow-lg relative overflow-hidden">
            <div className="absolute -top-12 -right-12 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>

            <div className="relative z-10">
              <span className="text-[11px] font-bold text-blue-200 uppercase tracking-widest block mb-1">
                Available Rewards
              </span>
              <div className="flex items-baseline gap-2 mb-3">
                <span className="text-3xl font-black tracking-tight">₹{walletStats.available}</span>
                <span className="text-xs text-emerald-300 font-bold bg-emerald-500/20 px-2 py-0.5 rounded-full">Active</span>
              </div>
              <p className="text-xs text-blue-100 font-medium leading-relaxed mb-4 max-w-[280px]">
                Use your referral rewards to get instant discounts on upcoming parcel deliveries.
              </p>

              {/* Use Rewards Button */}
              <button
                type="button"
                onClick={() => navigate('/booking')}
                className="w-full py-3 bg-white hover:bg-slate-50 text-[#0052CC] rounded-2xl font-black text-xs shadow-md transition active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Use Rewards in Booking</span>
                <ArrowRight size={14} />
              </button>

              {/* Wallet Sub-stats */}
              <div className="mt-5 pt-4 border-t border-white/20 grid grid-cols-3 gap-2 text-center">
                <div>
                  <span className="text-[10px] text-blue-200 block">Total Earned</span>
                  <span className="text-xs font-black text-white mt-0.5 block">₹{walletStats.totalEarned}</span>
                </div>
                <div>
                  <span className="text-[10px] text-blue-200 block">Redeemed</span>
                  <span className="text-xs font-black text-amber-300 mt-0.5 block">₹{walletStats.redeemed}</span>
                </div>
                <div>
                  <span className="text-[10px] text-blue-200 block">Expiry Soon</span>
                  <span className="text-xs font-black text-rose-300 mt-0.5 block">₹{walletStats.expirySoon}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Transaction History */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 tracking-tight">Transaction History</h3>
              <span className="text-xs font-bold text-[#0052CC] cursor-pointer hover:underline">
                View All →
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {walletTransactions.map((tx) => (
                <div key={tx.id} className="py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-2xl flex items-center justify-center font-black ${
                      tx.type === 'credit' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-rose-50 text-rose-600 border border-rose-100'
                    }`}>
                      {tx.type === 'credit' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                    </div>
                    <div>
                      <span className="text-xs font-black text-slate-800 block leading-tight">{tx.title}</span>
                      <span className="text-[10px] text-slate-400 font-medium">{tx.date}</span>
                    </div>
                  </div>

                  <span className={`text-xs font-black ${tx.type === 'credit' ? 'text-emerald-600' : 'text-slate-800'}`}>
                    {tx.amount > 0 ? `+₹${tx.amount}` : `-₹${Math.abs(tx.amount)}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Back to Refer */}
          <button
            type="button"
            onClick={() => setActiveTab('refer')}
            className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Gift size={14} className="text-[#0052CC]" />
            <span>Refer More Friends to Earn More</span>
          </button>

        </div>
      )}

      {/* ============================================================== */}
      {/* SHARE REFERRAL MODAL / BOTTOM SHEET (SCREEN 5)                 */}
      {/* ============================================================== */}
      {shareModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-t-3xl p-6 shadow-2xl animate-in slide-in-from-bottom duration-200 space-y-4">
            
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900 tracking-tight">Share Referral Link</h3>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Social Share Grid */}
            <div className="grid grid-cols-4 gap-3 py-2 text-center">
              {/* WhatsApp */}
              <button
                type="button"
                onClick={shareViaWhatsApp}
                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-emerald-50 transition cursor-pointer group"
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform text-xl">
                  💬
                </div>
                <span className="text-[11px] font-bold text-slate-700">WhatsApp</span>
              </button>

              {/* SMS */}
              <button
                type="button"
                onClick={shareViaSMS}
                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-blue-50 transition cursor-pointer group"
              >
                <div className="w-12 h-12 rounded-2xl bg-blue-500 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                  <MessageSquare size={20} />
                </div>
                <span className="text-[11px] font-bold text-slate-700">SMS</span>
              </button>

              {/* Telegram */}
              <button
                type="button"
                onClick={shareViaTelegram}
                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-sky-50 transition cursor-pointer group"
              >
                <div className="w-12 h-12 rounded-2xl bg-sky-500 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                  <Send size={18} />
                </div>
                <span className="text-[11px] font-bold text-slate-700">Telegram</span>
              </button>

              {/* Copy Link */}
              <button
                type="button"
                onClick={copyLink}
                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-slate-100 transition cursor-pointer group"
              >
                <div className="w-12 h-12 rounded-2xl bg-slate-200 text-slate-700 flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                  {linkCopied ? <Check size={20} className="text-emerald-600" /> : <Copy size={20} />}
                </div>
                <span className="text-[11px] font-bold text-slate-700">{linkCopied ? 'Copied!' : 'Copy Link'}</span>
              </button>
            </div>

            {/* Cancel Button */}
            <button
              type="button"
              onClick={() => setShareModalOpen(false)}
              className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-black text-xs transition cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
