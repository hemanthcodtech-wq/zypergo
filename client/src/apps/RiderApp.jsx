import React, { useState, useEffect, useRef } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { io } from 'socket.io-client';
import RiderDashboard from './rider/RiderDashboard';
import RiderProfile from './rider/RiderProfile';
import RiderSettings from './rider/RiderSettings';
import RiderEarnings from './rider/RiderEarnings';
import RiderHistory from './rider/RiderHistory';
import RiderNotifications from './rider/RiderNotifications';
import LoginScreen from '../components/Auth/LoginScreen';
import SignupScreen from '../components/Auth/SignupScreen';
import RiderSplash from './rider/RiderSplash';
import { ProtectedRoute, PublicRoute } from '../components/Auth/RouteGuards';
import api from '../api';
import { LayoutDashboard, Wallet, User as UserIcon, Clock, Settings, LogOut, Navigation, Bell } from 'lucide-react';
import { ZYPERGO_LOGO } from '../assets/logoDataUri';
import { getRiderNotifications } from '../utils/riderNotificationService';
import MobileDeviceFrame from '../components/common/MobileDeviceFrame';
import { getImageUrl } from '../utils/imageUrl';
import { calculateBearing } from '../utils/mapVehicleIcons';
import { openTurnByTurnNavigation } from '../utils/navigationHelper';
import FloatingPipNavigationCard from '../components/common/FloatingPipNavigationCard';

