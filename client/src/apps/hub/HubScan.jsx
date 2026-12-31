import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Scan,
  CheckCircle,
  AlertTriangle,
  RefreshCcw,
  Loader2,
  QrCode,
  Camera,
  MapPin,
  Package,
  CreditCard,
  User,
  Phone,
  Truck,
  X,
  Search
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import api from '../../api';
import { getImageUrl } from '../../utils/imageUrl';
import QrCameraScanner from '../../components/common/QrCameraScanner';

const SCAN_TYPES = [
  { value: 'SourceHubReceive', label: 'Hub Receive (QR)', color: '#10B981' },
  { value: 'Sort', label: 'Sort', color: '#F59E0B' },
  { value: 'PartnerHandover', label: 'Partner Handover', color: '#8B5CF6' },
  { value: 'PartnerAccept', label: 'Partner Accept', color: '#6366F1' },
  { value: 'DestinationHubReceive', label: 'Dest. Hub Receive', color: '#EC4899' },
  { value: 'OutForDelivery', label: 'Out for Delivery', color: '#F97316' },
  { value: 'Delivered', label: 'Delivered', color: '#22C55E' },
  { value: 'Return', label: 'Return', color: '#EF4444' },
  { value: 'Pickup', label: 'Pickup', color: '#3B82F6' }
];

