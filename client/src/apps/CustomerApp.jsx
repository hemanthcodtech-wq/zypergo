import React, { useState, useEffect, useRef } from 'react';
import { Routes, Route, Link, Outlet, useLocation, useNavigate, Navigate } from 'react-router-dom';
import CustomerDashboard from './customer/CustomerDashboard';
import BookingFlow from './customer/BookingFlow';
import MyShipments from './customer/MyShipments';
import SupportCenter from './customer/SupportCenter';
import TrackingTimeline from './customer/TrackingTimeline';
import AddressBook from './customer/AddressBook';
import CustomerInvoices from './customer/CustomerInvoices';
import CustomerProfile from './customer/CustomerProfile';
import CustomerSettings from './customer/CustomerSettings';
import BookingHistory from './customer/BookingHistory';
import LoginScreen from '../components/Auth/LoginScreen';
import SignupScreen from '../components/Auth/SignupScreen';
import CustomerSplash from './customer/CustomerSplash';
import { ProtectedRoute, PublicRoute } from '../components/Auth/RouteGuards';
import { Search, Bell, ChevronDown, User as UserIcon, Settings, Home, Package, MapPin, Plus, Calendar, HelpCircle } from 'lucide-react';
import CustomerNotifications from './customer/CustomerNotifications';
import OrderDetails from './customer/OrderDetails';
import ReferAndEarn from './customer/ReferAndEarn';
import MobileDeviceFrame from '../components/common/MobileDeviceFrame';
import StoryAdsOverlay from '../components/customer/StoryAdsOverlay';
import { ZYPERGO_LOGO } from '../assets/logoDataUri';
import api from '../api';
import { setCachedShipments, clearCustomerDataCache } from '../utils/customerDataCache';

function CustomerLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState(() => {
    try {
      const userData = localStorage.getItem('zypergo_user');
      if (userData) return JSON.parse(userData);
    } catch {}
    return { name: 'Customer User', role: 'Customer' };
  });
  const [locationLabel, setLocationLabel] = useState(() => {
    try {
      const savedLoc = localStorage.getItem('zypergo_customer_location');
      if (savedLoc) {
        const parsed = JSON.parse(savedLoc);
        if (parsed?.address) return parsed.address.split(',')[0].trim();
      }
    } catch {}
    return 'Hyderabad';
  });
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  const isCustomerPrefix = location.pathname.startsWith('/customer');
  const base = isCustomerPrefix ? '/customer' : '';
  const isBookingPage = location.pathname.includes('/booking');

  useEffect(() => {
    const userData = localStorage.getItem('zypergo_user');
    if (userData) {
      setUser(JSON.parse(userData));
    }
    const syncHeaderMeta = () => {
      try {
        const savedLoc = localStorage.getItem('zypergo_customer_location');
        if (savedLoc) {
          const parsed = JSON.parse(savedLoc);
          if (parsed?.address) {
            setLocationLabel(parsed.address.split(',')[0].trim());
          }
        }
        const storedNotifs = localStorage.getItem('zypergo_customer_notifications');
        if (storedNotifs) {
          const parsedNotifs = JSON.parse(storedNotifs);
          setUnreadNotifCount(Array.isArray(parsedNotifs) ? parsedNotifs.filter((n) => n.unread).length : 0);
        }
      } catch {}
    };
    syncHeaderMeta();
    window.addEventListener('zypergo_customer_notifications_changed', syncHeaderMeta);
    window.addEventListener('storage', syncHeaderMeta);
    return () => {
      window.removeEventListener('zypergo_customer_notifications_changed', syncHeaderMeta);
      window.removeEventListener('storage', syncHeaderMeta);
    };
  }, [location.pathname]);

  const handleLogout = () => {
    localStorage.removeItem('zypergo_token');
    localStorage.removeItem('zypergo_user');
    sessionStorage.removeItem('zypergo_portal');
    setIsAuthenticated(false);
    navigate('/customer/login', { replace: true });
  };

  return (
    <div 
      className="w-full h-full flex flex-col bg-[#F8FAFC] font-sans relative overflow-hidden"
    >
      
      {/* Desktop Top Navigation Header (Unified with Logo & Actions) */}
      {!isBookingPage && (
        <header className="hidden md:flex items-center justify-between bg-white border-b border-slate-200/80 px-6 lg:px-10 py-2.5 z-40 shrink-0 shadow-xs">
          <Link to={`${base}/dashboard`} className="flex items-center shrink-0">
            <img
              src={ZYPERGO_LOGO}
              alt="ZyperGo"
              className="h-8 w-auto max-w-[120px] object-contain cursor-pointer transition-transform active:scale-95"
            />
          </Link>

          <nav className="flex items-center gap-2 lg:gap-3">
            <Link
              to={`${base}/dashboard`}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
                location.pathname.endsWith('/dashboard') || location.pathname === base || location.pathname === `${base}/`
                  ? 'bg-blue-50 text-[#0052CC]'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Home size={18} strokeWidth={2.2} />
              <span>Home</span>
            </Link>

            <Link
              to={`${base}/shipments`}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
                location.pathname.includes('/shipments')
                  ? 'bg-blue-50 text-[#0052CC]'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Package size={18} strokeWidth={2.2} />
              <span>Orders</span>
            </Link>

            <Link
              to={`${base}/booking`}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold bg-[#0052CC] hover:bg-[#0047cc] text-white shadow-sm transition-all active:scale-95"
            >
              <Plus size={18} strokeWidth={2.6} />
              <span>Book</span>
            </Link>

            <Link
              to={`${base}/track`}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
                location.pathname.includes('/track')
                  ? 'bg-blue-50 text-[#0052CC]'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <MapPin size={18} strokeWidth={2.2} />
              <span>Track</span>
            </Link>

            <Link
              to={`${base}/profile`}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
                location.pathname.includes('/profile')
                  ? 'bg-blue-50 text-[#0052CC]'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <UserIcon size={18} strokeWidth={2.2} />
              <span>Profile</span>
            </Link>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-blue-200 bg-blue-50/70 text-slate-800 shadow-2xs max-w-[170px]"
              title={locationLabel}
            >
              <MapPin size={14} className="text-[#0052CC] shrink-0" />
              <span className="text-xs font-black text-slate-900 truncate">{locationLabel}</span>
            </div>

            <button
              type="button"
              onClick={() => navigate(`${base}/notifications`)}
              className="relative p-2 rounded-full text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Notifications"
            >
              <Bell size={20} />
              {unreadNotifCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 bg-[#FF6B00] text-white text-[9px] font-black rounded-full flex items-center justify-center border-2 border-white shadow-xs">
                  {unreadNotifCount}
                </span>
              )}
            </button>
          </div>
        </header>
      )}

      {/* App Main Content View */}
      <main className={`flex-1 w-full overflow-y-auto relative ${isBookingPage ? 'pb-0' : 'pb-20 md:pb-6'}`}>
        <Outlet />
      </main>

      {/* Mobile App Bottom Navigation Bar */}
      {!isBookingPage && (
        <nav className="md:hidden absolute bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200/80 flex justify-between items-center px-4 pb-4 pt-2.5 z-40 shadow-[0_-10px_25px_rgba(0,0,0,0.05)] rounded-t-3xl">
        <Link to={`${base}/dashboard`} className={`flex flex-col items-center gap-1 w-1/5 transition-colors ${location.pathname.endsWith('/dashboard') || location.pathname === base || location.pathname === `${base}/` ? 'text-[#0052CC]' : 'text-slate-400 hover:text-slate-600'}`}>
          <Home size={22} className={location.pathname.endsWith('/dashboard') || location.pathname === base || location.pathname === `${base}/` ? 'stroke-[2.5]' : 'stroke-2'} />
          <span className="text-[10px] font-bold">Home</span>
        </Link>
        
        <Link to={`${base}/shipments`} className={`flex flex-col items-center gap-1 w-1/5 transition-colors ${location.pathname.includes('/shipments') ? 'text-[#0052CC]' : 'text-slate-400 hover:text-slate-600'}`}>
          <Package size={22} className={location.pathname.includes('/shipments') ? 'stroke-[2.5]' : 'stroke-2'} />
          <span className="text-[10px] font-bold">Orders</span>
        </Link>
        
        {/* Raised Floating Book Action Button */}
        <Link to={`${base}/booking`} className="flex flex-col items-center w-1/5 relative group">
          <div className="absolute -top-7 w-13 h-13 bg-[#0052CC] hover:bg-[#0047cc] rounded-full border-4 border-white shadow-[0_8px_20px_rgba(0,82,204,0.4)] flex items-center justify-center text-white active:scale-95 transition-all">
            <Plus size={28} strokeWidth={2.8} />
          </div>
          <span className={`text-[10px] font-bold mt-7 ${location.pathname.includes('/booking') ? 'text-[#0052CC]' : 'text-[#0052CC]'}`}>Book</span>
        </Link>
        
        <Link to={`${base}/track`} className={`flex flex-col items-center gap-1 w-1/5 transition-colors ${location.pathname.includes('/track') ? 'text-[#0052CC]' : 'text-slate-400 hover:text-slate-600'}`}>
          <MapPin size={22} className={location.pathname.includes('/track') ? 'stroke-[2.5]' : 'stroke-2'} />
          <span className="text-[10px] font-bold">Track</span>
        </Link>
        
        <Link to={`${base}/profile`} className={`flex flex-col items-center gap-1 w-1/5 transition-colors ${location.pathname.includes('/profile') ? 'text-[#0052CC]' : 'text-slate-400 hover:text-slate-600'}`}>
          <UserIcon size={22} className={location.pathname.includes('/profile') ? 'stroke-[2.5]' : 'stroke-2'} />
          <span className="text-[10px] font-bold">Profile</span>
        </Link>
      </nav>
      )}

    </div>
  );
}

