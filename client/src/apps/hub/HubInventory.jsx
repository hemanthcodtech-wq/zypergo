import React, { useState, useEffect } from 'react';
import { Warehouse, RefreshCcw } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import api from '../../api';

export default function HubInventory() {
  const { selectedHub } = useOutletContext();
  const [inventory, setInventory] = useState(null);

  useEffect(() => {
    if (selectedHub) {
      fetchInventory(selectedHub._id);
    }
  }, [selectedHub]);

  const fetchInventory = async (hubId) => {
    try {
      const r = await api.get(`/hub/${hubId}/inventory`);
      setInventory(r.data.data);
    } catch {}
  };

  if (!selectedHub) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-slate-400 font-semibold text-sm mt-4">
        No hub selected. Please select a hub from the header.
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-300 max-w-6xl mx-auto">
      <div className="flex items-center justify-between bg-white px-5 py-4 rounded-xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">Hub Inventory</h2>
          <p className="text-xs font-medium text-slate-500">Live parcel status</p>
        </div>
        <button onClick={() => fetchInventory(selectedHub._id)} className="w-9 h-9 bg-slate-50 hover:bg-slate-100 rounded-lg flex items-center justify-center text-slate-600 border border-slate-200 transition-all">
          <RefreshCcw size={16} />
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">{selectedHub.name}</h2>
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Hub • {selectedHub.address?.city}</p>
          </div>
          <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${selectedHub.isActive ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'}`}>
            {selectedHub.isActive ? 'Active' : 'Inactive'}
          </span>
        </div>
        <div className="flex justify-between text-xs font-semibold text-slate-500 mb-1.5">
          <span>{selectedHub.capacity?.currentParcels || 0} parcels</span>
          <span>/ {selectedHub.capacity?.maxCapacity || 0} max</span>
        </div>
        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${Math.min(100, ((selectedHub.capacity?.currentParcels || 0) / (selectedHub.capacity?.maxCapacity || 1)) * 100)}%`,
              background: '#006D77'
            }}
          />
        </div>
      </div>

      {inventory ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {(inventory.inventoryStatus || []).map(item => (
            <div key={item._id} className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs hover:border-slate-300 transition-colors flex flex-col items-center justify-center">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 text-center">{item._id}</div>
              <div className="text-2xl font-bold text-[#006D77] tracking-tight">{item.count}</div>
            </div>
          ))}
          {(inventory.inventoryStatus || []).length === 0 && (
            <div className="col-span-2 md:col-span-3 text-center text-slate-400 font-medium text-xs py-6 bg-white rounded-xl border border-slate-200/80">No parcels in hub inventory</div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200/80 p-6 text-center text-slate-400">
          <button onClick={() => fetchInventory(selectedHub._id)} className="flex items-center gap-2 mx-auto text-[#006D77] font-bold text-xs bg-slate-50 border border-slate-200 px-4 py-2 rounded-lg hover:bg-slate-100 transition-all">
            <RefreshCcw size={14} /> Load Inventory Data
          </button>
        </div>
      )}
    </div>
  );
}
