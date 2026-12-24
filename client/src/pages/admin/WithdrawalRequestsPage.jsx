import React, { useState, useEffect, useRef } from 'react';
import {
  Banknote,
  CheckCircle2,
  XCircle,
  Upload,
  ExternalLink,
  Building2,
  User,
  Phone,
  Clock,
  X,
  Loader2,
  Copy,
  Check,
  QrCode,
  Smartphone
} from 'lucide-react';
import api from '../../api';
import { getImageUrl } from '../../utils/imageUrl';
import HubQrCode from '../../components/common/HubQrCode';

export default function WithdrawalRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('Pending');
  const [filterRole, setFilterRole] = useState('All');
  const [activeRequest, setActiveRequest] = useState(null);
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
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

  const copyText = (key, text) => {
    if (!text) return;
    try {
      navigator.clipboard?.writeText(String(text));
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1500);
    } catch (_) {}
  };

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
      alert('Please upload the payment proof screenshot first.');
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
    const reason = window.prompt('Enter rejection reason:', 'Payment details mismatch or insufficient verification');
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

  const filtered = requests.filter((r) => {
    const statusOk = filterStatus === 'All' || r.status === filterStatus;
    const role = r.requesterRole || 'Rider';
    const roleOk = filterRole === 'All' || role === filterRole;
    return statusOk && roleOk;
  });

  const buildUpiPayUri = (upiId, name, amount) => {
    if (!upiId) return '';
    return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(name || 'ZyperGo Partner')}&am=${Number(amount || 0)}&cu=INR`;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Payment Withdrawal Requests</h1>
          <p className="text-slate-500 text-sm mt-1">
            Pay Riders &amp; Hubs manually via UPI QR, Bank Transfer, or Uploaded QR Code, then upload payment proof.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
          <div className="flex gap-2 flex-wrap">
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

          <div className="flex gap-1.5 flex-wrap">
            {['All', 'Rider', 'Hub', 'Customer'].map((roleTab) => (
              <button
                key={roleTab}
                onClick={() => setFilterRole(roleTab)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  filterRole === roleTab
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {roleTab === 'All' ? 'All Roles' : `${roleTab}s`}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4">
          {loading ? (
            <div className="py-12 text-center text-slate-400 font-bold">Loading withdrawal requests...</div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-slate-400 font-bold">No {filterStatus.toLowerCase()} withdrawal requests found.</div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filtered.map((reqItem) => {
                const role = reqItem.requesterRole || 'Rider';
                const rider = reqItem.rider || {};
                const hub = reqItem.hub || null;
                const bank = reqItem.bankDetails || rider.riderDetails?.bankDetails || {};
                const method = reqItem.payoutMethod || (reqItem.qrCodeUrl ? 'QR' : bank.upiId ? 'UPI' : 'BANK');
                const walletBal =
                  role === 'Hub'
                    ? (hub?.wallet?.balance ?? 0)
                    : role === 'Customer'
                    ? (rider.customerWallet?.balance ?? 0)
                    : (rider.riderDetails?.earnings?.walletBalance ?? 0);
                const displayName = role === 'Hub' ? (hub?.name || rider.name || 'Hub') : (rider.name || 'Captain');
                const displayPhone = role === 'Hub' ? (hub?.contactDetails?.phone || rider.phone || 'N/A') : (rider.phone || 'N/A');
                const upiPayUri = method === 'UPI' && bank.upiId ? buildUpiPayUri(bank.upiId, displayName, reqItem.amount) : '';

                return (
                  <div key={reqItem._id} className="border border-slate-200 rounded-xl p-4 bg-white shadow-xs space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-black text-slate-900 text-base flex items-center gap-1.5">
                            {role === 'Hub' ? <Building2 size={15} className="text-indigo-600" /> : <User size={15} className="text-[#006D77]" />}
                            {displayName}
                          </h3>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            role === 'Hub' ? 'bg-indigo-100 text-indigo-700' : role === 'Customer' ? 'bg-blue-100 text-blue-700' : 'bg-teal-100 text-teal-700'
                          }`}>
                            {role}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-slate-100 text-slate-700">
                            {method === 'QR' ? 'Uploaded QR' : method === 'UPI' ? 'UPI ID' : 'Bank Transfer'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 font-medium flex items-center gap-1 mt-0.5">
                          <Phone size={12} /> {displayPhone} • Wallet: <b className="text-slate-800">₹{Number(walletBal).toLocaleString()}</b>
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

                    {/* Payout Method Details Box */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-2">
                      {method === 'QR' && reqItem.qrCodeUrl ? (
                        <div className="flex items-center gap-4">
                          <a href={getImageUrl(reqItem.qrCodeUrl)} target="_blank" rel="noreferrer" className="shrink-0">
                            <img
                              src={getImageUrl(reqItem.qrCodeUrl)}
                              alt="Uploaded Payout QR"
                              className="w-28 h-28 object-contain rounded-xl border border-slate-200 bg-white p-1"
                            />
                          </a>
                          <div className="space-y-1.5">
                            <p className="font-black text-slate-700 uppercase tracking-wider text-[10px] flex items-center gap-1">
                              <QrCode size={12} className="text-[#006D77]" /> Uploaded Payment QR Code
                            </p>
                            <p className="text-[11px] text-slate-600 font-medium">
                              Scan this QR directly with PhonePe / GPay / Paytm and transfer <b>₹{Number(reqItem.amount).toLocaleString()}</b>.
                            </p>
                            <a
                              href={getImageUrl(reqItem.qrCodeUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#006D77] underline"
                            >
                              Open Full Size QR <ExternalLink size={11} />
                            </a>
                          </div>
                        </div>
                      ) : method === 'UPI' && bank.upiId ? (
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                          <div className="space-y-1.5 flex-1 min-w-[160px]">
                            <p className="font-black text-slate-700 uppercase tracking-wider text-[10px] flex items-center gap-1">
                              <Smartphone size={12} className="text-[#006D77]" /> UPI Payout Details
                            </p>
                            <div className="flex items-center gap-2">
                              <b className="text-sm font-mono text-slate-900 select-all">{bank.upiId}</b>
                              <button
                                type="button"
                                onClick={() => copyText(`upi-${reqItem._id}`, bank.upiId)}
                                className="p-1 rounded bg-white border border-slate-200 text-slate-600 hover:text-[#006D77] cursor-pointer"
                                title="Copy UPI ID"
                              >
                                {copiedKey === `upi-${reqItem._id}` ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                              </button>
                            </div>
                            <p className="text-[10px] text-slate-500 font-medium">
                              Scan QR on right with any UPI app to pay exact ₹{Number(reqItem.amount).toLocaleString()}.
                            </p>
                          </div>
                          {upiPayUri && (
                            <div className="p-1.5 bg-white rounded-xl border border-slate-200 shrink-0">
                              <HubQrCode value={upiPayUri} size={108} />
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <p className="font-black text-slate-700 uppercase tracking-wider text-[10px] flex items-center gap-1 mb-1">
                            <Building2 size={12} className="text-[#006D77]" /> Bank Transfer Details
                          </p>
                          <p><span className="text-slate-400 font-bold">Holder:</span> <b className="text-slate-800">{bank.accountHolderName || 'N/A'}</b></p>
                          <p><span className="text-slate-400 font-bold">Bank:</span> <b className="text-slate-800">{bank.bankName || 'N/A'}</b></p>
                          <div className="flex items-center gap-2">
                            <span><span className="text-slate-400 font-bold">Account No:</span> <b className="text-slate-900 font-mono tracking-wider">{bank.accountNumber || 'N/A'}</b></span>
                            {bank.accountNumber && (
                              <button
                                type="button"
                                onClick={() => copyText(`acc-${reqItem._id}`, bank.accountNumber)}
                                className="p-1 rounded bg-white border border-slate-200 text-slate-600 hover:text-[#006D77] cursor-pointer"
                                title="Copy Account Number"
                              >
                                {copiedKey === `acc-${reqItem._id}` ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span><span className="text-slate-400 font-bold">IFSC:</span> <b className="text-slate-900 font-mono uppercase">{bank.ifscCode || 'N/A'}</b></span>
                            {bank.ifscCode && (
                              <button
                                type="button"
                                onClick={() => copyText(`ifsc-${reqItem._id}`, bank.ifscCode)}
                                className="p-1 rounded bg-white border border-slate-200 text-slate-600 hover:text-[#006D77] cursor-pointer"
                                title="Copy IFSC Code"
                              >
                                {copiedKey === `ifsc-${reqItem._id}` ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                              </button>
                            )}
                          </div>
                        </div>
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
                  placeholder="Transferred via UPI / IMPS"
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
