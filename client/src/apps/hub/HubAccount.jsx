import React from 'react';
import { User, MapPin } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';

export default function HubAccount() {
  const { user, selectedHub, setSelectedHub, hubs } = useOutletContext();

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-in fade-in duration-300 md:hidden">
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col items-center text-center relative overflow-hidden group">
        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#006D77] to-[#83C5BE] flex items-center justify-center text-xl font-bold text-white shadow-sm border-2 border-white mb-3">
          {user?.name?.substring(0, 2).toUpperCase() || 'U'}
        </div>
        <h2 className="text-lg font-bold text-slate-900 tracking-tight">{user?.name || 'User'}</h2>
        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider bg-slate-100 px-3 py-1 rounded-full mt-1.5 inline-block">{user?.role || 'Role'}</p>
        
        {hubs.length > 0 && (
          <div className="mt-5 w-full">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block text-left">Active Hub</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <MapPin size={15} className="text-[#006D77]" />
              </div>
              {hubs.length === 1 ? (
                <div className="w-full bg-slate-50 text-slate-800 text-sm font-semibold pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 text-left">
                  {hubs[0].name}
                </div>
              ) : (
                <>
                  <select
                    value={selectedHub?._id || ''}
                    onChange={(e) => setSelectedHub(hubs.find(h => h._id === e.target.value))}
                    className="w-full bg-slate-50 text-slate-800 text-sm font-semibold pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 outline-none focus:border-[#006D77] appearance-none transition-all"
                  >
                    {hubs.map(h => <option key={h._id} value={h._id}>{h.name}</option>)}
                  </select>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
