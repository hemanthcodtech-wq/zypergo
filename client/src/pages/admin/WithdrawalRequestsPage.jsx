import React, { useState, useEffect, useRef } from 'react';
import { Banknote, CheckCircle2, XCircle, Upload, ExternalLink, Building2, User, Phone, Clock, X, Loader2 } from 'lucide-react';
import api from '../../api';
import { getImageUrl } from '../../utils/imageUrl';

export default function WithdrawalRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('Pending');
  const [activeRequest, setActiveRequest] = useState(null);
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const proofInputRef = useRef(null);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/withdrawals');
      if (res.data?.success) {
        setRequests(res.data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch withdrawal requests:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleUploadProof = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/upload', fd);
      if (res.data?.success && res.data?.url) {
        setPaymentProofUrl(res.data.url);
      }
    } catch (err) {
      alert('Failed to upload payment proof image.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleApprove = async (e) => {
    e.preventDefault();
    if (!activeRequest) return;
    if (!paymentProofUrl) {
      alert('Please upload the bank transfer payment proof screenshot first.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.put(`/admin/withdrawals/${activeRequest._id}/approve`, {
        paymentProofUrl,
        transactionRef: transactionRef.trim(),
        adminNote: adminNote.trim()
      });
      if (res.data?.success) {
        setActiveRequest(null);
        setPaymentProofUrl('');
        setTransactionRef('');
        setAdminNote('');
        fetchRequests();
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to approve withdrawal request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (reqItem) => {
    const reason = window.prompt('Enter rejection reason:', 'Bank details mismatch or insufficient verification');
    if (reason === null) return;
    try {
      const res = await api.put(`/admin/withdrawals/${reqItem._id}/reject`, { adminNote: reason });
      if (res.data?.success) {
        fetchRequests();
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to reject withdrawal request.');
    }
  };

  const filtered = requests.filter((r) => filterStatus === 'All' || r.status === filterStatus);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Payment Withdrawal Requests</h1>
          <p className="text-slate-500 text-sm mt-1">
            Verify Captain bank details, transfer payout manually, upload payment proof, and debit wallet.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex gap-3 bg-slate-50">
          {['Pending', 'Approved', 'Rejected', 'All'].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilterStatus(tab)}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                filterStatus === tab
                  ? 'bg-[#006D77] text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="p-4">
          {loading ? (
            <div className="py-12 text-center text-slate-400 font-bold">Loading withdrawal requests...</div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-slate-400 font-bold">No {filterStatus.toLowerCase()} withdrawal requests found.</div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filtered.map((reqItem) => {
                const rider = reqItem.rider || {};
                const bank = reqItem.bankDetails || rider.riderDetails?.bankDetails || {};
                const walletBal = rider.riderDetails?.earnings?.walletBalance ?? 0;

                return (
                  <div key={reqItem._id} className="border border-slate-200 rounded-xl p-4 bg-white shadow-xs space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-black text-slate-900 text-base flex items-center gap-1.5">
                          <User size={15} className="text-[#006D77]" />
                          {rider.name || 'Captain'}
                        </h3>
                        <p className="text-xs text-slate-500 font-medium flex items-center gap-1 mt-0.5">
                          <Phone size={12} /> {rider.phone || 'N/A'} • Wallet Balance: <b className="text-slate-800">₹{walletBal.toLocaleString()}</b>
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-black text-slate-900">₹{Number(reqItem.amount).toLocaleString()}</p>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          reqItem.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-700'
                            : reqItem.status === 'Rejected'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}>
                          {reqItem.status}
                        </span>
                      </div>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1">
                      <p className="font-black text-slate-700 uppercase tracking-wider text-[10px] flex items-center gap-1 mb-1">
                        <Building2 size={12} className="text-[#006D77]" /> Bank Transfer Details
                      </p>
                      <p><span className="text-slate-400 font-bold">Holder:</span> <b className="text-slate-800">{bank.accountHolderName || 'N/A'}</b></p>
                      <p><span className="text-slate-400 font-bold">Bank:</span> <b className="text-slate-800">{bank.bankName || 'N/A'}</b></p>
                      <p><span className="text-slate-400 font-bold">Account No:</span> <b className="text-slate-900 tracking-wider">{bank.accountNumber || 'N/A'}</b></p>
                      <p><span className="text-slate-400 font-bold">IFSC:</span> <b className="text-slate-900 uppercase">{bank.ifscCode || 'N/A'}</b></p>
                      {bank.upiId && (
                        <p><span className="text-slate-400 font-bold">UPI ID:</span> <b className="text-slate-800">{bank.upiId}</b></p>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
                      <span className="flex items-center gap-1">
                        <Clock size={12} /> Requested: {new Date(reqItem.createdAt).toLocaleString()}
                      </span>
                      {reqItem.transactionRef && (
                        <span className="font-bold text-slate-600">Ref: {reqItem.transactionRef}</span>
                      )}
                    </div>

                    {reqItem.status === 'Pending' && (
                      <div className="pt-2 border-t border-slate-100 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveRequest(reqItem);
                            setPaymentProofUrl('');
                            setTransactionRef('');
                            setAdminNote('');
                          }}
                          className="flex-1 bg-[#006D77] hover:bg-[#00585f] text-white font-black text-xs py-2.5 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 size={15} /> Pay &amp; Upload Proof
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(reqItem)}
                          className="px-4 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-black text-xs py-2.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <XCircle size={15} /> Reject
                        </button>
                      </div>
                    )}

                    {reqItem.status === 'Approved' && reqItem.paymentProofUrl && (
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-xs font-bold text-emerald-700">Paid &amp; Wallet Debited</span>
                        <a
                          href={getImageUrl(reqItem.paymentProofUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-black text-[#006D77] hover:underline"
                        >
                          <ExternalLink size={13} /> View Payment Proof
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Upload Payment Proof & Approve Modal */}
      {activeRequest && (
        <div className="fixed inset-0 bg-slate-900/60 z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95">
            <div className="flex justify-between items-center p-5 border-b border-slate-100">
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <Banknote size={20} className="text-[#006D77]" />
                Approve Payout (₹{activeRequest.amount})
              </h2>
              <button onClick={() => setActiveRequest(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleApprove} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">
                  Payment Proof Screenshot / Receipt (Required)
                </label>
                {paymentProofUrl && (
                  <div className="mb-2 rounded-xl overflow-hidden border border-slate-200 max-h-40 flex items-center justify-center bg-slate-50">
                    <img src={getImageUrl(paymentProofUrl)} alt="Payment Proof" className="max-h-40 object-contain" />
                  </div>
                )}
                <input
                  type="file"
                  ref={proofInputRef}
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={handleUploadProof}
                />
                <button
                  type="button"
                  onClick={() => proofInputRef.current?.click()}
                  className="w-full py-2.5 bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-300 rounded-xl text-xs font-bold text-slate-700 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {uploadingProof ? <Loader2 size={15} className="animate-spin text-[#006D77]" /> : <Upload size={15} />}
                  <span>{paymentProofUrl ? 'Change Payment Proof' : 'Upload Payment Proof'}</span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  UTR / Bank Reference Number (Optional)
                </label>
                <input
                  type="text"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="e.g. UTR412398765"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-[#006D77]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Admin Note (Optional)
                </label>
                <input
                  type="text"
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Transferred via IMPS / UPI"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-[#006D77]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveRequest(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !paymentProofUrl}
                  className="px-5 py-2.5 text-xs font-black text-white bg-[#006D77] hover:bg-[#00585f] rounded-xl shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Approving...' : 'Approve & Debit Wallet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