export default function HubScan() {
  const { selectedHub, fetchUnscannedAlerts } = useOutletContext();
  const [scanInput, setScanInput] = useState('');
  const [scanType, setScanType] = useState('SourceHubReceive');
  const [parcelCondition, setParcelCondition] = useState('Good');
  const [scanNotes, setScanNotes] = useState('');
  const [verifiedWeight, setVerifiedWeight] = useState('');
  const [weightResult, setWeightResult] = useState(null);
  const [scanResult, setScanResult] = useState(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [recentScans, setRecentScans] = useState([]);

  // QR Camera Scanner + A-to-Z Preview State
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewOrder, setPreviewOrder] = useState(null);
  const [previewError, setPreviewError] = useState('');

  const scanInputRef = useRef(null);

  useEffect(() => {
    setTimeout(() => scanInputRef.current?.focus(), 200);
  }, []);

  const extractCleanScanCode = (raw) => {
    const str = String(raw || '').trim();
    if (!str) return '';
    // If QR payload is JSON (e.g. {"trackingId":"ZYP...","handoffCode":"HUB-..."}), extract clean readable ID
    if (str.startsWith('{') && str.endsWith('}')) {
      try {
        const parsed = JSON.parse(str);
        const clean = parsed?.trackingId || parsed?.hubHandoffCode || parsed?.handoffCode || parsed?.code || parsed?.bookingId;
        if (clean) return String(clean).replace(/^#/, '').trim();
      } catch {}
    }
    const zypMatch = str.match(/ZYP\d{4,}/i);
    if (zypMatch) return zypMatch[0].toUpperCase();
    const hubMatch = str.match(/(?:HUB-[A-Z0-9]{4,}|HB[A-Z0-9]{4,})/i);
    if (hubMatch) return hubMatch[0].toUpperCase();
    return str.replace(/^#/, '').trim();
  };

  const fetchOrderPreview = useCallback(async (rawCode) => {
    const cleaned = extractCleanScanCode(rawCode);
    if (!cleaned) return;
    setScanInput(cleaned);
    setPreviewLoading(true);
    setPreviewError('');
    setScanResult(null);
    setWeightResult(null);
    try {
      const res = await api.post('/scan/preview', { code: cleaned, hubId: selectedHub?._id, scanType });
      if (res.data?.success && res.data?.data) {
        setPreviewOrder(res.data.data);
        setScanInput(res.data.data.trackingId || cleaned);
      } else {
        setPreviewOrder(null);
        setPreviewError(res.data?.error || 'Could not load order details.');
      }
    } catch (err) {
      setPreviewOrder(null);
      setPreviewError(err.response?.data?.error || 'Order not found. Check QR code or Handoff Code.');
    } finally {
      setPreviewLoading(false);
    }
  }, [selectedHub?._id, scanType]);

  const handleQrCameraDetected = useCallback((decodedText) => {
    setShowCameraScanner(false);
    const cleanCode = extractCleanScanCode(decodedText);
    setScanInput(cleanCode);
    fetchOrderPreview(cleanCode);
  }, [fetchOrderPreview]);

  const executeScanCommit = async (targetCode, activeScanType = scanType) => {
    const code = String(targetCode || '').trim();
    if (!code) return;
    setScanLoading(true);
    setScanResult(null);
    try {
      const res = await api.post('/scan', {
        trackingId: code,
        code,
        scanType: activeScanType,
        hubId: selectedHub?._id,
        parcelCondition,
        notes: scanNotes || undefined
      });
      const data = res.data?.data;
      const result = {
        type: 'success',
        data,
        warning: res.data?.warning,
        trackingId: data?.trackingId || code,
        ts: new Date()
      };
      setScanResult(result);
      setRecentScans((prev) => [result, ...prev.slice(0, 9)]);
      if (data?.booking) {
        setPreviewOrder(data.booking);
      }
      setScanInput('');
      setScanNotes('');
      fetchUnscannedAlerts?.();
    } catch (err) {
      const errData = err.response?.data;
      const result = {
        type: errData?.warning === 'DUPLICATE_SCAN' ? 'duplicate' : 'error',
        message: errData?.error || 'Scan failed',
        trackingId: code,
        ts: new Date()
      };
      setScanResult(result);
      setRecentScans((prev) => [result, ...prev.slice(0, 9)]);
    } finally {
      setScanLoading(false);
      setTimeout(() => scanInputRef.current?.focus(), 100);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!scanInput.trim()) return;
    // For Hub Receive, always load the full A-to-Z preview first so Hub staff verify details & payment before accepting
    if (scanType === 'SourceHubReceive') {
      await fetchOrderPreview(scanInput.trim());
    } else {
      await executeScanCommit(scanInput.trim(), scanType);
    }
  };

  if (!selectedHub) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-slate-400 font-semibold text-sm">
        No hub selected. Please select a hub from the header.
      </div>
    );
  }

  const pf = previewOrder?.paymentFlow;
  const activeTrackingForWeight = previewOrder?.trackingId || scanInput.trim();

  return (
    <div className="max-w-6xl mx-auto w-full overflow-x-hidden space-y-4 animate-in fade-in duration-300">
      {showCameraScanner && (
        <QrCameraScanner
          onScan={handleQrCameraDetected}
          onClose={() => setShowCameraScanner(false)}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-w-0">
        {/* LEFT COLUMN: Scanner Terminal & Manual Code Input */}
        <div className="lg:col-span-5 min-w-0 bg-white p-3.5 sm:p-5 rounded-xl border border-slate-200/80 shadow-xs space-y-4 sm:space-y-5 overflow-hidden">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-gradient-to-br from-[#006D77] to-[#83C5BE] text-white flex items-center justify-center shadow-xs shrink-0">
                <Scan size={18} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">Hub Scan Terminal</h2>
                <p className="text-slate-500 text-[11px] sm:text-xs font-medium truncate">Scan Rider QR or enter Handoff Code</p>
              </div>
            </div>
          </div>

          {/* Primary Action: Open Camera QR Scanner */}
          <button
            type="button"
            onClick={() => {
              setScanType('SourceHubReceive');
              setShowCameraScanner(true);
            }}
            className="w-full py-3 px-3 sm:px-4 rounded-2xl bg-gradient-to-r from-[#006D77] to-teal-700 hover:from-[#005a63] hover:to-teal-800 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.99] cursor-pointer"
          >
            <Camera size={17} className="shrink-0" />
            <span className="truncate">SCAN RIDER QR (CAMERA)</span>
          </button>

          <form onSubmit={handleFormSubmit} className="space-y-4 min-w-0">
            <div>
              <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Scan Mode</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {SCAN_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => {
                      setScanType(t.value);
                      setTimeout(() => scanInputRef.current?.focus(), 100);
                    }}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-bold transition-all border text-left cursor-pointer min-w-0 ${
                      scanType === t.value
                        ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-2 h-2 rounded-full mb-1" style={{ backgroundColor: t.color }} />
                    <span className="truncate block">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Option 2: Manual Handoff Code / Tracking ID + Inline QR Scanner Icon */}
            <div>
              <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-2">
                {scanType === 'SourceHubReceive' ? 'Handoff Code or Tracking ID' : 'Tracking Barcode'}
              </label>
              <div className="flex items-center gap-2 w-full min-w-0">
                <div className="relative flex-1 min-w-0">
                  <input
                    ref={scanInputRef}
                    type="text"
                    value={scanInput}
                    onChange={(e) => setScanInput(extractCleanScanCode(e.target.value))}
                    placeholder={scanType === 'SourceHubReceive' ? 'Handoff Code / Tracking ID' : 'Scan or type Tracking ID'}
                    className="w-full bg-white text-slate-900 pl-3.5 pr-11 py-3 rounded-2xl border-2 border-slate-200 outline-none focus:border-[#006D77] focus:ring-4 focus:ring-[#006D77]/10 font-mono font-bold text-xs sm:text-sm transition-all min-w-0"
                    disabled={scanLoading || previewLoading}
                  />
                  <button
                    type="button"
                    title="Scan QR Code"
                    onClick={() => {
                      setScanType('SourceHubReceive');
                      setShowCameraScanner(true);
                    }}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl bg-teal-50 hover:bg-teal-100 text-[#006D77] flex items-center justify-center border border-teal-200 cursor-pointer transition-colors"
                  >
                    <QrCode size={16} />
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={scanLoading || previewLoading || !scanInput.trim()}
                  className="bg-[#006D77] text-white px-3.5 sm:px-4 py-3 rounded-2xl font-black text-xs hover:bg-[#005a63] disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {scanLoading || previewLoading ? (
                    <Loader2 className="animate-spin" size={16} />
                  ) : scanType === 'SourceHubReceive' ? (
                    <>
                      <Search size={14} /> <span>FETCH</span>
                    </>
                  ) : (
                    'ENTER'
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-1.5">Condition</label>
                <select
                  value={parcelCondition}
                  onChange={(e) => setParcelCondition(e.target.value)}
                  className="w-full bg-white text-slate-700 px-3 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-[#006D77] font-bold text-xs"
                >
                  <option value="Good">Good</option>
                  <option value="Damaged">Damaged</option>
                  <option value="Tampered">Tampered</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-1.5">Notes (Opt)</label>
                <input
                  type="text"
                  value={scanNotes}
                  onChange={(e) => setScanNotes(e.target.value)}
                  placeholder="e.g. Box sealed ok"
                  className="w-full bg-white text-slate-700 px-3 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-[#006D77] font-bold text-xs"
                />
              </div>
            </div>

            {/* Hub Scale Weight Verification */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
              <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                Hub Scale Verified Weight (kg) — Optional
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={verifiedWeight}
                  onChange={(e) => setVerifiedWeight(e.target.value)}
                  placeholder="e.g. 10.5"
                  className="flex-1 bg-white text-slate-800 px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold outline-none focus:border-[#006D77]"
                />
                <button
                  type="button"
                  disabled={!activeTrackingForWeight || !verifiedWeight}
                  onClick={async () => {
                    try {
                      const r = await api.post('/scan/verify-weight', {
                        trackingId: activeTrackingForWeight,
                        verifiedWeight: Number(verifiedWeight)
                      });
                      setWeightResult({ ok: true, msg: r.data?.message || 'Weight verified.' });
                      setVerifiedWeight('');
                      if (previewOrder?.trackingId) {
                        fetchOrderPreview(previewOrder.trackingId);
                      }
                    } catch (err) {
                      setWeightResult({ ok: false, msg: err.response?.data?.error || 'Failed to verify weight.' });
                    }
                  }}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  Update Weight
                </button>
              </div>
              {weightResult && (
                <p className={`text-[11px] font-bold ${weightResult.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                  {weightResult.msg}
                </p>
              )}
            </div>
          </form>

          {/* Preview Error Banner */}
          {previewError && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
              <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs font-bold leading-relaxed">{previewError}</div>
            </div>
          )}

          {/* Current Scan Result */}
          {scanResult && (
            <div
              className={`p-4 rounded-2xl border flex items-start gap-3 animate-in slide-in-from-bottom-2 ${
                scanResult.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : scanResult.type === 'duplicate'
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {scanResult.type === 'success' ? (
                <CheckCircle className="text-emerald-500 mt-0.5 shrink-0" size={18} />
              ) : scanResult.type === 'duplicate' ? (
                <RefreshCcw className="text-amber-500 mt-0.5 shrink-0" size={18} />
              ) : (
                <AlertTriangle className="text-red-500 mt-0.5 shrink-0" size={18} />
              )}
              <div>
                <h4 className="font-black text-sm">
                  {scanResult.type === 'success'
                    ? 'Order Received into Hub ✓'
                    : scanResult.type === 'duplicate'
                    ? 'Already Scanned'
                    : 'Scan Error'}
                </h4>
                <p className="text-xs font-medium opacity-90 mt-0.5">
                  {scanResult.type === 'success'
                    ? `Parcel ${scanResult.trackingId} updated to ${scanResult.data?.newStatus || scanType}.`
                    : scanResult.message}
                </p>
                {scanResult.warning && (
                  <p className="text-[11px] font-bold text-amber-700 mt-1.5 bg-amber-100/70 px-2 py-0.5 rounded inline-block">
                    {scanResult.warning}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: A-to-Z Order & Payment Details Preview + Recent Scans */}
        <div className="lg:col-span-7 space-y-4">
          {previewOrder ? (
            <div className="bg-white rounded-xl border-2 border-[#006D77]/30 shadow-sm overflow-hidden animate-in fade-in duration-200">
              {/* Preview Header */}
              <div className="px-5 py-4 bg-gradient-to-r from-[#006D77] to-teal-700 text-white flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-black text-base">{previewOrder.trackingId}</span>
                    <span className="text-[10px] font-black uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded-md">
                      Code: {previewOrder.hubHandoffCode}
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-900 px-2 py-0.5 rounded-md">
                      {previewOrder.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-teal-100 font-medium mt-0.5">
                    {previewOrder.deliveryType} • Mode: {previewOrder.deliveryMode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewOrder(null)}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                  title="Close Preview"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {/* 1. Rider Info */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-teal-100 text-[#006D77] flex items-center justify-center">
                      <Truck size={18} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Handing Over Rider</p>
                      <p className="text-sm font-bold text-slate-900">
                        {previewOrder.rider?.name || 'No Active Rider Linked'}
                      </p>
                    </div>
                  </div>
                  {previewOrder.rider && (
                    <div className="text-right text-xs font-semibold text-slate-600">
                      <div className="flex items-center gap-1 justify-end">
                        <Phone size={12} /> {previewOrder.rider.phone}
                      </div>
                      {previewOrder.rider.vehicleType && (
                        <div className="text-[11px] text-slate-500">
                          {previewOrder.rider.vehicleType}
                          {previewOrder.rider.vehicleNumber ? ` • ${previewOrder.rider.vehicleNumber}` : ''}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 2. Pickup & Final Delivery Locations */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-100 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-blue-700">
                      <MapPin size={13} /> Pickup Location &amp; Sender
                    </div>
                    <p className="text-xs font-bold text-slate-900 leading-snug">
                      {previewOrder.pickupLocation?.address || 'N/A'}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500">
                      Pincode: <span className="font-mono text-slate-700">{previewOrder.pickupLocation?.pincode || '-'}</span>
                      {previewOrder.pickupLocation?.landmark ? ` • ${previewOrder.pickupLocation.landmark}` : ''}
                    </p>
                    <div className="pt-1.5 border-t border-blue-100 text-xs text-slate-700 font-semibold flex items-center gap-1.5">
                      <User size={12} className="text-blue-600" />
                      <span>{previewOrder.sender?.name}</span>
                      <span className="text-slate-400">•</span>
                      <span className="font-mono text-[11px]">{previewOrder.sender?.phone}</span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-100 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-700">
                      <MapPin size={13} /> Final Delivery &amp; Receiver
                    </div>
                    <p className="text-xs font-bold text-slate-900 leading-snug">
                      {previewOrder.dropLocation?.address || 'N/A'}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500">
                      Pincode: <span className="font-mono text-slate-700">{previewOrder.dropLocation?.pincode || '-'}</span>
                      {previewOrder.dropLocation?.landmark ? ` • ${previewOrder.dropLocation.landmark}` : ''}
                    </p>
                    <div className="pt-1.5 border-t border-emerald-100 text-xs text-slate-700 font-semibold flex items-center gap-1.5">
                      <User size={12} className="text-emerald-600" />
                      <span>{previewOrder.receiver?.name}</span>
                      <span className="text-slate-400">•</span>
                      <span className="font-mono text-[11px]">{previewOrder.receiver?.phone}</span>
                    </div>
                  </div>
                </div>

                {/* Hub Route Info */}
                {(previewOrder.sourceHub || previewOrder.destinationHub) && (
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] font-black uppercase text-slate-400 block">Origin Hub</span>
                      <span className="font-bold text-slate-800">
                        {previewOrder.sourceHub?.name || 'Current Hub'}
                        {previewOrder.sourceHub?.city ? `, ${previewOrder.sourceHub.city}` : ''}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] font-black uppercase text-slate-400 block">Destination Hub</span>
                      <span className="font-bold text-slate-800">
                        {previewOrder.destinationHub?.name || 'Auto-Routed'}
                        {previewOrder.destinationHub?.city ? `, ${previewOrder.destinationHub.city}` : ''}
                      </span>
                    </div>
                  </div>
                )}

                {/* 3. Parcel Details */}
                <div className="p-3.5 rounded-xl bg-amber-50/40 border border-amber-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-800">
                      <Package size={13} /> Parcel Details
                    </span>
                    {previewOrder.packageDetails?.fragile && (
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-red-100 text-red-700">
                        FRAGILE
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <div className="bg-white p-2 rounded-lg border border-amber-100">
                      <span className="text-[10px] text-slate-400 font-bold block">Category</span>
                      <span className="font-bold text-slate-800">{previewOrder.packageDetails?.category || '-'}</span>
                    </div>
                    <div className="bg-white p-2 rounded-lg border border-amber-100">
                      <span className="text-[10px] text-slate-400 font-bold block">Weight</span>
                      <span className="font-bold text-slate-800">{previewOrder.packageDetails?.weight ?? '-'} kg</span>
                    </div>
                    {Number(previewOrder.packageDetails?.value) > 0 && (
                      <div className="bg-white p-2 rounded-lg border border-amber-100">
                        <span className="text-[10px] text-slate-400 font-bold block">Declared Value</span>
                        <span className="font-bold text-slate-800">₹{previewOrder.packageDetails.value}</span>
                      </div>
                    )}
                  </div>
                  {(() => {
                    const isRealUrl = (u) => Boolean(u && typeof u === 'string' && !u.includes('default-parcel.png'));
                    const rawParcels = [
                      ...(Array.isArray(previewOrder.photos?.parcelUrls) ? previewOrder.photos.parcelUrls : []),
                      previewOrder.photos?.parcelUrl
                    ].filter(isRealUrl);
                    const uniqueParcels = [...new Set(rawParcels)];
                    const billUrl = isRealUrl(previewOrder.photos?.billUrl) ? previewOrder.photos.billUrl : null;
                    const senderUrl = isRealUrl(previewOrder.photos?.senderUrl) ? previewOrder.photos.senderUrl : null;
                    if (uniqueParcels.length === 0 && !billUrl && !senderUrl) return null;
                    return (
                      <div className="pt-2 border-t border-amber-100 space-y-1.5">
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 block">
                          Parcel Images ({uniqueParcels.length + (billUrl ? 1 : 0) + (senderUrl ? 1 : 0)})
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {uniqueParcels.map((url, idx) => (
                            <a
                              key={idx}
                              href={getImageUrl(url)}
                              target="_blank"
                              rel="noreferrer"
                              className="group relative block w-24 h-24 rounded-xl overflow-hidden border border-amber-200 bg-white shadow-xs"
                            >
                              <img
                                src={getImageUrl(url)}
                                alt={`Parcel ${idx + 1}`}
                                onError={(e) => {
                                  const a = e.currentTarget.closest('a');
                                  if (a) a.style.display = 'none';
                                }}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[9px] font-bold text-center py-0.5">
                                {uniqueParcels.length > 1 ? `Parcel ${idx + 1}` : 'Parcel'}
                              </span>
                            </a>
                          ))}
                          {billUrl && (
                            <a
                              href={getImageUrl(billUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className="group relative block w-24 h-24 rounded-xl overflow-hidden border border-amber-200 bg-white shadow-xs"
                            >
                              <img
                                src={getImageUrl(billUrl)}
                                alt="Bill"
                                onError={(e) => {
                                  const a = e.currentTarget.closest('a');
                                  if (a) a.style.display = 'none';
                                }}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[9px] font-bold text-center py-0.5">
                                Bill
                              </span>
                            </a>
                          )}
                          {senderUrl && (
                            <a
                              href={getImageUrl(senderUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className="group relative block w-24 h-24 rounded-xl overflow-hidden border border-amber-200 bg-white shadow-xs"
                            >
                              <img
                                src={getImageUrl(senderUrl)}
                                alt="Sender"
                                onError={(e) => {
                                  const a = e.currentTarget.closest('a');
                                  if (a) a.style.display = 'none';
                                }}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[9px] font-bold text-center py-0.5">
                                Sender
                              </span>
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                  {(previewOrder.packageDetails?.description || previewOrder.preferences?.handlingNotes) && (
                    <p className="text-[11px] font-medium text-slate-600">
                      Notes: {previewOrder.packageDetails?.description || previewOrder.preferences?.handlingNotes}
                    </p>
                  )}
                </div>

                {/* 4. Payment Details (Full Breakdown) */}
                <div className="p-3.5 rounded-xl bg-slate-900 text-white space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-teal-300">
                      <CreditCard size={13} /> Payment Details
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-white/15">
                        {pf?.payment_mode || previewOrder.payment?.mode || 'PREPAID'}
                      </span>
                      <span
                        className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                          previewOrder.payment?.status === 'Completed'
                            ? 'bg-emerald-500 text-white'
                            : 'bg-amber-400 text-slate-900'
                        }`}
                      >
                        {previewOrder.payment?.status || 'Pending'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between border-b border-white/10 pb-2.5">
                    <div>
                      <span className="text-[11px] text-slate-400 block">
                        Payer: <strong className="text-white">{previewOrder.payment?.payer || '-'}</strong> • Method:{' '}
                        <strong className="text-white">{previewOrder.payment?.mode || '-'}</strong>
                      </span>
                      {previewOrder.payment?.transactionId && (
                        <span className="text-[10px] font-mono text-slate-400">Txn: {previewOrder.payment.transactionId}</span>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 uppercase block">Total Order Amount</span>
                      <span className="text-2xl font-black text-emerald-400">₹{previewOrder.pricing?.total ?? 0}</span>
                    </div>
                  </div>

                  {pf && (
                    <div className="grid grid-cols-3 gap-2 text-[11px]">
                      <div className="bg-white/10 rounded-lg p-2">
                        <span className="text-slate-300 block">Pickup Charge</span>
                        <span className="font-black text-sm">₹{pf.pickup_charge ?? 0}</span>
                        <span
                          className={`block text-[10px] font-bold mt-0.5 ${
                            pf.pickup_payment?.status === 'PAID' ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {pf.pickup_payment?.status || 'PENDING'} ({pf.pickup_payment?.method || 'NONE'})
                        </span>
                      </div>
                      <div className="bg-white/10 rounded-lg p-2">
                        <span className="text-slate-300 block">Shipment Charge</span>
                        <span className="font-black text-sm">₹{pf.shipment_charge ?? 0}</span>
                        <span
                          className={`block text-[10px] font-bold mt-0.5 ${
                            pf.shipment_payment?.status === 'PAID' ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {pf.shipment_payment?.status || 'PENDING'} ({pf.shipment_payment?.method || 'NONE'})
                        </span>
                      </div>
                      <div className="bg-white/10 rounded-lg p-2">
                        <span className="text-slate-300 block">Last-Mile Charge</span>
                        <span className="font-black text-sm">₹{pf.last_mile_charge ?? 0}</span>
                        <span
                          className={`block text-[10px] font-bold mt-0.5 ${
                            pf.last_mile_payment?.status === 'PAID' ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {pf.last_mile_payment?.status || 'PENDING'} ({pf.last_mile_payment?.method || 'NONE'})
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Confirm / Accept into Hub Action */}
                {previewOrder.alreadyReceivedAtSourceHub ? (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-2">
                    <CheckCircle size={16} className="text-emerald-600" />
                    <span>This parcel has already been received into Hub ({previewOrder.status}).</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={scanLoading}
                    onClick={() => executeScanCommit(previewOrder.trackingId, 'SourceHubReceive')}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white font-black text-base flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.99] disabled:opacity-50 cursor-pointer"
                  >
                    {scanLoading ? (
                      <Loader2 size={20} className="animate-spin" />
                    ) : (
                      <CheckCircle size={20} />
                    )}
                    <span>ACCEPT ORDER INTO {selectedHub.name?.toUpperCase() || 'HUB'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white p-8 rounded-xl border border-dashed border-slate-300 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 text-[#006D77] flex items-center justify-center mx-auto">
                <QrCode size={24} />
              </div>
              <h3 className="text-sm font-bold text-slate-800">Scan Rider QR or Enter Handoff Code</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Full A-to-Z order details (Pickup &amp; Delivery Address, Sender/Receiver, Parcel Details, Rider Info, and Payment Breakdown) will appear here before you accept the parcel into your hub.
              </p>
            </div>
          )}

          {/* Recent Scans */}
          <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col max-h-[280px]">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Recent Scans</h3>
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {recentScans.length === 0 ? (
                <div className="text-center text-slate-400 py-6 text-xs font-medium">No recent scans</div>
              ) : (
                recentScans.map((rs, i) => (
                  <div
                    key={i}
                    className="bg-slate-50 border border-slate-200/70 p-2.5 rounded-xl flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-2 h-2 rounded-full ${
                          rs.type === 'success' ? 'bg-emerald-500' : rs.type === 'duplicate' ? 'bg-amber-500' : 'bg-red-500'
                        }`}
                      />
                      <div>
                        <div className="font-mono font-bold text-slate-800 text-xs">{rs.trackingId}</div>
                        <div className="text-[10px] text-slate-500 font-semibold">{rs.ts.toLocaleTimeString()}</div>
                      </div>
                    </div>
                    {rs.type === 'success' ? (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                        {rs.data?.newStatus || 'Received'}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-md max-w-[180px] truncate">
                        {rs.message}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
