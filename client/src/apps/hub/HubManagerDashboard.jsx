import React, { useState, useEffect } from 'react';
import {
  Scan, Activity, LayoutDashboard, LogOut,
  User, Bell, PlusCircle, Menu, X, MapPin, Truck
} from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import api from '../../api';

const NAV_ITEMS = [
  { id: 'dashboard', path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { id: 'book', path: '/dashboard/book', label: 'Book Parcel', icon: PlusCircle },
  { id: 'scan', path: '/dashboard/scan', label: 'Scan Desk', icon: Scan },
  { id: 'dispatch', path: '/dashboard/dispatch', label: 'Pending to Dest Hub', icon: Truck },
  { id: 'records', path: '/dashboard/records', label: 'Records', icon: Activity },
  { id: 'account', path: '/dashboard/account', label: 'Account & Location', icon: User },
];

export default function HubManagerDashboard({ onLogout }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('zypergo_user');
      return saved ? JSON.parse(saved) : { name: 'Hub Manager', role: 'HubManager', phone: '' };
    } catch { return { name: 'Hub Manager', role: 'HubManager', phone: '' }; }
  });
  const [hubs, setHubs] = useState(() => {
    try {
      const raw = localStorage.getItem('zypergo_cache_hubs');
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  });
  const [selectedHub, setSelectedHub] = useState(() => {
    try {
      const raw = localStorage.getItem('zypergo_cache_hub_selected');
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  });
  const [unscannedAlerts, setUnscannedAlerts] = useState([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const saved = localStorage.getItem('zypergo_user');
    if (saved) setUser(JSON.parse(saved));
    fetchHubs();
  }, []);

  useEffect(() => {
    if (selectedHub?._id) {
      try { localStorage.setItem('zypergo_cache_hub_selected', JSON.stringify(selectedHub)); } catch {}
      fetchUnscannedAlerts(selectedHub._id);
    } else {
      setUnscannedAlerts([]);
    }
  }, [selectedHub?._id]);

  const fetchHubs = async () => {
    try {
      const r = await api.get('/hub');
      const hubList = r.data.data || [];
      setHubs(hubList);
      try { localStorage.setItem('zypergo_cache_hubs', JSON.stringify(hubList)); } catch {}
      if (hubList.length > 0) {
        setSelectedHub(prev => {
          const match = prev?._id ? hubList.find(h => String(h._id) === String(prev._id)) : null;
          return match || hubList[0];
        });
      }
    } catch {}
  };

  const fetchUnscannedAlerts = async (hubId = selectedHub?._id) => {
    if (!hubId) {
      setUnscannedAlerts([]);
      return;
    }
    try {
      const r = await api.get(`/scan/alerts/unscanned?hubId=${hubId}`);
      setUnscannedAlerts(r.data.data || []);
    } catch {}
  };

  const handleLogout = () => {
    setMobileMenuOpen(false);
    if (onLogout) {
      onLogout();
    } else {
      localStorage.removeItem('zypergo_token');
      localStorage.removeItem('zypergo_user');
      const loginPath = window.location.pathname.startsWith('/hub') ? '/hub/login' : '/login';
      navigate(loginPath, { replace: true });
      window.location.replace(loginPath);
    }
  };

  const SidebarContent = ({ isMobile = false }) => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90">
      {/* Brand */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-2.5">
          <img src="/images/logo.png" alt="ZyperGo Logo" className="h-7 object-contain" />
          <span className="text-[10px] font-extrabold tracking-wider uppercase px-2 py-0.5 rounded-md bg-[#006D77]/10 text-[#006D77]">
            Hub
          </span>
        </div>
        {isMobile && (
          <button onClick={() => setMobileMenuOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg">
            <X size={18} />
          </button>
        )}
      </div>

      {/* Manager Profile Card */}
      <div className="px-4 py-3.5 border-b border-slate-100">
        <div className="flex items-center gap-3 bg-slate-50 rounded-xl p-2.5 border border-slate-200/70">
          <div className="w-9 h-9 rounded-full bg-[#006D77] flex items-center justify-center text-white text-xs font-bold shrink-0">
            {user?.name?.substring(0, 2).toUpperCase() || 'HM'}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 truncate">{user?.name || 'Hub Manager'}</div>
            <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider truncate">{user?.role || 'HubManager'}</div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        <div className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Hub Operations
        </div>
        {NAV_ITEMS.filter(item => !item.mobileOnly || isMobile).map((item) => (
          <NavLink
            key={item.id}
            to={item.path}
            end={item.end}
            onClick={() => isMobile && setMobileMenuOpen(false)}
            className={({ isActive }) => `
              flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all
              ${isActive
                ? 'bg-[#006D77] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}
            `}
          >
            <item.icon size={17} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </div>

      {/* Footer / Logout */}
      <div className="p-3 border-t border-slate-100">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold text-red-600 hover:bg-red-50 active:bg-red-100 transition-colors cursor-pointer"
        >
          <LogOut size={17} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 font-sans flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:block w-60 shrink-0 sticky top-0 h-screen z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] h-full z-10 shadow-xl">
            <SidebarContent isMobile />
          </aside>
        </div>
      )}

      {/* Right Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-14 bg-white border-b border-slate-200/90 px-4 md:px-6 flex items-center justify-between sticky top-0 z-20 shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-1 text-slate-600 hover:bg-slate-100 rounded-lg"
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div className="flex items-center gap-2 md:hidden">
              <img src="/images/logo.png" alt="ZyperGo" className="h-7 object-contain" />
            </div>
            <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-slate-500">
              <MapPin size={14} className="text-[#006D77]" />
              <span>Active Hub:</span>
            </div>
            {hubs.length > 0 && (
              <select
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-[#006D77] cursor-pointer max-w-[180px] sm:max-w-xs truncate"
                value={selectedHub?._id || ''}
                onChange={(e) => setSelectedHub(hubs.find(h => h._id === e.target.value))}
              >
                {hubs.map(h => <option key={h._id} value={h._id}>{h.name}</option>)}
              </select>
            )}
          </div>

          <div className="flex items-center gap-3">
            {unscannedAlerts.length > 0 && (
              <button
                onClick={() => navigate('/dashboard/scan')}
                className="relative p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                title="Unscanned Parcel Alerts"
              >
                <Bell size={18} className="text-[#006D77]" />
                <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 rounded-full text-[9px] font-bold text-white flex items-center justify-center">
                  {unscannedAlerts.length}
                </span>
              </button>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-3 sm:p-4 md:p-6 overflow-x-hidden max-w-full min-w-0">
          <Outlet context={{ user, selectedHub, setSelectedHub, hubs, setHubs, fetchUnscannedAlerts, unscannedAlerts }} />
        </main>
      </div>
    </div>
  );
}