function RiderLayout({ children, onLogout, user }) {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location.pathname;

  const isPrefix = currentPath.startsWith('/rider');
  const base = isPrefix ? '/rider' : '';

  const isHelper = user?.riderDetails?.partnerMode === 'Helper';

  const navItems = [
    { name: isHelper ? 'Tasks' : 'Dashboard', path: `${base}/dashboard`, icon: <LayoutDashboard size={20} /> },
    { name: 'Earnings', path: `${base}/earnings`, icon: <Wallet size={20} /> },
    { name: 'Orders', path: `${base}/history`, icon: <Clock size={20} /> },
    { name: 'Profile', path: `${base}/profile`, icon: <UserIcon size={20} /> }
  ];

  const [unreadNotifCount, setUnreadNotifCount] = useState(() => {
    try {
      return getRiderNotifications().filter(n => n.unread).length;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    const syncNotifs = () => {
      try {
        setUnreadNotifCount(getRiderNotifications().filter(n => n.unread).length);
      } catch {}
    };
    window.addEventListener('zypergo_rider_notifications_changed', syncNotifs);
    return () => window.removeEventListener('zypergo_rider_notifications_changed', syncNotifs);
  }, []);

  const isOnline = user?.riderDetails?.isOnline || false;
  const isOnBreak = user?.riderDetails?.isOnBreak || false;

  return (
    <div 
      className="w-full h-full flex flex-col bg-[#F8FAFC] font-sans relative overflow-hidden"
    >
      {/* Desktop Top Navigation Header (Unified with Logo & Nav Buttons) */}
      <header className="hidden md:flex items-center justify-between bg-white border-b border-slate-200/80 px-6 lg:px-10 py-2.5 z-40 shrink-0 shadow-xs">
        <button
          type="button"
          onClick={() => navigate(`${base}/dashboard`)}
          className="flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <img
            src={ZYPERGO_LOGO}
            alt="ZyperGo"
            className="h-8 w-auto max-w-[120px] object-contain transition-transform active:scale-95"
          />
          {isHelper && (
            <span className="px-2 py-0.5 rounded-full bg-teal-50 text-[#006D77] border border-teal-200 text-[10px] font-black uppercase tracking-wider">
              Helper
            </span>
          )}
        </button>

        <nav className="flex items-center gap-2 lg:gap-3">
          {navItems.map((item) => {
            const isActive = currentPath === item.path || (item.path.endsWith('/dashboard') && (currentPath === '/rider' || currentPath === '/'));
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => navigate(item.path)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-amber-50 text-[#D97706]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-black tracking-wide uppercase bg-slate-100 border border-slate-200">
            <span className={`w-2 h-2 rounded-full ${isOnline && !isOnBreak ? 'bg-emerald-500 animate-pulse' : isOnBreak ? 'bg-amber-500' : 'bg-slate-400'}`} />
            <span className={isOnline && !isOnBreak ? 'text-emerald-700' : isOnBreak ? 'text-amber-700' : 'text-slate-600'}>
              {isOnBreak ? 'On Break' : isOnline ? 'Online' : 'Offline'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate(`${base}/notifications`)}
            className="relative p-2 rounded-full text-slate-600 hover:text-[#D97706] hover:bg-amber-50 transition-colors cursor-pointer"
            title="Captain Notifications"
          >
            <Bell size={20} />
            {unreadNotifCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-[#D97706] text-white text-[9px] font-black rounded-full flex items-center justify-center border-2 border-white shadow-xs">
                {unreadNotifCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className={`flex-1 w-full relative ${currentPath.endsWith('/dashboard') || currentPath === '/rider' || currentPath === '/rider/' || currentPath === '/' ? 'overflow-hidden flex flex-col pb-16 md:pb-4' : 'overflow-y-auto pb-20 md:pb-6'}`}>
        {children}
      </main>

      {/* Mobile App Bottom Navigation Bar */}
      <div className="md:hidden absolute bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-8px_25px_rgba(0,0,0,0.05)] z-40 px-6 py-2.5 flex justify-between items-center rounded-t-3xl">
        {navItems.map((item) => {
          const isActive = currentPath === item.path || (item.path.endsWith('/dashboard') && (currentPath === '/rider' || currentPath === '/'));
          return (
            <button 
              key={item.name}
              onClick={() => navigate(item.path)} 
              className={`flex flex-col items-center gap-1 transition-colors ${isActive ? 'text-[#D97706]' : 'text-slate-400 hover:text-slate-800'}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${isActive ? 'bg-amber-100/60 text-[#D97706]' : 'bg-transparent text-slate-400'}`}>
                {item.icon}
              </div>
              <span className={`text-[10px] ${isActive ? 'font-black text-[#D97706]' : 'font-bold'}`}>{item.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function RiderApp() {
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('zypergo_token'));
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('zypergo_user');
      return stored ? JSON.parse(stored) : null;
    } catch (e) {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleClearAuth = () => {
    const wasHelper = user?.riderDetails?.partnerMode === 'Helper';
    const isRiderPath = window.location.pathname.startsWith('/rider');
    localStorage.removeItem('zypergo_token');
    localStorage.removeItem('zypergo_user');
    sessionStorage.removeItem('zypergo_portal');
    setIsAuthenticated(false);
    setUser(null);
    try {
      if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'CAPTAIN_LOGGED_OUT' }));
      }
    } catch (e) {}
    navigate(`${isRiderPath ? '/rider/login' : '/login'}?mode=${wasHelper ? 'helper' : 'captain'}`, { replace: true });
  };

  const handleUserStatusChange = (statusUpdates) => {
    setUser(prev => {
      if (!prev) return prev;
      const updated = {
        ...prev,
        riderDetails: {
          ...(prev.riderDetails || {}),
          ...statusUpdates
        }
      };
      try {
        localStorage.setItem('zypergo_user', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  // Turn on GPS Location Permission Modal State
  const [showGpsModal, setShowGpsModal] = useState(false);
  const [gpsDenied, setGpsDenied] = useState(false);

  // Check GPS permission status ONLY after Captain is authenticated (never on login/signup page)
  useEffect(() => {
    if (!isAuthenticated) {
      setShowGpsModal(false);
      setGpsDenied(false);
      return;
    }

    // Native Android app (ZyperGoRider) handles GPS permissions natively once; skip redundant web modal
    const isNativeCaptainApp =
      Boolean(window.ReactNativeWebView) || navigator.userAgent.includes('ZyperGoRider');
    if (isNativeCaptainApp) {
      setShowGpsModal(false);
      try {
        if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'CAPTAIN_LOGGED_IN' }));
        }
      } catch (e) {}
      return;
    }

    if (localStorage.getItem('zypergo_gps_granted') === '1') {
      return;
    }

    if ('permissions' in navigator && navigator.permissions.query) {
      navigator.permissions.query({ name: 'geolocation' }).then((status) => {
        if (status.state === 'granted') {
          localStorage.setItem('zypergo_gps_granted', '1');
        } else if (status.state === 'prompt') {
          setShowGpsModal(true);
        } else if (status.state === 'denied') {
          setGpsDenied(true);
        }
      }).catch(() => {
        setShowGpsModal(true);
      });
    } else {
      setShowGpsModal(true);
    }
  }, [isAuthenticated]);

  const handleAllowGps = () => {
    setShowGpsModal(false);
    localStorage.setItem('zypergo_gps_granted', '1');
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsDenied(false);
          // Broadcast first GPS point immediately
          window.dispatchEvent(new CustomEvent('zypergo_gps_update', {
            detail: { lat: pos.coords.latitude, lng: pos.coords.longitude, heading: pos.coords.heading || 0 }
          }));
        },
        (err) => {
          console.warn('[GPS Allow Error]:', err.message);
          setGpsDenied(true);
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    }
  };

  const handleDenyGps = () => {
    setShowGpsModal(false);
    setGpsDenied(true);
  };

  // Listen to native app bridge when GPS permission is granted in Native React Native wrapper
  useEffect(() => {
    window.__onGpsPermissionGranted = () => {
      setShowGpsModal(false);
      setGpsDenied(false);
      handleAllowGps();
    };
    return () => {
      delete window.__onGpsPermissionGranted;
    };
  }, []);

  // Rapido-Style Floating PiP Navigation Overlay Order State
  const [floatingNavOrder, setFloatingNavOrder] = useState(null);
  const [currentGpsCoords, setCurrentGpsCoords] = useState(null);

  // Sync navigation events and native PiP callbacks
  useEffect(() => {
    const handleNavStart = (e) => {
      if (e.detail) {
        setFloatingNavOrder({
          id: e.detail.orderId,
          orderNumber: e.detail.orderNumber,
          name: e.detail.customerName,
          address: e.detail.address,
          latitude: e.detail.lat,
          longitude: e.detail.lng,
          status: e.detail.status || 'enroute'
        });
      }
    };
    window.addEventListener('zypergo_navigation_started', handleNavStart);

    // Native App bridge when action buttons are clicked in native Floating PiP card
    window.__onPipActionArrived = () => {
      setFloatingNavOrder(prev => prev ? { ...prev, status: 'arrived' } : null);
      window.dispatchEvent(new CustomEvent('rider_pip_arrived'));
    };
    window.__onPipActionReached = () => {
      setFloatingNavOrder(null);
      window.dispatchEvent(new CustomEvent('rider_pip_reached'));
    };

    return () => {
      window.removeEventListener('zypergo_navigation_started', handleNavStart);
      delete window.__onPipActionArrived;
      delete window.__onPipActionReached;
    };
  }, []);

  // Persistent Global High-Accuracy GPS Tracker & 5-Second Real-Time Polling Engine
  useEffect(() => {
    const userId = user?._id || user?.id;
    if (!isAuthenticated || !userId) return;

    let socket = null;
    try {
      socket = io({
        path: '/socket.io/',
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 15
      });

      socket.on('connect', () => {
        socket.emit('join_rider', { riderId: userId });
      });
    } catch (e) {}

    let watchId = null;
    let gpsIntervalId = null;
    let prevGps = null;
    let lastHeading = 0;

    const processAndBroadcastGps = (pos) => {
      if (!pos || !pos.coords) return;
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;

      // Calculate Bearing / Dynamic Heading
      let heading = pos.coords.heading;
      if (heading === null || heading === undefined || isNaN(heading) || heading < 0) {
        if (prevGps) {
          const dLat = lat - prevGps.lat;
          const dLng = lng - prevGps.lng;
          const displacementSq = dLat * dLat + dLng * dLng;
          // Micro-jitter threshold: only update forward bearing if moved > ~0.5m
          if (displacementSq >= 0.00000005) {
            heading = calculateBearing(prevGps.lat, prevGps.lng, lat, lng);
            lastHeading = heading;
          } else {
            heading = lastHeading;
          }
        } else {
          heading = lastHeading;
        }
      } else {
        lastHeading = heading;
      }

      prevGps = { lat, lng };

      // Check if active ride trackingId is present in storage
      let activeTrackingId = null;
      try {
        const activeRideStr = localStorage.getItem('zypergo_active_ride') || localStorage.getItem('active_ride_id');
        if (activeRideStr) {
          if (activeRideStr.startsWith('{')) {
            const parsed = JSON.parse(activeRideStr);
            activeTrackingId = parsed.trackingId || parsed._id;
          } else {
            activeTrackingId = activeRideStr;
          }
        }
      } catch (e) {}

      // 1. Instant zero-latency socket broadcast to tracking room
      if (socket && socket.connected) {
        socket.emit('location_update', {
          riderId: userId,
          trackingId: activeTrackingId,
          lat,
          lng,
          heading
        });
      }

      // 2. Background DB sync
      api.post('/rider/location', { userId, lat, lng, heading }).catch(() => {});

      // 3. Dispatch local event for instant dashboard UI update
      setCurrentGpsCoords({ lat, lng });
      window.dispatchEvent(new CustomEvent('zypergo_gps_update', {
        detail: { lat, lng, heading }
      }));
    };

    // Requirement: Background 5-Second Real-Time GPS Polling (Controlled by GPS Background Routing toggle)
    const pollGps = () => {
      const isGpsActive = localStorage.getItem('zypergo_rider_gps') !== 'false';
      if (!isGpsActive) {
        return; // Background GPS routing paused by captain in settings
      }
      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          (pos) => processAndBroadcastGps(pos),
          (err) => console.warn('[GPS 5s Poll Notice]:', err.message),
          { enableHighAccuracy: true, timeout: 4500, maximumAge: 3000 }
        );
      }
    };

    // Run first poll immediately, then every 5 seconds without fail
    pollGps();
    gpsIntervalId = setInterval(pollGps, 5000);

    // Continuous watchPosition for immediate physical movement updates in between
    if ('geolocation' in navigator) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (localStorage.getItem('zypergo_rider_gps') !== 'false') {
            processAndBroadcastGps(pos);
          }
        },
        (err) => console.warn('[GPS Watch Notice]:', err.message),
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 6000 }
      );
    }

    // Listen for Settings changes in real-time
    const handleSettingsGpsToggle = (e) => {
      if (e.detail?.key === 'gps' && e.detail.value === true) {
        pollGps();
      }
    };
    window.addEventListener('zypergo_settings_changed', handleSettingsGpsToggle);

    return () => {
      window.removeEventListener('zypergo_settings_changed', handleSettingsGpsToggle);
      if (gpsIntervalId) clearInterval(gpsIntervalId);
      if (watchId !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchId);
      }
      if (socket) {
        socket.disconnect();
      }
    };
  }, [isAuthenticated, user?._id, user?.id]);

  useEffect(() => {
    if (isAuthenticated) {
      const fetchProfile = async () => {
        setLoading(true);
        try {
          const userStr = localStorage.getItem('zypergo_user');
          if (userStr) {
             const u = JSON.parse(userStr);
             const userId = u.id || u._id;
             const res = await api.get(`/rider/me?userId=${userId}`);
             if (res.data.success) {
                // Preserve local online status if active to avoid resetting to offline
                const serverData = res.data.data;
                const localIsOnline = u.riderDetails?.isOnline;
                if (localIsOnline && !serverData.riderDetails?.isOnline) {
                  serverData.riderDetails.isOnline = true;
                  serverData.riderDetails.isOnShift = true;
                  api.post('/rider/shift', { userId, isOnline: true, isOnShift: true, isOnBreak: false }).catch(() => {});
                }
                setUser(serverData);
                localStorage.setItem('zypergo_user', JSON.stringify(serverData));
             }
          }
        } catch (err) {
          console.error(err);
        } finally {
          setLoading(false);
        }
      };
      fetchProfile();
    }
  }, [isAuthenticated]);

  const handleLoginSuccess = (userData) => {
    setIsAuthenticated(true);
    setUser(userData);
    try {
      if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'CAPTAIN_LOGGED_IN' }));
      }
    } catch (e) {}
    const target = window.location.pathname.startsWith('/rider') ? '/rider/dashboard' : '/dashboard';
    navigate(target, { replace: true });
  };

  if (loading) return <div className="flex h-screen items-center justify-center font-bold text-slate-500">Loading Profile...</div>;

  const approvalStatus = user?.riderDetails?.approvalStatus;

  const renderDashboard = () => (
    <ProtectedRoute requiredRole="Rider">
      <RiderLayout onLogout={handleClearAuth} user={user}>
        {approvalStatus === 'Approved' ? (
          <RiderDashboard user={user} onLogout={handleClearAuth} onStatusChange={handleUserStatusChange} />
        ) : (
          <div className="min-h-full bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center">
            <div className="bg-white p-6 rounded-2xl shadow-lg max-w-sm w-full">
              <div className="w-16 h-16 bg-amber-100 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <div className="text-3xl">⏱</div>
              </div>
              <h2 className="text-xl font-bold text-slate-900 mb-2">Application Under Review</h2>
              <p className="text-slate-500 text-xs mb-5">Your documents are under review. You will be notified via SMS/email once approved to accept trips.</p>
              <button onClick={() => window.location.reload()} className="px-5 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-lg hover:bg-slate-200">
                Refresh Status
              </button>
            </div>
          </div>
        )}
      </RiderLayout>
    </ProtectedRoute>
  );

  const renderProfile = () => (
    <ProtectedRoute requiredRole="Rider">
      <RiderLayout onLogout={handleClearAuth} user={user}>
        <RiderProfile user={user} onLogout={handleClearAuth} onStatusChange={handleUserStatusChange} />
      </RiderLayout>
    </ProtectedRoute>
  );

  const renderEarnings = () => (
    <ProtectedRoute requiredRole="Rider">
      <RiderLayout onLogout={handleClearAuth} user={user}>
        <RiderEarnings user={user} onLogout={handleClearAuth} />
      </RiderLayout>
    </ProtectedRoute>
  );

  const renderHistory = () => (
    <ProtectedRoute requiredRole="Rider">
      <RiderLayout onLogout={handleClearAuth} user={user}>
        <RiderHistory user={user} />
      </RiderLayout>
    </ProtectedRoute>
  );

  const renderSettings = () => (
    <ProtectedRoute requiredRole="Rider">
      <RiderLayout onLogout={handleClearAuth} user={user}>
        <RiderSettings user={user} onLogout={handleClearAuth} />
      </RiderLayout>
    </ProtectedRoute>
  );

  const renderNotifications = () => (
    <ProtectedRoute requiredRole="Rider">
      <RiderLayout onLogout={handleClearAuth} user={user}>
        <RiderNotifications />
      </RiderLayout>
    </ProtectedRoute>
  );

  const isStandaloneApp = window.location.port === '8082' || window.location.port === '8002' || navigator.userAgent.includes('ZyperGoRider');

  const routesContent = (
    <Routes>
      {/* Login & Welcome routes */}
      <Route path="/rider/splash" element={
        <PublicRoute requiredRole="Rider">
          <LoginScreen role="Rider" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/splash" element={
        <PublicRoute requiredRole="Rider">
          <LoginScreen role="Rider" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/rider" element={
        <PublicRoute requiredRole="Rider">
          <LoginScreen role="Rider" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/" element={
        <PublicRoute requiredRole="Rider">
          <LoginScreen role="Rider" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />

      {/* Login routes */}
      <Route path="/rider/login" element={
        <PublicRoute requiredRole="Rider">
          <LoginScreen role="Rider" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/rider/helper/login" element={
        <PublicRoute requiredRole="Rider">
          <LoginScreen role="Rider" partnerMode="Helper" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/login" element={
        <PublicRoute requiredRole="Rider">
          <LoginScreen role="Rider" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/helper/login" element={
        <PublicRoute requiredRole="Rider">
          <LoginScreen role="Rider" partnerMode="Helper" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />

      {/* Signup routes */}
      <Route path="/rider/signup" element={
        <PublicRoute requiredRole="Rider">
          <SignupScreen role="Rider" onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/rider/helper/signup" element={
        <PublicRoute requiredRole="Rider">
          <SignupScreen role="Rider" initialMode="Helper" onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/signup" element={
        <PublicRoute requiredRole="Rider">
          <SignupScreen role="Rider" onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/helper/signup" element={
        <PublicRoute requiredRole="Rider">
          <SignupScreen role="Rider" initialMode="Helper" onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />

      {/* Dashboard routes */}
      <Route path="/dashboard" element={renderDashboard()} />
      <Route path="/rider/dashboard" element={renderDashboard()} />

      {/* Profile routes */}
      <Route path="/profile" element={renderProfile()} />
      <Route path="/rider/profile" element={renderProfile()} />

      {/* Earnings routes */}
      <Route path="/earnings" element={renderEarnings()} />
      <Route path="/rider/earnings" element={renderEarnings()} />

      {/* History routes */}
      <Route path="/history" element={renderHistory()} />
      <Route path="/rider/history" element={renderHistory()} />

      {/* Notifications routes */}
      <Route path="/notifications" element={renderNotifications()} />
      <Route path="/rider/notifications" element={renderNotifications()} />

      {/* Notification routes */}
      <Route path="/notifications" element={renderNotifications()} />
      <Route path="/rider/notifications" element={renderNotifications()} />

      {/* Settings routes - redirected to Profile tab where settings and preferences are now embedded */}
      <Route path="/settings" element={<Navigate to="/profile" replace />} />
      <Route path="/rider/settings" element={<Navigate to="/rider/profile" replace />} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to={isAuthenticated ? (window.location.pathname.startsWith('/rider') ? "/rider/dashboard" : "/dashboard") : (window.location.pathname.startsWith('/rider') ? "/rider" : "/")} replace />} />
    </Routes>
  );

  const fullAppWithGpsModals = (
    <>
      {/* 1. Turn on your GPS Location Prompt Modal */}
      {showGpsModal && (
        <div className="fixed inset-0 z-[999999] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl w-full max-w-xs p-6 shadow-2xl text-center space-y-4 border border-slate-100 animate-in zoom-in-95">
            <div className="w-16 h-16 rounded-full bg-amber-100 border-2 border-amber-300 text-3xl flex items-center justify-center mx-auto shadow-inner">
              📍
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 leading-tight">Turn on your GPS Location</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed font-medium">
                ZyperGo Captain needs location access to receive nearby delivery orders, navigate, and show real-time tracking to customers.
              </p>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleDenyGps}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Deny
              </button>
              <button
                type="button"
                onClick={handleAllowGps}
                className="flex-[1.4] py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all active:scale-95 cursor-pointer"
              >
                Allow
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. GPS Denied Top Alert Banner */}
      {gpsDenied && !showGpsModal && (
        <div 
          onClick={handleAllowGps}
          className="fixed top-2 left-3 right-3 z-50 max-w-sm mx-auto bg-amber-500 text-slate-950 px-3.5 py-2 rounded-xl shadow-lg flex items-center justify-between text-xs font-bold cursor-pointer animate-in slide-in-from-top border border-amber-600/30"
        >
          <div className="flex items-center gap-2">
            <span>⚠️</span>
            <span>GPS is Off • Tap to Allow Location</span>
          </div>
          <span className="text-[10px] bg-slate-950 text-white px-2 py-0.5 rounded-md font-black">Enable</span>
        </div>
      )}

      {/* 3. Rapido-Style Floating PiP Navigation Overlay Card */}
      {floatingNavOrder && (
        <FloatingPipNavigationCard
          order={floatingNavOrder}
          currentCoords={currentGpsCoords}
          onArrived={(order) => {
            if (order.id) {
              api.post(`/rider/jobs/${order.id}/update-status`, {
                status: 'Arrived at Pickup',
                reason: 'Captain arrived at pickup location.',
                userId: user?._id || user?.id
              }).catch(() => {});
              window.dispatchEvent(new CustomEvent('rider_pip_arrived', { detail: { orderId: order.id } }));
            }
          }}
          onReached={(order) => {
            setFloatingNavOrder(null);
            navigate(location.pathname.startsWith('/rider') ? '/rider/history' : '/history', { state: { activeTab: 'ongoing' } });
          }}
          onClose={() => setFloatingNavOrder(null)}
          onOpenMaps={(order) => {
            openTurnByTurnNavigation({
              lat: order.latitude,
              lng: order.longitude,
              address: order.address,
              orderId: order.id,
              orderNumber: order.orderNumber,
              customerName: order.name,
              status: order.status
            });
          }}
          onCardPress={() => {
            navigate(location.pathname.startsWith('/rider') ? '/rider/history' : '/history', { state: { activeTab: 'ongoing' } });
          }}
        />
      )}

      {routesContent}
    </>
  );

  if (isStandaloneApp) {
    return (
      <MobileDeviceFrame appName="ZyperGo Captain App" deviceTheme="gold">
        {fullAppWithGpsModals}
      </MobileDeviceFrame>
    );
  }

  return fullAppWithGpsModals;
}
