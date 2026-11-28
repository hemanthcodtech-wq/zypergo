import React, { useState, useEffect } from 'react';
import { Navigation, X, Check } from 'lucide-react';

/**
 * Rapido-Style Floating PiP Navigation Overlay Card
 * Replicates the exact UX of Rapido, Uber Driver, and Swiggy Partner apps:
 * - Appears when navigating to pickup or drop in Google Maps
 * - Continuous live GPS status indicator
 * - Live ETA and distance calculation
 * - Interactive capsule action button: starts as "ARRIVED", transitions to "✓ REACHED"
 * - Tapping anywhere on card body brings driver back to Captain Dashboard
 */
export default function FloatingPipNavigationCard({
  order,
  currentCoords,
  onArrived,
  onReached,
  onClose,
  onOpenMaps,
  onCardPress
}) {
  if (!order) return null;

  const [isArrivedState, setIsArrivedState] = useState(
    order.status === 'Arrived at Pickup' || order.status === 'arrived'
  );

  useEffect(() => {
    if (order.status === 'Arrived at Pickup' || order.status === 'arrived') {
      setIsArrivedState(true);
    } else {
      setIsArrivedState(false);
    }
  }, [order.status]);

  // Haversine remaining distance calculation
  const getRemainingDistance = () => {
    if (!currentCoords?.lat || !currentCoords?.lng || !order.latitude || !order.longitude) {
      return order.distance || '0.8';
    }
    const R = 6371; // Earth's radius in km
    const dLat = ((order.latitude - currentCoords.lat) * Math.PI) / 180;
    const dLon = ((order.longitude - currentCoords.lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((currentCoords.lat * Math.PI) / 180) *
        Math.cos((order.latitude * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return (R * c).toFixed(1);
  };

  const getEtaMinutes = () => {
    const distStr = getRemainingDistance();
    const distNum = parseFloat(distStr);
    if (isNaN(distNum) || distNum <= 0) return '2';
    return String(Math.max(1, Math.round((distNum / 25) * 60)));
  };

  const handleArrivedClick = (e) => {
    e.stopPropagation();
    setIsArrivedState(true);
    if (onArrived) {
      onArrived(order);
    }
    // Haptic vibration feedback
    if (navigator.vibrate) {
      try { navigator.vibrate([150, 80, 150]); } catch (_) {}
    }
  };

  const handleReachedClick = (e) => {
    e.stopPropagation();
    if (onReached) {
      onReached(order);
    }
  };

  const distKm = getRemainingDistance();
  const etaMins = getEtaMinutes();
  const customerName = order.name || order.customerName || 'Customer';
  const orderNum = order.orderNumber || order.id || order.trackingId || '402';

  return (
    <div className="fixed bottom-4 left-3.5 right-3.5 max-w-sm mx-auto z-[999999] animate-in slide-in-from-bottom duration-300 pointer-events-auto">
      <div 
        onClick={onCardPress}
        className="bg-[#0F172A] rounded-2xl p-3.5 shadow-2xl border-1.5 border-[#FFB703] shadow-black/80 text-white relative transition-all active:scale-[0.99] cursor-pointer"
        style={{
          boxShadow: '0 10px 30px -5px rgba(0, 0, 0, 0.8), 0 0 15px rgba(255, 183, 3, 0.25)',
          borderWidth: '1.5px',
          borderColor: isArrivedState ? '#22C55E' : '#FFB703'
        }}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <span className="text-white text-xs font-black tracking-wide">Captain App</span>
            <span className="text-[#FFB703] text-[10px] font-extrabold tracking-wider">• LIVE GPS</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Re-open Maps Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onOpenMaps) onOpenMaps(order);
              }}
              className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[#FFB703] text-[10.5px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Navigation size={11} className="text-[#FFB703]" />
              <span>Maps</span>
            </button>

            {/* Dismiss Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onClose) onClose();
              }}
              className="w-5 h-5 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X size={12} />
            </button>
          </div>
        </div>

        {/* Card Body */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0 pr-1">
            <h4 className="text-sm font-black text-white truncate leading-tight">
              {customerName} - Order #{orderNum}
            </h4>

            {isArrivedState ? (
              <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                <span className="text-emerald-400 text-xs font-bold leading-none">Arrived at Location</span>
                <span className="text-slate-300 text-[11px] font-medium leading-none">• Awaiting Customer</span>
              </div>
            ) : (
              <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                <span className="text-amber-400 text-xs font-bold leading-none">Arriving Soon</span>
                <span className="text-slate-400 text-[11px] font-semibold leading-none">
                  ETA {etaMins} mins away | {distKm} km
                </span>
              </div>
            )}
          </div>

          {/* Prominent Capsule Action Button */}
          <div className="shrink-0">
            {!isArrivedState ? (
              <button
                type="button"
                onClick={handleArrivedClick}
                className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-black text-xs uppercase tracking-wider rounded-full shadow-lg shadow-emerald-950/60 transition-all active:scale-95 cursor-pointer flex items-center gap-1"
              >
                <span>ARRIVED</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleReachedClick}
                className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs uppercase tracking-wider rounded-full shadow-lg shadow-blue-950/60 transition-all active:scale-95 cursor-pointer flex items-center gap-1.5"
              >
                <Check size={14} className="stroke-[3]" />
                <span>REACHED</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
