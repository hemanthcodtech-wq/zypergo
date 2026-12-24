import React, { useState, useRef } from 'react';
import { QrCode, Building2, Smartphone, Upload, Loader2, CheckCircle2, X } from 'lucide-react';
import api from '../../api';
import { getImageUrl } from '../../utils/imageUrl';

export default function WithdrawalFormPanel({
  balance = 0,
  defaultHolderName = '',
  theme = 'dark',
  onSubmit,
  submitting = false,
  notice = null
}) {
  const [amount, setAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('UPI'); // 'UPI' | 'BANK' | 'QR'
  const [upiId, setUpiId] = useState('');
  const [accountHolderName, setAccountHolderName] = useState(defaultHolderName || '');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [uploadingQr, setUploadingQr] = useState(false);
  const [localError, setLocalError] = useState('');
  const qrInputRef = useRef(null);

  const isDark = theme === 'dark';

  const handleQrUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(true);
    setLocalError('');
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/upload', fd);
      if (res.data?.success && res.data?.url) {
        setQrCodeUrl(res.data.url);
      } else {
        setLocalError('Failed to upload QR code image.');
      }
    } catch {
      setLocalError('Failed to upload QR code image. Please try again.');
    } finally {
      setUploadingQr(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    const amt = Number(amount);
    if (!amount || Number.isNaN(amt) || amt <= 0) {
      setLocalError('Please enter a valid withdrawal amount.');
      return;
    }
    if (amt > balance) {
      setLocalError('Amount exceeds your available balance.');
      return;
    }
    if (payoutMethod === 'UPI' && !upiId.trim()) {
      setLocalError('Please enter your UPI ID (e.g. name@ybl).');
      return;
    }
    if (payoutMethod === 'BANK' && (!accountNumber.trim() || !ifscCode.trim() || !accountHolderName.trim())) {
      setLocalError('Please enter Account Holder Name, Account Number, and IFSC Code.');
      return;
    }
    if (payoutMethod === 'QR' && !qrCodeUrl) {
      setLocalError('Please upload your Payment QR Code image.');
      return;
    }

    const ok = await onSubmit({
      amount: amt,
      payoutMethod,
      upiId: payoutMethod === 'UPI' ? upiId.trim() : '',
      vpa: payoutMethod === 'UPI' ? upiId.trim() : '',
      accountHolderName: payoutMethod === 'BANK' ? accountHolderName.trim() : defaultHolderName,
      bankName: payoutMethod === 'BANK' ? bankName.trim() : '',
      accountNumber: payoutMethod === 'BANK' ? accountNumber.trim() : '',
      ifscCode: payoutMethod === 'BANK' ? ifscCode.toUpperCase().trim() : '',
      qrCodeUrl: payoutMethod === 'QR' ? qrCodeUrl : ''
    });

    if (ok) {
      setAmount('');
      if (payoutMethod === 'QR') setQrCodeUrl('');
    }
  };

  const inputClass = isDark
    ? 'w-full bg-white/10 backdrop-blur-md border border-white/15 rounded-xl px-3 py-2 text-white font-semibold text-xs outline-none placeholder:text-white/40 focus:border-amber-400'
    : 'w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold text-xs outline-none placeholder:text-slate-400 focus:bg-white focus:border-[#006D77]';

  const methods = [
    { id: 'UPI', label: 'UPI ID', icon: Smartphone },
    { id: 'BANK', label: 'Bank Transfer', icon: Building2 },
    { id: 'QR', label: 'Upload QR', icon: QrCode }
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      {/* Amount Row */}
      <div className={isDark ? 'bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-2 flex items-center gap-2' : 'bg-slate-50 border border-slate-200 rounded-xl p-1.5 flex items-center gap-2'}>
        <div className="relative flex-1">
          <span className={`absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold ${isDark ? 'text-white/50' : 'text-slate-400'}`}>₹</span>
          <input
            type="number"
            min="1"
            step="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Enter withdrawal amount"
            className={`w-full bg-transparent font-bold text-xs py-2 pl-7 pr-2 outline-none ${isDark ? 'text-white placeholder:text-white/40' : 'text-slate-900 placeholder:text-slate-400'}`}
          />
        </div>
        <button
          type="submit"
          disabled={submitting || uploadingQr || !amount || balance <= 0}
          className={`px-4 py-2 font-black text-xs rounded-xl shadow-xs transition-all active:scale-95 disabled:opacity-40 whitespace-nowrap cursor-pointer ${
            isDark
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              : 'bg-[#006D77] hover:bg-[#005a63] text-white'
          }`}
        >
          {submitting ? 'Submitting...' : 'Request Withdraw'}
        </button>
      </div>

      {/* 3 Payout Method Selector */}
      <div className="grid grid-cols-3 gap-1.5">
        {methods.map((m) => {
          const Icon = m.icon;
          const active = payoutMethod === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setPayoutMethod(m.id);
                setLocalError('');
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all border cursor-pointer ${
                active
                  ? isDark
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                    : 'bg-[#006D77] text-white border-[#006D77] shadow-xs'
                  : isDark
                  ? 'bg-white/5 text-white/75 border-white/15 hover:bg-white/10'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon size={13} />
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Option 1: UPI ID */}
      {payoutMethod === 'UPI' && (
        <input
          type="text"
          value={upiId}
          onChange={(e) => setUpiId(e.target.value)}
          placeholder="Enter UPI ID (e.g. name@ybl, 9876543210@paytm)"
          className={inputClass}
        />
      )}

      {/* Option 2: Bank Transfer */}
      {payoutMethod === 'BANK' && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={accountHolderName}
              onChange={(e) => setAccountHolderName(e.target.value)}
              placeholder="Account Holder Name"
              className={inputClass}
            />
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="Bank Name (e.g. SBI)"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
              placeholder="Account Number"
              className={inputClass}
            />
            <input
              type="text"
              value={ifscCode}
              onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
              placeholder="IFSC Code"
              className={`${inputClass} uppercase font-mono`}
            />
          </div>
        </div>
      )}

      {/* Option 3: Upload Payment QR Code */}
      {payoutMethod === 'QR' && (
        <div>
          <input
            ref={qrInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleQrUpload}
          />
          {qrCodeUrl ? (
            <div className={`p-2.5 rounded-xl border flex items-center justify-between gap-3 ${isDark ? 'bg-white/10 border-emerald-400/40' : 'bg-emerald-50 border-emerald-200'}`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={getImageUrl(qrCodeUrl)}
                  alt="Uploaded QR"
                  className="w-12 h-12 rounded-lg object-cover border border-white/20 bg-white shrink-0"
                />
                <div className="min-w-0">
                  <p className={`text-xs font-bold flex items-center gap-1 ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                    <CheckCircle2 size={13} /> Payment QR Uploaded
                  </p>
                  <button
                    type="button"
                    onClick={() => qrInputRef.current?.click()}
                    className={`text-[10px] font-bold underline cursor-pointer ${isDark ? 'text-amber-300' : 'text-[#006D77]'}`}
                  >
                    Change QR Image
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQrCodeUrl('')}
                className={`p-1.5 rounded-lg cursor-pointer ${isDark ? 'bg-white/10 text-white/70 hover:text-white' : 'bg-white text-slate-500 hover:text-slate-700'}`}
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploadingQr}
              onClick={() => qrInputRef.current?.click()}
              className={`w-full py-3 px-3 rounded-xl border-2 border-dashed flex items-center justify-center gap-2 text-xs font-bold transition-colors cursor-pointer ${
                isDark
                  ? 'border-white/25 bg-white/5 text-white/80 hover:bg-white/10'
                  : 'border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {uploadingQr ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
              <span>{uploadingQr ? 'Uploading QR Code...' : 'Upload PhonePe / GPay / Bank QR Code'}</span>
            </button>
          )}
        </div>
      )}

      {(localError || notice) && (
        <div
          className={`px-3 py-2 rounded-xl text-[11px] font-bold ${
            localError || notice?.type === 'error'
              ? isDark
                ? 'bg-red-500/20 text-red-200 border border-red-400/30'
                : 'bg-red-50 text-red-700 border border-red-200'
              : isDark
              ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          }`}
        >
          {localError || notice?.text}
        </div>
      )}
    </form>
  );
}
