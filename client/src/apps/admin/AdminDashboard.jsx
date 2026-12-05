import React, { useState, useEffect } from 'react';
import { Package, Truck, AlertCircle, IndianRupee, TrendingUp, TrendingDown, ArrowRight, RefreshCcw, Map as MapIcon, Users, Network, XCircle, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../api';

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalBookings: 0,
    todaysBookings: 0,
    inTransit: 0,
    pendingPickups: 0,
    delivered: 0,
    failed: 0,
    returns: 0,
    exceptions: 0,
    revenue: 0,
    cashCollection: 0,
    hubWiseParcels: [],
    alerts: {
      delayedRoutes: 0,
      highRisk: 0,
      unscanned: 0,
      partnerExceptions: 0,
      complaints: 0
    }
  });
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/dashboard-stats');
      if (res.data && res.data.success) {
        setStats(res.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, []);

  const topKpis = [
    { title: 'Total Bookings', value: stats.totalBookings, subtitle: `${stats.todaysBookings} Today`, icon: <Package size={24}/>, color: 'bg-blue-100 text-blue-700' },
    { title: 'In Transit (Live)', value: stats.inTransit, subtitle: 'Currently on road', icon: <Truck size={24}/>, color: 'bg-indigo-100 text-indigo-700' },
    { title: 'Pending Pickups', value: stats.pendingPickups, subtitle: 'Waiting for assignment', icon: <RefreshCcw size={24}/>, color: 'bg-amber-100 text-amber-700' },
    { title: 'Delivered', value: stats.delivered, subtitle: 'Total successful', icon: <CheckCircle size={24}/>, color: 'bg-emerald-100 text-emerald-700' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="bg-white/50 backdrop-blur-xl p-6 rounded-[2rem] border border-white/60 shadow-[0_8px_30px_rgba(0,0,0,0.04)] flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Control Tower</h1>
          <p className="text-slate-500 text-sm mt-1 font-bold">Live snapshot of the ZyperGo logistics network.</p>
        </div>
        <button onClick={fetchStats} className="flex items-center gap-2 text-[#006D77] font-bold text-sm bg-white/60 backdrop-blur-sm border border-white/80 px-5 py-2.5 rounded-xl shadow-sm hover:bg-white transition-all">
          <RefreshCcw size={16} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
        {topKpis.map((kpi, idx) => (
          <div key={idx} className="bg-white/60 backdrop-blur-md rounded-2xl md:rounded-3xl p-4 md:p-6 border border-white/80 shadow-[0_4px_15px_-5px_rgba(0,0,0,0.05)] hover:bg-white/80 transition-all group">
            <div className="flex justify-between items-start mb-2 md:mb-4">
              <div className={`p-2 md:p-3 rounded-xl md:rounded-2xl shadow-sm transition-transform group-hover:scale-110 group-hover:shadow-md ${kpi.color}`}>
                {React.cloneElement(kpi.icon, { className: "w-5 h-5 md:w-6 md:h-6" })}
              </div>
            </div>
            <h3 className="text-slate-500 text-[8px] md:text-[10px] font-black uppercase tracking-widest">{kpi.title}</h3>
            <div className="flex flex-col xl:flex-row xl:items-end gap-0.5 md:gap-3 mt-1 md:mt-2">
              <p className="text-2xl md:text-4xl font-black text-slate-900 tracking-tighter">{kpi.value}</p>
              <p className="text-[7px] md:text-[10px] font-bold text-slate-500 mb-0.5 md:mb-1.5 uppercase tracking-wider">{kpi.subtitle}</p>
            </div>
          </div>
        ))}
      </div>
      
      {/* Middle Section: Financials & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Financial Overview */}
        <div className="bg-gradient-to-br from-[#006D77] to-[#004a51] rounded-[2rem] shadow-[0_8px_30px_-6px_rgba(0,109,119,0.5)] border border-white/10 p-8 text-white flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 rounded-full blur-3xl -mr-16 -mt-16 transition-transform group-hover:scale-125"></div>
          <div className="relative z-10">
            <h3 className="font-black text-white/90 text-[10px] uppercase tracking-widest mb-6">Financial Overview</h3>
            <div className="space-y-6">
              <div>
                <p className="text-xs font-bold text-white/70 mb-1">Total Revenue</p>
                <p className="text-4xl font-black tracking-tighter flex items-center"><IndianRupee size={28} className="mr-1 opacity-80"/> {stats.revenue.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-white/70 mb-1">Cash Collection (COD)</p>
                <p className="text-2xl font-black flex items-center text-[#FFB703]"><IndianRupee size={20} className="mr-1 opacity-80"/> {stats.cashCollection.toLocaleString()}</p>
              </div>
            </div>
          </div>
          <div className="mt-8 relative z-10">
            <Link to="/finance" className="block text-center bg-white/20 hover:bg-white/30 backdrop-blur-sm font-black py-3 rounded-2xl transition-all text-sm shadow-sm">
              View Detailed Financials
            </Link>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="lg:col-span-2 bg-white/50 backdrop-blur-xl rounded-[2rem] shadow-[0_8px_30px_rgba(0,0,0,0.04)] border border-white/60 p-8">
          <h3 className="font-black text-slate-900 text-lg mb-6 tracking-tight">Quick Actions</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Link to="/bookings" className="bg-gradient-to-br from-[#006D77] to-[#00585f] hover:from-[#00585f] hover:to-[#004a51] text-white p-4 rounded-2xl text-xs font-black shadow-md hover:shadow-lg transition-all flex flex-col items-center justify-center gap-3 text-center h-28 cursor-pointer group">
              <Package size={24} className="group-hover:scale-110 transition-transform" /> Manual Booking
            </Link>
            <Link to="/rider-management" className="bg-white/60 backdrop-blur-sm hover:bg-white text-[#006D77] p-4 rounded-2xl text-xs font-black shadow-sm transition-all border border-white/80 flex flex-col items-center justify-center gap-3 text-center h-28 cursor-pointer group">
              <div className="w-10 h-10 rounded-full bg-[#006D77]/10 flex items-center justify-center group-hover:bg-[#006D77]/20 transition-colors"><Users size={20} /></div> Assign Rider
            </Link>
            <Link to="/hubs" className="bg-white/60 backdrop-blur-sm hover:bg-white text-[#006D77] p-4 rounded-2xl text-xs font-black shadow-sm transition-all border border-white/80 flex flex-col items-center justify-center gap-3 text-center h-28 cursor-pointer group">
              <div className="w-10 h-10 rounded-full bg-[#006D77]/10 flex items-center justify-center group-hover:bg-[#006D77]/20 transition-colors"><Network size={20} /></div> Assign Partner
            </Link>
            <Link to="/scanning" className="bg-white/60 backdrop-blur-sm hover:bg-white text-indigo-600 p-4 rounded-2xl text-xs font-black shadow-sm transition-all border border-white/80 flex flex-col items-center justify-center gap-3 text-center h-28 cursor-pointer group">
              <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center group-hover:bg-indigo-200 transition-colors"><Truck size={20} /></div> Create Manifest
            </Link>
            <Link to="/finance" className="bg-white/60 backdrop-blur-sm hover:bg-white text-emerald-600 p-4 rounded-2xl text-xs font-black shadow-sm transition-all border border-white/80 flex flex-col items-center justify-center gap-3 text-center h-28 cursor-pointer group">
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center group-hover:bg-emerald-200 transition-colors"><IndianRupee size={20} /></div> Process Refund
            </Link>
            <Link to="/support" className="bg-red-50/80 backdrop-blur-sm hover:bg-red-100/80 text-red-600 p-4 rounded-2xl text-xs font-black shadow-sm transition-all border border-red-100 flex flex-col items-center justify-center gap-3 text-center h-28 cursor-pointer group">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center group-hover:bg-red-200 transition-colors"><AlertCircle size={20} /></div> Raise Escalation
            </Link>
          </div>
        </div>

      </div>

      {/* Bottom Section: Alerts */}
      <div className="grid grid-cols-1 gap-6">
        {/* Alerts & Exceptions */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col h-full">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-slate-900 text-lg">Alerts & Exceptions</h3>
            <span className="bg-red-100 text-red-600 px-2 py-0.5 rounded text-xs font-black">{stats.exceptions} Total</span>
          </div>
          
          <div className="space-y-4 flex-1 overflow-y-auto pr-2 custom-scrollbar">
            
            <div className="p-3 bg-red-50 border border-red-100 rounded-lg flex items-start gap-3">
              <AlertCircle size={18} className="text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-red-900 text-sm">Delayed Routes</p>
                <p className="text-xs text-red-700 mt-1">{stats.alerts.delayedRoutes} routes are running behind ETA.</p>
              </div>
            </div>
            
            <div className="p-3 bg-amber-50 border border-amber-100 rounded-lg flex items-start gap-3">
              <AlertCircle size={18} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-amber-900 text-sm">High-Risk Shipments</p>
                <p className="text-xs text-amber-700 mt-1">{stats.alerts.highRisk} high-value parcels flagged.</p>
              </div>
            </div>

            <div className="p-3 bg-orange-50 border border-orange-100 rounded-lg flex items-start gap-3">
              <XCircle size={18} className="text-orange-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-orange-900 text-sm">Failed Deliveries</p>
                <p className="text-xs text-orange-700 mt-1">{stats.failed} attempts failed today. Action required.</p>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-start gap-3">
              <Package size={18} className="text-slate-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-slate-800 text-sm">Unscanned Shipments</p>
                <p className="text-xs text-slate-500 mt-1">{stats.alerts.unscanned} missed scans at sorting hubs.</p>
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* Operational Views */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h3 className="font-bold text-slate-900 text-lg mb-6">Operational Views</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Hub-wise */}
          <div className="border border-slate-100 p-4 rounded-xl">
            <h4 className="font-bold text-slate-700 text-sm mb-3 border-b border-slate-100 pb-2">Hub-wise Parcels</h4>
            {stats.hubWiseParcels.length > 0 ? (
              <div className="space-y-2">
                {stats.hubWiseParcels.map((hub, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="text-slate-500">{hub.hubName}</span>
                    <span className="font-bold text-slate-800">{hub.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">No hub data available.</p>
            )}
            <Link to="/hubs" className="text-xs text-[#006D77] font-bold mt-4 inline-block hover:underline">View All Hubs &rarr;</Link>
          </div>

          {/* City-wise Placeholder */}
          <div className="border border-slate-100 p-4 rounded-xl">
            <h4 className="font-bold text-slate-700 text-sm mb-3 border-b border-slate-100 pb-2">City-wise Volume</h4>
            <div className="space-y-2">
              <div className="flex justify-between text-sm"><span className="text-slate-500">Mumbai</span><span className="font-bold text-slate-800">42%</span></div>
              <div className="flex justify-between text-sm"><span className="text-slate-500">Delhi</span><span className="font-bold text-slate-800">28%</span></div>
              <div className="flex justify-between text-sm"><span className="text-slate-500">Bangalore</span><span className="font-bold text-slate-800">15%</span></div>
            </div>
          </div>

          {/* Partner-wise Placeholder */}
          <div className="border border-slate-100 p-4 rounded-xl">
            <h4 className="font-bold text-slate-700 text-sm mb-3 border-b border-slate-100 pb-2">Top Partners</h4>
            <div className="space-y-2">
              <div className="flex justify-between text-sm"><span className="text-slate-500">Shadowfax</span><span className="font-bold text-slate-800 text-green-600">98% SLA</span></div>
              <div className="flex justify-between text-sm"><span className="text-slate-500">Delhivery</span><span className="font-bold text-slate-800 text-green-600">95% SLA</span></div>
              <div className="flex justify-between text-sm"><span className="text-slate-500">Local Fleet A</span><span className="font-bold text-slate-800 text-amber-500">82% SLA</span></div>
            </div>
          </div>

          {/* Returns & Failed */}
          <div className="border border-slate-100 p-4 rounded-xl bg-slate-50">
            <h4 className="font-bold text-slate-700 text-sm mb-3 border-b border-slate-200 pb-2">Fulfillment Health</h4>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1"><span className="text-slate-500">Returns</span><span className="font-bold text-red-600">{stats.returns}</span></div>
                <div className="w-full bg-slate-200 rounded-full h-1.5"><div className="bg-red-500 h-1.5 rounded-full" style={{width: '5%'}}></div></div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1"><span className="text-slate-500">Failed</span><span className="font-bold text-orange-600">{stats.failed}</span></div>
                <div className="w-full bg-slate-200 rounded-full h-1.5"><div className="bg-orange-400 h-1.5 rounded-full" style={{width: '8%'}}></div></div>
              </div>
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}
