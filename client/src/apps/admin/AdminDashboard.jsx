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
    <div className="space-y-4 animate-in fade-in duration-300 max-w-6xl mx-auto">
      <div className="bg-white px-5 py-3.5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight">Control Tower</h1>
          <p className="text-slate-500 text-xs mt-0.5 font-medium">Live snapshot of the ZyperGo logistics network.</p>
        </div>
        <button onClick={fetchStats} className="flex items-center gap-1.5 text-[#006D77] font-bold text-xs bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-lg hover:bg-slate-100 transition-all">
          <RefreshCcw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {topKpis.map((kpi, idx) => (
          <div key={idx} className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs hover:border-slate-300 transition-all group">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">{kpi.title}</h3>
              <div className={`p-1.5 rounded-lg ${kpi.color}`}>
                {React.cloneElement(kpi.icon, { className: "w-4 h-4" })}
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-bold text-slate-900 tracking-tight">{kpi.value}</p>
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">{kpi.subtitle}</p>
            </div>
          </div>
        ))}
      </div>
      
      {/* Middle Section: Financials & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Financial Overview */}
        <div className="bg-gradient-to-br from-[#006D77] to-[#004a51] rounded-xl shadow-sm p-5 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="relative z-10">
            <h3 className="font-bold text-white/80 text-[10px] uppercase tracking-wider mb-3">Financial Overview</h3>
            <div className="space-y-3">
              <div>
                <p className="text-[11px] font-medium text-white/70">Total Revenue</p>
                <p className="text-2xl font-bold tracking-tight flex items-center mt-0.5"><IndianRupee size={20} className="mr-0.5 opacity-80"/> {stats.revenue.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-white/70">Cash Collection (COD)</p>
                <p className="text-lg font-bold flex items-center text-[#FFB703] mt-0.5"><IndianRupee size={15} className="mr-0.5 opacity-80"/> {stats.cashCollection.toLocaleString()}</p>
              </div>
            </div>
          </div>
          <div className="mt-4 relative z-10">
            <Link to="/finance" className="block text-center bg-white/15 hover:bg-white/25 font-bold py-2 rounded-lg transition-all text-xs">
              View Detailed Financials
            </Link>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-xs border border-slate-200/80 p-4">
          <h3 className="font-bold text-slate-900 text-sm mb-3 tracking-tight">Quick Actions</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Link to="/bookings" className="bg-gradient-to-br from-[#006D77] to-[#00585f] hover:from-[#00585f] hover:to-[#004a51] text-white p-3 rounded-xl text-xs font-bold shadow-xs transition-all flex flex-col items-center justify-center gap-2 text-center h-20 cursor-pointer group">
              <Package size={18} className="group-hover:scale-110 transition-transform" /> Manual Booking
            </Link>
            <Link to="/rider-management" className="bg-slate-50 hover:bg-slate-100 text-[#006D77] p-3 rounded-xl text-xs font-bold transition-all border border-slate-200/80 flex flex-col items-center justify-center gap-2 text-center h-20 cursor-pointer group">
              <div className="w-8 h-8 rounded-full bg-[#006D77]/10 flex items-center justify-center"><Users size={16} /></div> Assign Rider
            </Link>
            <Link to="/hubs" className="bg-slate-50 hover:bg-slate-100 text-[#006D77] p-3 rounded-xl text-xs font-bold transition-all border border-slate-200/80 flex flex-col items-center justify-center gap-2 text-center h-20 cursor-pointer group">
              <div className="w-8 h-8 rounded-full bg-[#006D77]/10 flex items-center justify-center"><Network size={16} /></div> Assign Partner
            </Link>
            <Link to="/scanning" className="bg-slate-50 hover:bg-slate-100 text-indigo-600 p-3 rounded-xl text-xs font-bold transition-all border border-slate-200/80 flex flex-col items-center justify-center gap-2 text-center h-20 cursor-pointer group">
              <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center"><Truck size={16} /></div> Create Manifest
            </Link>
            <Link to="/finance" className="bg-slate-50 hover:bg-slate-100 text-emerald-600 p-3 rounded-xl text-xs font-bold transition-all border border-slate-200/80 flex flex-col items-center justify-center gap-2 text-center h-20 cursor-pointer group">
              <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center"><IndianRupee size={16} /></div> Process Refund
            </Link>
            <Link to="/support" className="bg-red-50/70 hover:bg-red-100/70 text-red-600 p-3 rounded-xl text-xs font-bold transition-all border border-red-100 flex flex-col items-center justify-center gap-2 text-center h-20 cursor-pointer group">
              <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center"><AlertCircle size={16} /></div> Raise Escalation
            </Link>
          </div>
        </div>

      </div>

      {/* Bottom Section: Alerts */}
      <div className="grid grid-cols-1 gap-4">
        {/* Alerts & Exceptions */}
        <div className="bg-white rounded-xl shadow-xs border border-slate-200/80 p-4 flex flex-col">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-bold text-slate-900 text-sm">Alerts & Exceptions</h3>
            <span className="bg-red-100 text-red-600 px-2 py-0.5 rounded text-[11px] font-bold">{stats.exceptions} Total</span>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3 bg-red-50 border border-red-100 rounded-lg flex items-start gap-2.5">
              <AlertCircle size={16} className="text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-red-900 text-xs">Delayed Routes</p>
                <p className="text-[11px] text-red-700 mt-0.5">{stats.alerts.delayedRoutes} routes behind ETA.</p>
              </div>
            </div>
            
            <div className="p-3 bg-amber-50 border border-amber-100 rounded-lg flex items-start gap-2.5">
              <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-amber-900 text-xs">High-Risk Shipments</p>
                <p className="text-[11px] text-amber-700 mt-0.5">{stats.alerts.highRisk} high-value flagged.</p>
              </div>
            </div>

            <div className="p-3 bg-orange-50 border border-orange-100 rounded-lg flex items-start gap-2.5">
              <XCircle size={16} className="text-orange-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-orange-900 text-xs">Failed Deliveries</p>
                <p className="text-[11px] text-orange-700 mt-0.5">{stats.failed} failed today.</p>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-start gap-2.5">
              <Package size={16} className="text-slate-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-slate-800 text-xs">Unscanned Shipments</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{stats.alerts.unscanned} missed scans.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Operational Views */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200/80 p-4">
        <h3 className="font-bold text-slate-900 text-sm mb-3">Operational Views</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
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
