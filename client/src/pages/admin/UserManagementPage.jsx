import React, { useState, useEffect } from 'react';
import {
  Users, Search, RefreshCcw, Phone, Mail, Calendar, Package,
  Eye, X, CheckCircle, Ban, MapPin, ShieldCheck, Trash2
} from 'lucide-react';
import api from '../../api';

const ROLE_TABS = [
  { key: 'Customer', label: 'Customers' },
  { key: 'all', label: 'All Users' },
  { key: 'HubManager', label: 'Hub Managers' },
  { key: 'Rider', label: 'Captains' }
];

export default function UserManagementPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('Customer');
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const fetchUsers = async (role = roleFilter) => {
    setLoading(true);
    try {
      const res = await api.get(`/admin/users?role=${role}`);
      setUsers(res.data?.data || []);
    } catch (err) {
      console.error('Failed to fetch users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers(roleFilter);
  }, [roleFilter]);

  const handleToggleStatus = async (user) => {
    setTogglingId(user._id);
    try {
      const res = await api.put(`/admin/users/${user._id}/toggle-status`);
      const nextActive = res.data?.data?.isActive;
      setUsers(prev => prev.map(u => u._id === user._id ? { ...u, isActive: nextActive } : u));
      if (selectedUser?._id === user._id) {
        setSelectedUser(prev => ({ ...prev, isActive: nextActive }));
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update user status');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteUser = async (user) => {
    const label = user.name || user.phone || user.email || 'this user';
    if (!window.confirm(`Are you sure you want to permanently delete "${label}"? This action cannot be undone.`)) {
      return;
    }
    setDeletingId(user._id);
    try {
      await api.delete(`/admin/users/${user._id}`);
      setUsers(prev => prev.filter(u => u._id !== user._id));
      if (selectedUser?._id === user._id) {
        setSelectedUser(null);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete user');
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = users.filter(u => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      u.name?.toLowerCase().includes(q) ||
      u.phone?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q)
    );
  });

  const activeCount = users.filter(u => u.isActive !== false).length;
  const totalBookings = users.reduce((sum, u) => sum + (u.bookingCount || 0), 0);

  return (
    <div className="space-y-4 max-w-6xl mx-auto animate-in fade-in duration-300">
      {/* Header */}
      <div className="bg-white px-5 py-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Users size={18} className="text-[#006D77]" /> User Management
          </h1>
          <p className="text-slate-500 text-xs mt-0.5 font-medium">
            View all registered user login details, contact info, and booking activity.
          </p>
        </div>
        <button
          onClick={() => fetchUsers(roleFilter)}
          className="flex items-center gap-1.5 text-[#006D77] font-bold text-xs bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-lg hover:bg-slate-100 transition-all self-start sm:self-auto"
        >
          <RefreshCcw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {/* Compact Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Listed</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{users.length}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Active Accounts</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{activeCount}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Bookings</div>
          <div className="text-2xl font-bold text-[#006D77] mt-1">{totalBookings}</div>
        </div>
      </div>

      {/* Filters + Search */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {ROLE_TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setRoleFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                roleFilter === tab.key
                  ? 'bg-[#006D77] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, email..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium outline-none focus:border-[#006D77]"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Mobile & Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Orders / Spend</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400 font-medium">Loading users...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400 font-medium">No users found</td>
                </tr>
              ) : (
                filtered.map(u => (
                  <tr key={u._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#006D77]/10 text-[#006D77] font-bold text-xs flex items-center justify-center shrink-0">
                          {u.name?.substring(0, 2).toUpperCase() || 'U'}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">{u.name || 'Unnamed'}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{u._id.slice(-6).toUpperCase()}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                        <Phone size={12} className="text-slate-400" /> {u.phone || '—'}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                        <Mail size={12} className="text-slate-400" /> {u.email || 'Not provided'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[10px] uppercase tracking-wider">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-800">{u.bookingCount || 0} orders</div>
                      <div className="text-[11px] text-slate-500">₹{(u.totalSpent || 0).toLocaleString()}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        u.isActive !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {u.isActive !== false ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setSelectedUser(u)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                          title="View Details"
                        >
                          <Eye size={14} />
                        </button>
                        {u.role !== 'SuperAdmin' && (
                          <>
                            <button
                              onClick={() => handleToggleStatus(u)}
                              disabled={togglingId === u._id || deletingId === u._id}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                u.isActive !== false
                                  ? 'bg-red-50 hover:bg-red-100 text-red-600'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-600'
                              }`}
                              title={u.isActive !== false ? 'Deactivate User' : 'Activate User'}
                            >
                              {u.isActive !== false ? <Ban size={14} /> : <CheckCircle size={14} />}
                            </button>
                            <button
                              onClick={() => handleDeleteUser(u)}
                              disabled={deletingId === u._id || togglingId === u._id}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer disabled:opacity-50"
                              title="Delete User"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Detail Modal */}
      {selectedUser && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#006D77] text-white font-bold text-sm flex items-center justify-center">
                  {selectedUser.name?.substring(0, 2).toUpperCase() || 'U'}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{selectedUser.name}</h3>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">{selectedUser.role}</p>
                </div>
              </div>
              <button onClick={() => setSelectedUser(null)} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg">
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Mobile Number</div>
                  <div className="font-bold text-slate-900 mt-1 flex items-center gap-1.5"><Phone size={12} /> {selectedUser.phone || '—'}</div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Email Address</div>
                  <div className="font-bold text-slate-900 mt-1 flex items-center gap-1.5 break-all"><Mail size={12} /> {selectedUser.email || 'Not provided'}</div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Total Orders</div>
                  <div className="font-bold text-slate-900 mt-1 flex items-center gap-1.5"><Package size={12} /> {selectedUser.bookingCount || 0} (₹{(selectedUser.totalSpent || 0).toLocaleString()})</div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Joined On</div>
                  <div className="font-bold text-slate-900 mt-1 flex items-center gap-1.5">
                    <Calendar size={12} />
                    {selectedUser.createdAt ? new Date(selectedUser.createdAt).toLocaleString('en-IN') : '—'}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={15} className="text-[#006D77]" />
                  <span className="font-bold text-slate-700">Account Status:</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    selectedUser.isActive !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {selectedUser.isActive !== false ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">Lang: {selectedUser.preferredLanguage || 'EN'}</span>
              </div>

              {selectedUser.savedAddresses?.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Saved Addresses ({selectedUser.savedAddresses.length})</div>
                  <div className="space-y-2">
                    {selectedUser.savedAddresses.map((addr, i) => (
                      <div key={i} className="bg-slate-50 p-3 rounded-xl border border-slate-200/70 flex items-start gap-2">
                        <MapPin size={14} className="text-[#006D77] shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold text-slate-800">{addr.type || 'Address'} {addr.isDefault ? '(Default)' : ''}</div>
                          <div className="text-slate-600 mt-0.5">{[addr.addressLine1, addr.addressLine2, addr.city, addr.state, addr.pincode].filter(Boolean).join(', ')}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