export default function CustomerApp() {
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('zypergo_token'));
  const [adsBlocking, setAdsBlocking] = useState(() => {
    try {
      if (sessionStorage.getItem('zypergo_story_ads_seen') === '1') return false;
      const raw = localStorage.getItem('zypergo_story_ads_cache');
      if (raw === null) return true;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0;
    } catch {
      return false;
    }
  });
  const navigate = useNavigate();

  const handleClearAuth = () => {
    localStorage.removeItem('zypergo_token');
    localStorage.removeItem('zypergo_user');
    sessionStorage.removeItem('zypergo_portal');
    clearCustomerDataCache();
    setIsAuthenticated(false);
    navigate('/customer/login', { replace: true });
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    api.get('/bookings/my-shipments')
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          setCachedShipments(res.data.data);
        }
      })
      .catch(() => {});
  }, [isAuthenticated]);

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
    const target = window.location.pathname.startsWith('/customer') ? '/customer/dashboard' : '/dashboard';
    navigate(target, { replace: true });
  };

  const customerChildRoutes = (
    <>
      <Route path="dashboard" element={<CustomerDashboard />} />
      <Route path="shipments" element={<MyShipments />} />
      <Route path="invoices" element={<CustomerInvoices />} />
      <Route path="order/:id" element={<OrderDetails />} />
      <Route path="track/:id?" element={<TrackingTimeline />} />
      <Route path="address-book" element={<AddressBook />} />
      <Route path="addresses" element={<AddressBook />} />
      <Route path="support" element={<SupportCenter />} />
      <Route path="notifications" element={<CustomerNotifications />} />
      <Route path="booking" element={<BookingFlow />} />
      <Route path="booking-history" element={<BookingHistory />} />
      <Route path="history" element={<BookingHistory />} />
      <Route path="profile" element={<CustomerProfile />} />
      <Route path="wallet" element={<CustomerProfile defaultView="wallet" />} />
      <Route path="rate-card" element={<CustomerProfile defaultView="rateCard" />} />
      <Route path="refer" element={<ReferAndEarn />} />
      <Route path="refer-and-earn" element={<ReferAndEarn />} />
      <Route path="rewards" element={<ReferAndEarn defaultTab="wallet" />} />
      <Route path="settings" element={<CustomerSettings />} />
    </>
  );

  const isStandaloneApp = window.location.port === '8081' || window.location.port === '8001' || navigator.userAgent.includes('ZyperGoCustomer');

  const routesContent = (
    <Routes>
      {/* Customer Login & Welcome Routes */}
      <Route path="/customer/splash" element={
        <PublicRoute requiredRole="Customer">
          <LoginScreen role="Customer" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/splash" element={
        <PublicRoute requiredRole="Customer">
          <LoginScreen role="Customer" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/customer" element={
        <PublicRoute requiredRole="Customer">
          <LoginScreen role="Customer" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/" element={
        <PublicRoute requiredRole="Customer">
          <LoginScreen role="Customer" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />

      {/* Customer Login & Signup Routes */}
      <Route path="/customer/login" element={
        <PublicRoute requiredRole="Customer">
          <LoginScreen role="Customer" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/login" element={
        <PublicRoute requiredRole="Customer">
          <LoginScreen role="Customer" hideSwitchRole={true} onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />

      <Route path="/customer/signup" element={
        <PublicRoute requiredRole="Customer">
          <SignupScreen role="Customer" onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />
      <Route path="/signup" element={
        <PublicRoute requiredRole="Customer">
          <SignupScreen role="Customer" onLoginSuccess={handleLoginSuccess} />
        </PublicRoute>
      } />

      {/* Protected Customer Routes */}
      <Route path="/customer/*" element={
        <ProtectedRoute requiredRole="Customer">
          <CustomerLayout />
        </ProtectedRoute>
      }>
        {customerChildRoutes}
      </Route>

      <Route element={
        <ProtectedRoute requiredRole="Customer">
          <CustomerLayout />
        </ProtectedRoute>
      }>
        {customerChildRoutes}
      </Route>
      
      {/* Fallback */}
      <Route path="*" element={<Navigate to={isAuthenticated ? (window.location.pathname.startsWith('/customer') ? "/customer/dashboard" : "/dashboard") : (window.location.pathname.startsWith('/customer') ? "/customer" : "/")} replace />} />
    </Routes>
  );

  if (isStandaloneApp) {
    return (
      <MobileDeviceFrame appName="ZyperGo Customer App">
        <StoryAdsOverlay onBlockingChange={setAdsBlocking} />
        {!adsBlocking && routesContent}
      </MobileDeviceFrame>
    );
  }

  return (
    <>
      <StoryAdsOverlay onBlockingChange={setAdsBlocking} />
      {!adsBlocking && routesContent}
    </>
  );
}
