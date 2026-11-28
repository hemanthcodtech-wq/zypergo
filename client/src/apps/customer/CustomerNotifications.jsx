import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell, BellRing, Users, Star, Trash2, CheckCheck, RefreshCw } from 'lucide-react';

const INITIAL_NOTIFICATIONS = [
  { id: 'notif-1', title: 'Your order #ZP123456 is out for delivery.', time: '13 JUN, 09:30 AM', iconType: 'bellring', unread: true },
  { id: 'notif-2', title: 'Your order #ZP123456 is in transit.', time: '12 JUN, 03:45 PM', iconType: 'bell', unread: true },
  { id: 'notif-3', title: 'Pickup scheduled for order #ZP123457', time: '12 JUN, 11:00 AM', iconType: 'users', unread: true },
  { id: 'notif-4', title: 'Offer: 20% OFF on next 3 orders!', time: '10 JUN, 09:15 AM', iconType: 'star', unread: false },
];

function getIcon(type) {
  switch (type) {
    case 'bellring': return BellRing;
    case 'users': return Users;
    case 'star': return Star;
    default: return Bell;
  }
}

function SwipeableNotificationItem({ notif, onDelete, onMarkRead }) {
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
    // Bound the swipe preview
    if (Math.abs(deltaX) < 180) {
      currentOffsetX.current = deltaX;
      setOffsetX(deltaX);
    }
  };

  const handleTouchEnd = () => {
    setIsSwiping(false);
    if (Math.abs(currentOffsetX.current) >= SWIPE_THRESHOLD) {
      // Swiped past threshold -> trigger animated delete
      setIsDeleting(true);
      const exitDir = currentOffsetX.current > 0 ? 400 : -400;
      setOffsetX(exitDir);
      setTimeout(() => {
        onDelete(notif.id);
      }, 250);
    } else {
      // Snap back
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

  const Icon = getIcon(notif.iconType);

  return (
    <div className={`relative overflow-hidden rounded-2xl transition-all duration-200 select-none ${isDeleting ? 'max-h-0 opacity-0 mb-0 py-0' : 'max-h-36 opacity-100 mb-2'}`}>
      
      {/* Background Delete Action Layer (Revealed when swiped left or right) */}
      <div 
        className="absolute inset-0 bg-gradient-to-r from-rose-500 via-red-500 to-rose-600 flex items-center justify-between px-6 rounded-2xl text-white font-bold text-xs shadow-inner cursor-pointer"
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

      {/* Foreground Foreground Card */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={() => onMarkRead(notif.id)}
        style={{
          transform: `translateX(${offsetX}px)`,
          transition: isSwiping ? 'none' : 'transform 0.25s cubic-bezier(0.2, 0.9, 0.4, 1.1)'
        }}
        className={`relative z-10 bg-white border flex items-center justify-between p-3.5 rounded-2xl shadow-xs transition-colors cursor-pointer ${
          notif.unread ? 'border-teal-100 bg-teal-50/20' : 'border-slate-100'
        }`}
      >
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <div className="w-12 h-12 bg-white border-2 border-teal-100 rounded-full flex items-center justify-center shrink-0 shadow-xs relative">
            <Icon size={20} className="text-[#006D77]" />
            {notif.unread && (
              <span className="absolute top-0 right-0 w-3 h-3 bg-teal-500 rounded-full border-2 border-white" />
            )}
          </div>
          <div className="flex flex-col justify-center min-w-0 pr-2">
            <p className={`text-sm leading-snug mb-1 truncate sm:whitespace-normal ${notif.unread ? 'font-black text-slate-900' : 'font-bold text-slate-700'}`}>
              {notif.title}
            </p>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">
              {notif.time}
            </p>
          </div>
        </div>

        {/* Desktop / Quick Trash Button */}
        <button
          type="button"
          onClick={handleDeleteClick}
          className="text-slate-300 hover:text-red-500 p-2 rounded-xl hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
          title="Delete Notification"
        >
          <Trash2 size={16} />
        </button>
      </div>

    </div>
  );
}

export default function CustomerNotifications() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState(() => {
    try {
      const stored = localStorage.getItem('zypergo_customer_notifications');
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {}
    return INITIAL_NOTIFICATIONS;
  });

  const saveNotifications = (newList) => {
    setNotifications(newList);
    try {
      localStorage.setItem('zypergo_customer_notifications', JSON.stringify(newList));
    } catch (e) {}
  };

  const handleDelete = (id) => {
    const updated = notifications.filter(n => n.id !== id);
    saveNotifications(updated);
  };

  const handleClearAll = () => {
    if (notifications.length === 0) return;
    saveNotifications([]);
  };

  const handleMarkAllAsRead = () => {
    const updated = notifications.map(n => ({ ...n, unread: false }));
    saveNotifications(updated);
  };

  const handleMarkRead = (id) => {
    const updated = notifications.map(n => n.id === id ? { ...n, unread: false } : n);
    saveNotifications(updated);
  };

  const handleRestoreDemo = () => {
    saveNotifications(INITIAL_NOTIFICATIONS);
  };

  const unreadCount = notifications.filter(n => n.unread).length;

  return (
    <div className="flex flex-col bg-[#F8FAFC] min-h-full animate-in fade-in zoom-in-95 duration-200 relative pb-32">
      
      {/* Header */}
      <div className="bg-white px-4 py-4 flex items-center justify-between sticky top-0 z-30 shadow-xs border-b border-slate-100">
        <button 
          onClick={() => navigate(-1)} 
          className="text-slate-700 hover:scale-110 transition-transform active:scale-95 p-1 -ml-1 cursor-pointer"
          title="Go Back"
        >
          <ArrowLeft size={22} />
        </button>
        
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-black text-slate-900">Notifications</h1>
          {unreadCount > 0 && (
            <span className="bg-[#006D77] text-white text-[10px] font-black px-2 py-0.5 rounded-full">
              {unreadCount} new
            </span>
          )}
        </div>

        {/* Top Header Clear All Button */}
        {notifications.length > 0 ? (
          <button
            onClick={handleClearAll}
            className="text-xs font-black text-red-600 hover:text-red-700 flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
            title="Clear all notifications"
          >
            <Trash2 size={13} />
            <span>Clear All</span>
          </button>
        ) : (
          <div className="w-12"></div>
        )}
      </div>

      {/* Swipe Hint Banner */}
      {notifications.length > 0 && (
        <div className="px-4 pt-3 pb-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 bg-white border border-slate-100 px-3 py-1.5 rounded-xl shadow-2xs">
            <span>👈 Swipe left or right 👉 to delete</span>
            <span>{notifications.length} total</span>
          </div>
        </div>
      )}

      {/* Notifications List */}
      <div className="p-4 space-y-1">
        {notifications.length > 0 ? (
          notifications.map((notif) => (
            <SwipeableNotificationItem
              key={notif.id}
              notif={notif}
              onDelete={handleDelete}
              onMarkRead={handleMarkRead}
            />
          ))
        ) : (
          /* Empty State */
          <div className="flex flex-col items-center justify-center py-16 text-center px-4 space-y-3">
            <div className="w-16 h-16 rounded-full bg-teal-50 border-2 border-teal-200 flex items-center justify-center text-[#006D77] shadow-sm">
              <Bell size={28} className="opacity-70" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-800">No Notifications</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                You're all caught up! Orders, delivery updates, and promotional offers will show up here.
              </p>
            </div>
            <button
              onClick={handleRestoreDemo}
              className="mt-3 flex items-center gap-2 text-xs font-black text-[#006D77] bg-white border border-teal-200 px-4 py-2 rounded-xl shadow-xs hover:bg-teal-50 active:scale-95 transition-all cursor-pointer"
            >
              <RefreshCw size={13} />
              <span>Reset Sample Alerts</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom Sticky Action Buttons */}
      {notifications.length > 0 && (
        <div className="fixed bottom-[80px] left-0 right-0 p-4 max-w-md mx-auto z-20 pointer-events-none bg-gradient-to-t from-[#F8FAFC] via-[#F8FAFC]/90 to-transparent pt-8">
          <div className="flex gap-2.5 pointer-events-auto">
            <button 
              onClick={handleClearAll}
              className="flex-1 bg-white border-2 border-red-200 hover:border-red-400 text-red-600 py-3.5 rounded-full font-black text-xs hover:bg-red-50 active:scale-95 transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={15} />
              <span>Clear All</span>
            </button>

            <button 
              onClick={handleMarkAllAsRead}
              className="flex-[1.5] bg-white border-2 border-[#006D77] text-[#006D77] py-3.5 rounded-full font-black text-xs hover:bg-teal-50 active:scale-95 transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCheck size={16} />
              <span>Mark all as read</span>
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
