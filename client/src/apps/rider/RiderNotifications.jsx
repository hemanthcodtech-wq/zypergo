import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ChevronLeft, 
  Bell, 
  Trash2, 
  CheckCheck, 
  Wallet, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Award, 
  RefreshCw,
  PlusCircle
} from 'lucide-react';
import { 
  getRiderNotifications, 
  saveRiderNotifications, 
  deleteRiderNotification, 
  clearAllRiderNotifications, 
  markAllRiderNotificationsRead,
  addRiderNotification
} from '../../utils/riderNotificationService';

function SwipeableRiderNotificationItem({ notif, onDelete, onMarkRead }) {
  const [offsetX, setOffsetX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const touchStartX = useRef(0);
  const currentOffsetX = useRef(0);

  const SWIPE_THRESHOLD = 85;

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    setIsSwiping(true);
  };

  const handleTouchMove = (e) => {
    const deltaX = e.touches[0].clientX - touchStartX.current;
    if (Math.abs(deltaX) < 180) {
      currentOffsetX.current = deltaX;
      setOffsetX(deltaX);
    }
  };

  const handleTouchEnd = () => {
    setIsSwiping(false);
    if (Math.abs(currentOffsetX.current) >= SWIPE_THRESHOLD) {
      setIsDeleting(true);
      const exitDir = currentOffsetX.current > 0 ? 400 : -400;
      setOffsetX(exitDir);
      setTimeout(() => {
        onDelete(notif.id);
      }, 250);
    } else {
      setOffsetX(0);
      currentOffsetX.current = 0;
    }
  };

  const handleDeleteClick = (e) => {
    e.stopPropagation();
    setIsDeleting(true);
    setOffsetX(-400);
    setTimeout(() => {
      onDelete(notif.id);
    }, 200);
  };

  const isCredit = notif.type === 'wallet_credit';
  const isDebit = notif.type === 'wallet_debit';

  return (
    <div className={`relative overflow-hidden rounded-2xl transition-all duration-200 select-none ${isDeleting ? 'max-h-0 opacity-0 mb-0 py-0' : 'max-h-36 opacity-100 mb-2.5'}`}>
      
      {/* Background Delete Action Layer */}
      <div 
        className="absolute inset-0 bg-gradient-to-r from-red-600 via-rose-500 to-red-600 flex items-center justify-between px-6 rounded-2xl text-white font-bold text-xs shadow-inner cursor-pointer"
        onClick={handleDeleteClick}
      >
        <div className="flex items-center gap-2">
          <Trash2 size={18} className="animate-bounce" />
          <span>Delete</span>
        </div>
        <div className="flex items-center gap-2">
          <span>Clear</span>
          <Trash2 size={18} className="animate-bounce" />
        </div>
      </div>

      {/* Foreground Notification Card */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={() => onMarkRead(notif.id)}
        style={{
          transform: `translateX(${offsetX}px)`,
          transition: isSwiping ? 'none' : 'transform 0.25s cubic-bezier(0.2, 0.9, 0.4, 1.1)'
        }}
        className={`relative z-10 bg-white border flex items-start justify-between p-3.5 rounded-2xl shadow-xs transition-colors cursor-pointer ${
          notif.unread ? 'border-amber-200 bg-amber-50/20' : 'border-slate-100'
        }`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {/* Visual Icon Badge */}
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-xs relative ${
            isCredit ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' :
            isDebit ? 'bg-blue-50 text-blue-600 border border-blue-200' :
            'bg-amber-50 text-amber-600 border border-amber-200'
          }`}>
            {isCredit ? <ArrowDownLeft size={20} /> :
             isDebit ? <ArrowUpRight size={20} /> :
             <Award size={20} />}
            
            {notif.unread && (
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-amber-500 rounded-full border-2 border-white" />
            )}
          </div>

          {/* Text Content */}
          <div className="flex-1 min-w-0 pr-2">
            <div className="flex items-center justify-between gap-2 mb-1">
              <h4 className={`text-xs leading-tight truncate ${notif.unread ? 'font-black text-slate-900' : 'font-bold text-slate-800'}`}>
                {notif.title}
              </h4>
              {notif.amount && (
                <span className={`text-xs font-black shrink-0 ${isCredit ? 'text-emerald-600' : isDebit ? 'text-blue-600' : 'text-amber-600'}`}>
                  {isCredit ? `+₹${notif.amount}` : isDebit ? `-₹${notif.amount}` : `₹${notif.amount}`}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 font-medium leading-relaxed line-clamp-2">
              {notif.message}
            </p>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-1.5">
              {notif.time}
            </p>
          </div>
        </div>

        {/* Desktop Trash Button */}
        <button
          type="button"
          onClick={handleDeleteClick}
          className="text-slate-300 hover:text-red-500 p-2 rounded-xl hover:bg-red-50 transition-colors shrink-0 cursor-pointer ml-1"
          title="Delete Notification"
        >
          <Trash2 size={15} />
        </button>
      </div>

    </div>
  );
}

export default function RiderNotifications() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState(getRiderNotifications);

  useEffect(() => {
    const handleSync = () => setNotifications(getRiderNotifications());
    window.addEventListener('zypergo_rider_notifications_changed', handleSync);
    return () => window.removeEventListener('zypergo_rider_notifications_changed', handleSync);
  }, []);

  const handleDelete = (id) => {
    const updated = deleteRiderNotification(id);
    setNotifications(updated);
  };

  const handleClearAll = () => {
    const updated = clearAllRiderNotifications();
    setNotifications(updated);
  };

  const handleMarkAllRead = () => {
    const updated = markAllRiderNotificationsRead();
    setNotifications(updated);
  };

  const handleMarkRead = (id) => {
    const updated = notifications.map(n => n.id === id ? { ...n, unread: false } : n);
    saveRiderNotifications(updated);
    setNotifications(updated);
  };

  const handleSimulateCredit = () => {
    const randomAmount = Math.floor(Math.random() * 400) + 150;
    addRiderNotification({
      title: `💰 ₹${randomAmount} Credited to Wallet`,
      message: `Completed order trip payout has been safely added to your balance.`,
      type: 'wallet_credit',
      amount: randomAmount
    });
  };

  const isPrefix = window.location.pathname.startsWith('/rider');
  const base = isPrefix ? '/rider' : '';

  const unreadCount = notifications.filter(n => n.unread).length;

  return (
    <div className="flex flex-col bg-[#F8FAFC] min-h-full font-sans animate-in fade-in zoom-in-95 duration-200 relative pb-32">
      
      {/* Top Header */}
      <div className="bg-white px-4 py-3.5 sticky top-0 z-30 shadow-xs border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button 
            type="button"
            onClick={() => {
              if (window.history.length > 1) navigate(-1);
              else navigate(`${base}/dashboard`);
            }} 
            className="p-1 -ml-1 text-slate-700 hover:bg-slate-50 rounded-full transition-colors cursor-pointer"
            title="Go Back"
          >
            <ChevronLeft size={22} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-black text-slate-900 leading-tight">Captain Alerts</h1>
              {unreadCount > 0 && (
                <span className="bg-[#D97706] text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                  {unreadCount} new
                </span>
              )}
            </div>
            <p className="text-[10px] font-bold text-slate-400">Wallet, orders & earnings notifications</p>
          </div>
        </div>

        {notifications.length > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            className="text-xs font-black text-red-600 hover:text-red-700 flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
            title="Clear all alerts"
          >
            <Trash2 size={13} />
            <span>Clear All</span>
          </button>
        )}
      </div>

      {/* Swipe Hint Banner */}
      {notifications.length > 0 && (
        <div className="px-4 pt-3 pb-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 bg-white border border-slate-100 px-3 py-1.5 rounded-xl shadow-2xs">
            <span>👈 Swipe left or right 👉 to delete alert</span>
            <span>{notifications.length} alerts</span>
          </div>
        </div>
      )}

      {/* Notifications List */}
      <div className="p-4 space-y-1">
        {notifications.length > 0 ? (
          notifications.map((notif) => (
            <SwipeableRiderNotificationItem
              key={notif.id}
              notif={notif}
              onDelete={handleDelete}
              onMarkRead={handleMarkRead}
            />
          ))
        ) : (
          /* Empty State */
          <div className="flex flex-col items-center justify-center py-16 text-center px-4 space-y-3">
            <div className="w-16 h-16 rounded-3xl bg-amber-50 border-2 border-amber-200 flex items-center justify-center text-[#D97706] shadow-xs">
              <Bell size={28} className="opacity-80" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-800">No Captain Alerts</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xs leading-relaxed">
                When trips are completed, wallet money is credited, or payouts are withdrawn, real-time alerts will appear here and on your device status bar.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSimulateCredit}
              className="mt-3 flex items-center gap-2 text-xs font-black text-[#D97706] bg-white border border-amber-200 px-4 py-2.5 rounded-xl shadow-xs hover:bg-amber-50 active:scale-95 transition-all cursor-pointer"
            >
              <PlusCircle size={15} />
              <span>Simulate Wallet Credit (+₹250)</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom Sticky Action Buttons */}
      {notifications.length > 0 && (
        <div className="fixed bottom-[80px] left-0 right-0 p-4 max-w-md mx-auto z-20 pointer-events-none bg-gradient-to-t from-[#F8FAFC] via-[#F8FAFC]/90 to-transparent pt-8">
          <div className="flex gap-2.5 pointer-events-auto">
            <button 
              type="button"
              onClick={handleClearAll}
              className="flex-1 bg-white border-2 border-red-200 hover:border-red-400 text-red-600 py-3 rounded-full font-black text-xs hover:bg-red-50 active:scale-95 transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={14} />
              <span>Clear All</span>
            </button>

            <button 
              type="button"
              onClick={handleMarkAllRead}
              className="flex-[1.5] bg-white border-2 border-[#D97706] text-[#D97706] py-3 rounded-full font-black text-xs hover:bg-amber-50 active:scale-95 transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCheck size={15} />
              <span>Mark all as read</span>
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
