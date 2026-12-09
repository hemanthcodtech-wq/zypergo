import React, { useState, useEffect } from 'react';
import {
  Users, Plus, Edit2, Trash2, X, Upload, Loader2, RefreshCcw
} from 'lucide-react';
import api from '../../api';

export default function TeamManagementPage() {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [form, setForm] = useState({ name: '', title: '', photoUrl: '/images/team_portrait.png', order: 0, isActive: true });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchMembers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/team/admin');
      setMembers(res.data?.data || []);
    } catch (err) {
      console.error('Failed to load team:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, []);

  const openAdd = () => {
    setEditingMember(null);
    setForm({ name: '', title: '', photoUrl: '/images/team_portrait.png', order: members.length + 1, isActive: true });
    setModalOpen(true);
  };

  const openEdit = (m) => {
    setEditingMember(m);
    setForm({
      name: m.name || '',
      title: m.title || '',
      photoUrl: m.photoUrl || '/images/team_portrait.png',
      order: m.order || 0,
      isActive: m.isActive !== false
    });
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/upload', fd);
      if (res.data?.success && res.data?.url) {
        setForm(prev => ({ ...prev, photoUrl: res.data.url }));
      }
    } catch {
      alert('Failed to upload photo. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.title.trim()) return;
    setSaving(true);
    try {
      if (editingMember) {
        await api.put(`/team/${editingMember._id}`, form);
      } else {
        await api.post('/team', form);
      }
      setModalOpen(false);
      fetchMembers();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to save team member');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m) => {
    if (!window.confirm(`Delete "${m.name}" from Leadership Team?`)) return;
    try {
      await api.delete(`/team/${m._id}`);
      fetchMembers();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete team member');
    }
  };

  return (
    <div className="space-y-4 max-w-6xl mx-auto animate-in fade-in duration-300">
      <div className="bg-white px-5 py-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Users size={18} className="text-[#006D77]" /> Leadership Team Management
          </h1>
          <p className="text-slate-500 text-xs mt-0.5 font-medium">
            Add, edit, or remove team members displayed on the public About page.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchMembers}
            className="flex items-center gap-1.5 text-slate-600 font-bold text-xs bg-slate-50 border border-slate-200 px-3 py-2 rounded-lg hover:bg-slate-100 transition-all"
          >
            <RefreshCcw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={openAdd}
            className="flex items-center gap-1.5 bg-[#006D77] hover:bg-[#00585f] text-white font-bold text-xs px-4 py-2 rounded-lg shadow-xs transition-all cursor-pointer"
          >
            <Plus size={15} /> Add New Member
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400 text-xs font-medium">
          Loading team members...
        </div>
      ) : members.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400 text-xs font-medium">
          No team members yet. Click &ldquo;Add New Member&rdquo; to create one.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {members.map((m) => (
            <div key={m._id} className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden relative">
                <img
                  src={m.photoUrl || '/images/team_portrait.png'}
                  alt={m.name}
                  className="w-full h-full object-cover"
                />
                {m.isActive === false && (
                  <span className="absolute top-2 right-2 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                    Hidden
                  </span>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">{m.name}</h3>
                  <p className="text-[10px] font-bold text-[#006D77] uppercase tracking-wider mt-0.5">{m.title}</p>
                </div>
                <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => openEdit(m)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                  >
                    <Edit2 size={13} /> Edit
                  </button>
                  <button
                    onClick={() => handleDelete(m)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs transition-colors cursor-pointer"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-900 text-base">
                {editingMember ? 'Edit Team Member' : 'Add New Team Member'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Sarah Jenkins"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-semibold outline-none focus:border-[#006D77]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Role / Designation *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={e => setForm(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Chief Executive Officer"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-semibold outline-none focus:border-[#006D77]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Photo</label>
                <div className="flex items-center gap-3">
                  <img
                    src={form.photoUrl || '/images/team_portrait.png'}
                    alt="Preview"
                    className="w-14 h-14 rounded-lg object-cover border border-slate-200 bg-slate-100 shrink-0"
                  />
                  <label className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 font-bold text-slate-600">
                    {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                    <span>{uploading ? 'Uploading...' : 'Upload Photo'}</span>
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1">Display Order</label>
                  <input
                    type="number"
                    value={form.order}
                    onChange={e => setForm(prev => ({ ...prev, order: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-semibold outline-none focus:border-[#006D77]"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={e => setForm(prev => ({ ...prev, isActive: e.target.checked }))}
                      className="w-4 h-4 accent-[#006D77]"
                    />
                    <span>Show on Website</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="px-5 py-2 rounded-lg bg-[#006D77] hover:bg-[#00585f] text-white font-bold disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingMember ? 'Save Changes' : 'Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
