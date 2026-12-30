import React, { useState, useEffect } from 'react';
import { Navigation, MapPin, Camera, Key, CheckCircle, Package, ArrowRight, Upload, XCircle, ScanBarcode, Banknote, Phone, CreditCard, FileText, QrCode, X, Loader2, Copy, Check } from 'lucide-react';
import { io } from 'socket.io-client';
import api from '../../api';
import { openTurnByTurnNavigation } from '../../utils/navigationHelper';
import HubQrCode from '../../components/common/HubQrCode';

export default function RiderTaskFlow({ activeJob, onCompleteJob }) {
  const [taskStep, setTaskStep] = useState(() => {
    if (!activeJob) return 1;
    if (activeJob.status === 'Arrived at Pickup') return 2;
    if (['Picked Up', 'In Transit'].includes(activeJob.status)) return 4;
    if (activeJob.status === 'Out for Delivery') return 5;
    return 1;
  });
  const [otp, setOtp] = useState('');
  const [cash, setCash] = useState('');
  const [loading, setLoading] = useState(false);
  const [transhipmentMode, setTranshipmentMode] = useState(false);
  const [scannedRiderId, setScannedRiderId] = useState('');
  const [generatedHandoverOtp, setGeneratedHandoverOtp] = useState('');
  
  // NDR (Exception Handling) State
  const [showExceptionModal, setShowExceptionModal] = useState(false);
  const [exceptionType, setExceptionType] = useState('Failed'); // 'Failed' or 'Cancelled'
  const [exceptionReason, setExceptionReason] = useState('');
  const [parcelCondition, setParcelCondition] = useState('Good');
  
  // UX State
  const [barcodeScanned, setBarcodeScanned] = useState(false);
  const [photoCaptured, setPhotoCaptured] = useState(false);
  const [paymentFlowState, setPaymentFlowState] = useState(activeJob?.paymentFlow || null);
  const [confirmingPay, setConfirmingPay] = useState(false);
  const [qrModal, setQrModal] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [copiedHandoffCode, setCopiedHandoffCode] = useState(false);
  const [hubHandoffAccepted, setHubHandoffAccepted] = useState(false);

  const pf = paymentFlowState || activeJob?.paymentFlow;

  // Sync taskStep whenever activeJob.status updates from parent (e.g. after returning from Floating Overlay)
  useEffect(() => {
    const st = activeJob?.status;
    if (!st) return;
    if (st === 'Arrived at Pickup') setTaskStep((prev) => (prev < 2 ? 2 : prev));
    else if (['Picked Up', 'In Transit'].includes(st)) setTaskStep((prev) => (prev < 4 ? 4 : prev));
    else if (st === 'Out for Delivery') setTaskStep((prev) => (prev < 5 ? 5 : prev));
  }, [activeJob?.status]);

  // Listen for foreground sync event dispatched by native Floating Overlay / App.js
  useEffect(() => {
    if (!activeJob?._id) return;
    const syncJobStatus = async () => {
      try {
        const res = await api.get(`/rider/jobs/${activeJob._id}`);
        const latest = res?.data?.data || res?.data;
        const st = latest?.status;
        if (!st) return;
        if (latest?.paymentFlow) setPaymentFlowState(latest.paymentFlow);
        if (st === 'Arrived at Pickup') setTaskStep((prev) => (prev < 2 ? 2 : prev));
        else if (['Picked Up', 'In Transit'].includes(st)) setTaskStep((prev) => (prev < 4 ? 4 : prev));
        else if (st === 'Out for Delivery') setTaskStep((prev) => (prev < 5 ? 5 : prev));
        else if (st === 'Delivered' || st === 'Cancelled') {
          if (onCompleteJob) onCompleteJob();
        }
      } catch (e) {}
    };
    window.addEventListener('zypergo_refresh_orders', syncJobStatus);
    return () => window.removeEventListener('zypergo_refresh_orders', syncJobStatus);
  }, [activeJob?._id, onCompleteJob]);

  const handleOpenQrModal = async (stage) => {
    if (qrLoading || !activeJob?._id) return;
    setQrLoading(true);
    try {
      const res = await api.post(`/rider/jobs/${activeJob._id}/create-qr`, { stage });
      if (res.data?.success && res.data?.data) {
        setQrModal({ ...res.data.data, stage, paid: false });
      } else {
        alert(res.data?.error || 'Could not generate QR Code');
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to generate Razorpay QR Code');
    } finally {
      setQrLoading(false);
    }
  };

  useEffect(() => {
    if (!qrModal || qrModal.paid || !activeJob?._id) return;
    const savedUser = JSON.parse(localStorage.getItem('zypergo_user') || '{}');
    const riderId = savedUser._id || savedUser.id || '';
    const timer = setInterval(async () => {
      try {
        const res = await api.get(`/rider/jobs/${activeJob._id}/qr-status`, {
          params: {
            qrId: qrModal.qrId,
            qrType: qrModal.qrType,
            stage: qrModal.stage,
            riderId
          }
        });
        if (res.data?.success && res.data?.data?.paid) {
          if (res.data.data.paymentFlow) {
            setPaymentFlowState(res.data.data.paymentFlow);
          }
          setQrModal(prev => prev ? { ...prev, paid: true } : prev);
        }
      } catch {}
    }, 3000);
    return () => clearInterval(timer);
  }, [qrModal, activeJob?._id]);

  const handleConfirmPayment = async (stage, method) => {
    if (confirmingPay) return;
    setConfirmingPay(true);
    try {
      const savedUser = JSON.parse(localStorage.getItem('zypergo_user') || '{}');
      const res = await api.post(`/rider/jobs/${activeJob._id}/confirm-payment`, {
        stage,
        method,
        riderId: savedUser._id || savedUser.id
      });
      if (res.data?.success && res.data?.data?.paymentFlow) {
        setPaymentFlowState(res.data.data.paymentFlow);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to confirm payment');
    } finally {
      setConfirmingPay(false);
    }
  };

  const handleOtpChange = (e) => {
    const digitsOnly = String(e.target.value || '').replace(/\D/g, '').slice(0, 4);
    setOtp(digitsOnly);
    if (e.target.value !== digitsOnly) {
      e.target.value = digitsOnly;
    }
  };

  const handleOtpKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key && e.key.length === 1) {
      const isDigit = /^\d$/.test(e.key);
      const hasSelection = e.target.selectionStart !== e.target.selectionEnd;
      if (!isDigit || (otp.length >= 4 && !hasSelection)) {
        e.preventDefault();
      }
    }
  };
  
  const pushInstantCaptainLocation = (orderId) => {
    if (!orderId || !('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        api.post(`/orders/${orderId}/location`, {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          lng: pos.coords.longitude,
          heading: pos.coords.heading || 0,
          speed: pos.coords.speed ? Math.round(pos.coords.speed * 3.6) : 0
        }).catch(() => {});
      },
      () => {},
      { enableHighAccuracy: true, timeout: 3000, maximumAge: 5000 }
    );
  };

  const updateStatus = async (status, isComplete = false) => {
    if (status === 'Rider On the Way' || status === 'In Transit' || status === 'Out for Delivery') {
      pushInstantCaptainLocation(activeJob?._id);
    }
    setLoading(true);
    try {
      const userStr = localStorage.getItem('zypergo_user');
      const user = userStr ? JSON.parse(userStr) : null;
      
      const payload = { 
        status, 
        reason: exceptionReason || 'Rider action',
        cashCollected: cash || 0,
        parcelCondition,
        userId: user?._id
      };
      
      if (status === 'Picked Up' || status === 'Delivered' || status === 'Source Hub Received' || status === 'Destination Hub Received' || status === 'Failed') {
        payload.otp = otp || '1234'; 
        payload.photoUrl = 'mock-url.jpg'; // Mock photo upload for both success and exceptions
      }

      if (isComplete || status.includes('Hub Received') || status === 'Failed') {
        // Mock GPS capture
        payload.gpsLocation = { lat: 17.4401, lng: 78.3489 };
      }

      const res = await api.post(`/rider/jobs/${activeJob._id}/update-status`, payload);
      
      if (res.data.success) {
        if (isComplete || status === 'Failed' || status === 'Cancelled') {
          setShowExceptionModal(false);
          try {
            if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ORDER_COMPLETED', orderId: activeJob?._id }));
            }
          } catch (e) {}
          onCompleteJob();
        } else {
          // Progress task step based on standard flow
          if (status === 'Arrived at Pickup') setTaskStep(2);
          if (status === 'Picked Up') setTaskStep(4);
          if (status === 'Arrived at Origin Hub') setTaskStep(5);
          if (status === 'Out for Delivery') setTaskStep(5);
          // Notify native Floating Overlay immediately so it stays 100% in sync
          try {
            if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'ORDER_STATUS_SYNC',
                orderId: activeJob?._id,
                status
              }));
            }
          } catch (e) {}
          setOtp(''); // reset OTP for drop
          setCash(''); // reset cash
          setShowExceptionModal(false);
        }
      } else {
        alert(res.data.error || 'Failed to update status.');
      }
    } catch (err) {
      alert(err.response?.data?.details || err.response?.data?.error || 'Network Error');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (nextStep) => {
    setLoading(true);
    try {
      const type = nextStep === 3 ? 'pickup' : 'delivery';
      const res = await api.post(`/rider/jobs/${activeJob._id}/verify-otp`, { otp, type });
      if (res.data.success) {
        setTaskStep(nextStep);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleTranshipment = async () => {
    setLoading(true);
    try {
      const userStr = localStorage.getItem('zypergo_user');
      const user = userStr ? JSON.parse(userStr) : null;
      
      const res = await api.post(`/rider/jobs/${activeJob._id}/transhipment`, { currentRiderId: user?._id });
      if (res.data.success) {
        setGeneratedHandoverOtp(res.data.handoverOtp);
      } else {
        alert('Failed to initiate handover.');
      }
    } catch (err) {
      alert('Network error');
    } finally {
      setLoading(false);
    }
  };

  const pickupPincode = activeJob.pickupLocation?.pincode;
  const dropPincode = activeJob.dropLocation?.pincode;
  
  const pickupParts = (activeJob.pickupLocation?.address || '').toLowerCase().split(',').map(s => s.trim());
  const dropParts = (activeJob.dropLocation?.address || '').toLowerCase().split(',').map(s => s.trim());
  
  // Find common localities/cities (ignoring country, states, and numbers)
  const ignoreList = ['india', 'andhra pradesh', 'telangana', 'karnataka', 'tamil nadu', 'maharashtra'];
  const commonLocalities = pickupParts.filter(part => 
    dropParts.includes(part) && 
    part.length > 3 && 
    isNaN(part) &&
    !ignoreList.includes(part)
  );

  // Consider it the "same region" if pincodes match OR they share a city/locality name
  const isSameRegion = (pickupPincode && dropPincode && pickupPincode === dropPincode) || commonLocalities.length > 0;
  
  // Routing Algorithm: 
  // 1st-mile Outstation Hub Relay drops at Nearest Origin Hub;
  // Last-mile Destination Hub dispatch (Out for Delivery) delivers directly to Customer Final Drop Address.
  const isLastMileDelivery = !!(
    activeJob.metadata?.lastMileRequested ||
    activeJob.status === 'Out for Delivery' ||
    activeJob.trackingHistory?.some(h => h.status === 'Destination Hub Received')
  );
  const isHubDrop = !isLastMileDelivery && (activeJob.deliveryMode === 'HUB_RELAY' || (activeJob.metadata?.deliveryType === 'Intercity Hub-and-Spoke' && !isSameRegion));
  const isDirectDedicated = activeJob.deliveryMode === 'DIRECT_OUTSTATION' || activeJob.deliveryMode === 'DIRECT_DEDICATED';
  const sHub = activeJob.metadata?.sourceHub;
  const rawHubLat = sHub?.address?.lat ?? sHub?.lat;
  const rawHubLng = sHub?.address?.lng ?? sHub?.lng;
  const sourceHubLat = (rawHubLat !== undefined && rawHubLat !== null && !isNaN(Number(rawHubLat)) && Number(rawHubLat) !== 0) ? Number(rawHubLat) : null;
  const sourceHubLng = (rawHubLng !== undefined && rawHubLng !== null && !isNaN(Number(rawHubLng)) && Number(rawHubLng) !== 0) ? Number(rawHubLng) : null;
  const sourceHubCity = sHub?.address?.city ?? sHub?.city;
  const sourceHubAddr = [
    sHub?.name,
    sHub?.address?.line1 || sHub?.addressLine1,
    sourceHubCity,
    sHub?.address?.state,
    sHub?.address?.pincode
  ].filter(Boolean).join(', ') || 'ZyperGo Hub';
  const sourceHubPhone = sHub?.contactDetails?.phone ?? sHub?.managerPhone;

  // Hub Handoff QR + Manual Code (ONLY for Hub Drop orders, never for within-city direct deliveries)
  const hubHandoffCode = isHubDrop
    ? (activeJob.hubHandoffCode || `HUB-${String(activeJob.trackingId || activeJob._id || '').slice(-6).toUpperCase()}`)
    : '';
  const hubQrPayload = isHubDrop
    ? JSON.stringify({
        trackingId: activeJob.trackingId,
        code: hubHandoffCode
      })
    : '';

  // Real-time listener: when Hub staff scans the Rider QR or enters the Handoff Code & accepts the order
  useEffect(() => {
    if (!isHubDrop || !activeJob?._id || hubHandoffAccepted) return;
    if (taskStep < 4) return;

    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    const socket = io(socketUrl, { transports: ['websocket', 'polling'] });
    const savedUser = JSON.parse(localStorage.getItem('zypergo_user') || '{}');
    const riderId = savedUser._id || savedUser.id;

    socket.on('connect', () => {
      if (riderId) socket.emit('join_rider', { riderId });
      if (activeJob.trackingId || activeJob._id) {
        socket.emit('join_tracking', { trackingId: activeJob.trackingId, orderId: activeJob._id });
      }
      if (activeJob._id) socket.emit('join_order', { orderId: activeJob._id });
    });

    const handleHubAccepted = (payload) => {
      const matchesOrder =
        (payload?.bookingId && String(payload.bookingId) === String(activeJob._id)) ||
        (payload?.trackingId && payload.trackingId === activeJob.trackingId);
      if (!matchesOrder) return;
      if (payload?.status && payload.status !== 'Source Hub Received') return;

      setHubHandoffAccepted(true);
      try {
        if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ORDER_COMPLETED', orderId: activeJob._id }));
        }
      } catch (_) {}
      setTimeout(() => {
        onCompleteJob();
      }, 1600);
    };

    socket.on('hub_handoff_completed', handleHubAccepted);
    socket.on('order_status_update', handleHubAccepted);

    return () => {
      socket.off('hub_handoff_completed', handleHubAccepted);
      socket.off('order_status_update', handleHubAccepted);
      socket.disconnect();
    };
  }, [isHubDrop, activeJob?._id, activeJob?.trackingId, taskStep, hubHandoffAccepted, onCompleteJob]);

  return (
    <div className="h-full bg-transparent font-sans flex flex-col relative rounded-[2rem]">
      {/* Fixed Header */}
      <header className="bg-white/40 backdrop-blur-md border-b border-white/60 p-5 z-10 sticky top-0 rounded-t-[2rem]">
        <div className="flex justify-between items-center mb-2">
          <span className="bg-gradient-to-r from-[#FFB703] to-amber-500 text-white shadow-sm text-[10px] font-black px-2.5 py-1 rounded-lg tracking-widest uppercase">
            Active Job
          </span>
          <div className="text-right">
            <span className="text-2xl text-[#006D77] font-black tracking-tight">
              ₹{activeJob.pricing?.riderPayout || Math.round((activeJob.pricing?.total || 800) * 0.80)}
            </span>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-0.5">
              {isHubDrop ? 'Hub Drop Payout' : 'Your Payout'}
            </p>
          </div>
        </div>
        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">ID: <span className="font-mono text-slate-700">{activeJob.trackingId}</span></p>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 p-4 overflow-y-auto">
        <div className="max-w-2xl mx-auto space-y-6 pb-32">

          {/* Job Details Card (Always visible) */}
          <div className="bg-white/60 backdrop-blur-xl rounded-[2rem] shadow-[0_4px_20px_-4px_rgba(0,0,0,0.04)] p-5 border border-white/60 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-[#006D77]/5 to-transparent rounded-bl-full -z-10"></div>
            <div className="flex items-center justify-between border-b border-white/60 pb-3 mb-4">
              <h3 className="font-black text-slate-900 text-lg">Job Details</h3>
              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                {activeJob.metadata?.vehicleType || 'Cargo'}
              </span>
            </div>

            {isDirectDedicated && (
              <div className="mb-3 px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200 text-[#0052CC] text-xs font-black flex items-center gap-2">
                <span>🚚 Non-Stop Direct Highway Delivery (No Hub stops required)</span>
              </div>
            )}

            {activeJob.helpers?.needed && (
              <div className="mb-3 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-black flex items-center gap-2">
                <span>🛠️ Labour Assistance: {activeJob.helpers.count} Helper(s) ({activeJob.helpers.workType})</span>
              </div>
            )}
            <div className="space-y-4 text-sm">
              <div className="flex gap-3">
                <div className="w-6 flex flex-col items-center">
                  <MapPin size={16} className="text-[#006D77]" />
                  <div className="w-0.5 h-full bg-slate-200 my-1"></div>
                </div>
                <div className="pb-4">
                  <p className="text-xs font-bold text-slate-400 uppercase">Pickup Location</p>
                  <p className="font-bold text-slate-800">{activeJob.pickupLocation?.address}</p>
                  <p className="text-slate-500 flex items-center gap-1 mt-1 mb-2"><Phone size={14}/> {activeJob.sender?.phone || 'Customer Phone'}</p>
                  {taskStep < 2 && (
                    <button 
                      onClick={() => openTurnByTurnNavigation({
                        lat: activeJob.pickupLocation?.lat,
                        lng: activeJob.pickupLocation?.lng,
                        address: activeJob.pickupLocation?.address || '',
                        orderId: activeJob._id,
                        orderNumber: activeJob.trackingId || activeJob._id?.slice(-6)?.toUpperCase(),
                        customerName: activeJob.sender?.name || activeJob.customerName || 'Customer',
                        status: activeJob.status
                      })}
                      className="px-4 py-2 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-xl text-xs font-black flex items-center gap-1 w-fit transition-colors"
                    >
                      <Navigation size={14}/> Get Directions
                    </button>
                  )}
                  {activeJob.preferences?.handlingNotes && (
                    <p className="text-slate-500 flex items-center gap-1 mt-1 text-xs italic"><FileText size={14}/> {activeJob.preferences.handlingNotes}</p>
                  )}
                </div>
              </div>
              <div className="flex gap-3">
                <div className="w-6 flex flex-col items-center">
                  <MapPin size={16} className={isHubDrop ? "text-[#FFB703]" : "text-green-600"} />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase">{isHubDrop ? 'Drop to Source Hub (Hub Relay)' : 'Delivery Location'}</p>
                  <p className="font-bold text-slate-800">{isHubDrop ? `${sHub?.name || 'Nearest ZyperGo Hub'}${sourceHubCity ? `, ${sourceHubCity}` : ''}` : activeJob.dropLocation?.address}</p>
                  {isHubDrop && activeJob.dropLocation?.address && (
                    <p className="text-[11px] font-semibold text-amber-700 mt-0.5">Final Dest (via Hub): {activeJob.dropLocation.address}</p>
                  )}
                  {isHubDrop ? (
                    <p className="text-slate-500 flex items-center gap-1 mt-1"><Phone size={14}/> {sourceHubPhone || 'Hub Manager'}</p>
                  ) : (
                    <div className="mt-1.5 space-y-1.5">
                      {activeJob.receiver?.name && (
                        <p className="text-xs font-bold text-slate-600">Receiver: {activeJob.receiver.name}</p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        {activeJob.receiver?.phone && (
                          <a
                            href={`tel:${activeJob.receiver.phone}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-black transition-colors"
                          >
                            <Phone size={13} /> Call 1: {activeJob.receiver.phone}
                          </a>
                        )}
                        {activeJob.receiver?.alternatePhone && (
                          <a
                            href={`tel:${activeJob.receiver.alternatePhone}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0052CC] text-xs font-black transition-colors"
                          >
                            <Phone size={13} /> Call 2: {activeJob.receiver.alternatePhone}
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                  <p className="text-slate-500 flex items-center gap-1 mt-1 mb-2 text-xs font-bold"><CreditCard size={14}/> Pay Mode: {pf?.payment_mode || activeJob.payment?.mode}</p>
                  {pf && (pf.pickup_charge > 0 || pf.last_mile_charge > 0 || pf.shipment_charge > 0) && (
                    <div className="mb-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                      {taskStep < 3 ? (
                        <>
                          <div className="flex justify-between font-bold text-slate-800">
                            <span>Origin Pickup Charge (Sender)</span>
                            <span className="text-[#006D77]">₹{pf.pickup_charge}</span>
                          </div>
                          {pf.pickup_payment?.status === 'PAID' ? (
                            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                              <CheckCircle size={12} /> Paid ({pf.pickup_payment.method})
                            </div>
                          ) : (
                            <div className="flex gap-1.5">
                              <button type="button" disabled={confirmingPay} onClick={() => handleConfirmPayment('PICKUP', 'CASH')} className="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[11px] cursor-pointer disabled:opacity-50">
                                Cash Paid
                              </button>
                              <button type="button" disabled={confirmingPay || qrLoading} onClick={() => handleOpenQrModal('PICKUP')} className="flex-1 py-1.5 rounded-lg bg-[#0052CC] text-white font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50">
                                <QrCode size={12} /> {qrLoading ? 'Loading...' : 'Show QR'}
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        <>
                          <div className="flex justify-between font-bold text-slate-800">
                            <span>
                              {pf.payment_mode === 'TO_PAY' ? 'Collect from Receiver (Shipment + Last-Mile)' : 'Collect from Receiver (Last-Mile Only)'}
                            </span>
                            <span className="text-[#006D77]">
                              ₹{pf.payment_mode === 'TO_PAY' ? (pf.shipment_charge + pf.last_mile_charge) : pf.last_mile_charge}
                            </span>
                          </div>
                          {pf.last_mile_payment?.status === 'PAID' ? (
                            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                              <CheckCircle size={12} /> Paid ({pf.last_mile_payment.method})
                            </div>
                          ) : (
                            <div className="flex gap-1.5">
                              <button type="button" disabled={confirmingPay} onClick={() => handleConfirmPayment('DELIVERY', 'CASH')} className="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[11px] cursor-pointer disabled:opacity-50">
                                Cash Paid
                              </button>
                              <button type="button" disabled={confirmingPay || qrLoading} onClick={() => handleOpenQrModal('DELIVERY')} className="flex-1 py-1.5 rounded-lg bg-[#0052CC] text-white font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50">
                                <QrCode size={12} /> {qrLoading ? 'Loading...' : 'Show Payment QR'}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                  {taskStep >= 4 && (
                    <button 
                      onClick={() => openTurnByTurnNavigation({
                        lat: isHubDrop ? sourceHubLat : activeJob.dropLocation?.lat,
                        lng: isHubDrop ? sourceHubLng : activeJob.dropLocation?.lng,
                        address: isHubDrop ? sourceHubAddr : (activeJob.dropLocation?.address || ''),
                        orderId: activeJob._id,
                        orderNumber: activeJob.trackingId || activeJob._id?.slice(-6)?.toUpperCase(),
                        customerName: activeJob.receiver?.name || activeJob.customerName || 'Customer',
                        status: activeJob.status
                      })}
                      className="px-4 py-2 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-xl text-xs font-black flex items-center gap-1 w-fit transition-colors"
                    >
                      <Navigation size={14}/> Get Directions
                    </button>
                  )}
                </div>
              </div>
            </div>
            
            <div className="mt-5 p-4 bg-white/50 backdrop-blur-sm rounded-2xl border border-white/60 grid grid-cols-2 gap-4 shadow-sm">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Category</p>
                <p className="font-black text-slate-800 text-base">{activeJob.packageDetails?.category}</p>
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Weight</p>
                <p className="font-black text-slate-800 text-base">{activeJob.packageDetails?.weight} kg</p>
              </div>
            </div>

            {activeJob.photos?.parcelUrl && (
              <div className="mt-3 p-3 bg-white/70 backdrop-blur-sm rounded-2xl border border-white/80 shadow-xs">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                  📦 Customer Parcel Photo
                </p>
                <img 
                  src={activeJob.photos.parcelUrl} 
                  alt="Customer Parcel" 
                  className="w-full h-40 object-cover rounded-xl border border-slate-200"
                />
              </div>
            )}
          </div>

          {/* Dynamic Task Action Card */}
          <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgba(0,0,0,0.06)] border border-slate-100 p-4 md:p-6 relative">
            <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-br from-[#006D77]/10 to-transparent rounded-full blur-3xl -z-10 translate-x-1/3 -translate-y-1/3 pointer-events-none"></div>

            {taskStep === 1 && (
              <div className="text-center animate-in fade-in zoom-in-95 duration-300">
                <div className="w-14 h-14 bg-gradient-to-br from-blue-100 to-blue-50 text-blue-500 rounded-full flex items-center justify-center mx-auto mb-3 shadow-inner border border-blue-100">
                  <Navigation size={26} />
                </div>
                <h2 className="text-xl font-black text-slate-900 mb-1 tracking-tight">Pickup Journey</h2>
                <p className="text-slate-500 text-xs mb-5 font-medium">Head to the sender's location.</p>
                <button 
                  onClick={() => {
                    updateStatus('Rider On the Way');
                    openTurnByTurnNavigation({
                      lat: activeJob.pickupLocation?.lat,
                      lng: activeJob.pickupLocation?.lng,
                      address: activeJob.pickupLocation?.address || '',
                      orderId: activeJob._id,
                      orderNumber: activeJob.trackingId || activeJob._id?.slice(-6)?.toUpperCase(),
                      customerName: activeJob.sender?.name || activeJob.customerName || 'Customer',
                      status: 'Rider On the Way'
                    });
                  }}
                  className="w-full bg-black hover:bg-slate-800 text-[#FFB703] font-black py-3.5 px-4 rounded-2xl text-xs sm:text-sm flex justify-center items-center gap-2 shadow-md transition-all active:scale-[0.98] mb-3 border border-[#FFB703]/30 cursor-pointer"
                >
                  <Navigation size={16} className="text-[#FFB703] shrink-0" />
                  <span className="truncate">GO TO PICKUP LOCATION (GOOGLE MAPS)</span>
                </button>

                <button 
                  onClick={() => updateStatus('Arrived at Pickup')} 
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-purple-700 to-indigo-800 text-white font-black py-3.5 px-4 rounded-2xl text-xs sm:text-sm flex justify-center items-center gap-2 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.5)] transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  <span className="truncate">ARRIVED AT PICKUP LOCATION</span>
                  <ArrowRight size={17} className="shrink-0" />
                </button>

                <button 
                  onClick={() => { setExceptionType('Cancelled'); setShowExceptionModal(true); }} 
                  className="mt-4 text-red-500 font-bold text-xs hover:text-red-600 transition-colors bg-red-50 px-4 py-2 rounded-lg cursor-pointer"
                >
                  Cancel Job
                </button>
              </div>
            )}

            {taskStep === 2 && (
              <div className="text-center animate-in fade-in zoom-in-95 duration-300">
                <div className="w-20 h-20 bg-gradient-to-br from-amber-100 to-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner border border-amber-100">
                  <Key size={36} />
                </div>
                <h2 className="text-2xl font-black text-slate-900 mb-2 tracking-tight">Pickup Verification</h2>
                <p className="text-slate-500 text-sm mb-8 font-medium">Ask the sender for the 4-digit OTP.</p>
                
                <input 
                  type="tel" 
                  inputMode="numeric" 
                  pattern="[0-9]*" 
                  maxLength={4} 
                  autoComplete="one-time-code" 
                  value={otp} 
                  onChange={handleOtpChange} 
                  onKeyDown={handleOtpKeyDown} 
                  placeholder="----" 
                  className="w-full text-center text-4xl tracking-[1em] font-black py-6 px-4 bg-white/60 backdrop-blur-sm border border-white/60 shadow-inner rounded-2xl focus:border-[#006D77] focus:ring-4 focus:ring-[#006D77]/10 focus:bg-white outline-none mb-6 transition-all"
                />
                
                <button 
                  onClick={async () => {
                    await verifyOtp(3);
                    openTurnByTurnNavigation({
                      lat: isHubDrop ? sourceHubLat : activeJob.dropLocation?.lat,
                      lng: isHubDrop ? sourceHubLng : activeJob.dropLocation?.lng,
                      address: isHubDrop ? sourceHubAddr : (activeJob.dropLocation?.address || ''),
                      orderId: activeJob._id,
                      orderNumber: activeJob.trackingId || activeJob._id?.slice(-6)?.toUpperCase(),
                      customerName: activeJob.receiver?.name || activeJob.customerName || 'Customer',
                      status: 'Out for Delivery'
                    });
                  }} 
                  disabled={otp.length !== 4 || loading}
                  className="w-full bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-black py-4.5 rounded-2xl text-base shadow-md hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:hover:translate-y-0 mb-4 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Navigation size={18} />
                  <span>START RIDE (TO DROP LOCATION)</span>
                </button>

                <button 
                  onClick={() => { setExceptionType('Failed'); setShowExceptionModal(true); }} 
                  className="text-red-500 font-bold text-sm hover:text-red-600 transition-colors bg-red-50 px-4 py-2 rounded-lg"
                >
                  Report Issue (Pickup Failed)
                </button>
              </div>
            )}

            {taskStep === 3 && (
              <div className="text-center animate-in fade-in zoom-in-95 duration-300">
                <div className="w-20 h-20 bg-gradient-to-br from-slate-100 to-white text-slate-600 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner border border-slate-100">
                  <ScanBarcode size={36} />
                </div>
                <h2 className="text-2xl font-black text-slate-900 mb-2 tracking-tight">Package Intake</h2>
                <p className="text-slate-500 text-sm mb-8 font-medium">Scan the barcode and take a photo of the package.</p>
                
                <button 
                  onClick={() => setBarcodeScanned(true)}
                  className={`w-full ${barcodeScanned ? 'border border-emerald-500 bg-emerald-50 text-emerald-700 shadow-inner' : 'border border-white/60 bg-white/60 backdrop-blur-sm shadow-sm hover:shadow-md hover:bg-white text-slate-600'} rounded-2xl p-5 mb-4 transition-all flex items-center justify-center gap-3 font-bold`}
                >
                   {barcodeScanned ? <CheckCircle size={24} /> : <ScanBarcode size={24} />}
                   {barcodeScanned ? 'Barcode Scanned ✓' : 'Scan Package Barcode'}
                </button>

                <button 
                  onClick={() => setPhotoCaptured(true)}
                  className={`w-full ${photoCaptured ? 'border border-emerald-500 bg-emerald-50 text-emerald-700 shadow-inner' : 'border border-white/60 bg-white/60 backdrop-blur-sm shadow-sm hover:shadow-md hover:bg-white text-slate-600'} rounded-2xl p-5 mb-6 transition-all flex items-center justify-center gap-3 font-bold`}
                >
                   {photoCaptured ? <CheckCircle size={24} /> : <Camera size={24} />}
                   {photoCaptured ? 'Proof Photo Captured ✓' : 'Capture Proof Photo'}
                </button>
                
                <div className="mb-8 text-left bg-white/50 backdrop-blur-sm border border-white/60 p-4 rounded-2xl shadow-sm">
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Package Condition Verification</p>
                  <select 
                    value={parcelCondition}
                    onChange={(e) => setParcelCondition(e.target.value)}
                    className="w-full p-4 border border-white/60 bg-white/80 rounded-xl focus:outline-none focus:border-[#006D77] focus:ring-4 focus:ring-[#006D77]/10 font-bold text-slate-700 shadow-inner transition-all appearance-none"
                  >
                    <option value="Good">Good (Intact)</option>
                    <option value="Damaged">Damaged / Torn</option>
                    <option value="Poor Packaging">Poorly Packaged / Loose</option>
                  </select>
                </div>

                {activeJob.payment?.payer === 'Sender' && (
                  <div className="mb-8 p-5 bg-gradient-to-br from-emerald-50 to-green-50/30 border border-emerald-100 rounded-2xl shadow-inner relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-bl-full -z-10"></div>
                    <p className="text-[10px] font-black text-emerald-700 uppercase tracking-widest mb-2">Collect Payment</p>
                    <p className="text-3xl font-black text-emerald-600 mb-4 tracking-tight">₹{activeJob.pricing?.total}</p>
                    <div className="flex items-center shadow-sm rounded-xl overflow-hidden">
                      <div className="w-12 h-12 bg-white flex items-center justify-center text-slate-400 border border-r-0 border-white/60"><Banknote size={20}/></div>
                      <input type="number" placeholder="Amount collected" value={cash} onChange={(e) => setCash(e.target.value)} className="w-full h-12 px-3 bg-white/80 border border-white/60 focus:ring-2 focus:ring-emerald-500 outline-none text-base font-black text-slate-800" />
                    </div>
                  </div>
                )}

                {((pf?.pickup_charge || 0) > 0 && pf?.pickup_payment?.status !== 'PAID') && (
                  <p className="text-[11px] font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 mb-3">
                    Confirm Pickup Payment (Cash / UPI) above before starting the ride.
                  </p>
                )}

                <button 
                  onClick={() => updateStatus('Picked Up')} 
                  disabled={loading || ((pf?.pickup_charge || 0) > 0 && pf?.pickup_payment?.status !== 'PAID')}
                  className="w-full bg-gradient-to-r from-[#006D77] to-teal-700 text-white font-black py-4.5 rounded-2xl text-lg shadow-[0_8px_20px_-6px_rgba(0,109,119,0.5)] hover:shadow-[0_12px_25px_-6px_rgba(0,109,119,0.6)] hover:-translate-y-1 transition-all disabled:opacity-50"
                >
                  Confirm Pickup & Start Trip
                </button>
              </div>
            )}

            {taskStep === 4 && (
              <div className="text-center animate-in fade-in zoom-in-95 duration-300">
                <div className="w-20 h-20 bg-gradient-to-br from-purple-100 to-fuchsia-50 text-purple-600 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner border border-purple-100">
                  <Package size={36} />
                </div>
                <h2 className="text-2xl font-black text-slate-900 mb-2 tracking-tight">Drop Journey</h2>
                <p className="text-slate-500 text-sm mb-8 font-medium">Head to the {isHubDrop ? 'Source Hub' : 'Delivery Address'}.</p>
                
                <div className="bg-white/60 backdrop-blur-sm border border-white/60 p-5 rounded-2xl mb-8 shadow-sm">
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Payment Collection Info</p>
                  <p className="text-3xl font-black text-[#006D77] tracking-tight">₹{activeJob.pricing?.total}</p>
                  <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest mt-2 bg-slate-100 inline-block px-3 py-1 rounded-lg">Status: {activeJob.payment?.status}</p>
                </div>

                <button 
                  onClick={() => {
                    updateStatus('In Transit');
                    openTurnByTurnNavigation({
                      lat: isHubDrop ? sourceHubLat : activeJob.dropLocation?.lat,
                      lng: isHubDrop ? sourceHubLng : activeJob.dropLocation?.lng,
                      address: isHubDrop ? sourceHubAddr : (activeJob.dropLocation?.address || ''),
                      orderId: activeJob._id,
                      orderNumber: activeJob.trackingId || activeJob._id?.slice(-6)?.toUpperCase(),
                      customerName: isHubDrop ? (sHub?.name || 'ZyperGo Source Hub') : (activeJob.receiver?.name || activeJob.customerName || 'Customer'),
                      status: 'In Transit'
                    });
                  }}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-4 rounded-2xl text-sm sm:text-base flex justify-center items-center gap-2 mb-3 shadow-md transition-all active:scale-[0.98] cursor-pointer"
                >
                  <Navigation size={18} />
                  <span>{isHubDrop ? 'GO TO NEAREST HUB' : 'START TO DELIVERY LOCATION'}</span>
                </button>

                <button 
                  onClick={() => {
                    if (isHubDrop) {
                      updateStatus('Arrived at Origin Hub');
                    } else {
                      updateStatus('Out for Delivery');
                    }
                  }} 
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-[#0F172A] to-slate-800 text-white font-black py-4 rounded-2xl text-sm sm:text-base flex justify-center items-center gap-2 mb-4 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.5)] hover:shadow-[0_12px_25px_-6px_rgba(15,23,42,0.6)] hover:-translate-y-0.5 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isHubDrop ? <QrCode size={18} /> : null}
                  <span>{isHubDrop ? 'ARRIVED AT HUB' : 'REACHED DELIVERY LOCATION'}</span> <ArrowRight size={18}/>
                </button>
                
                <button 
                  onClick={() => { setTaskStep(7); setTranshipmentMode(true); }}
                  disabled={loading}
                  className="w-full bg-transparent border border-slate-300 text-slate-600 font-bold py-3.5 rounded-2xl text-sm flex justify-center items-center gap-2 hover:bg-slate-50 transition-colors"
                >
                  Initiate Transhipment Handover
                </button>
              </div>
            )}

            {taskStep === 5 && isHubDrop && (
              <div className="text-center animate-in fade-in zoom-in-95 duration-300">
                {hubHandoffAccepted ? (
                  <div className="py-8">
                    <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner">
                      <CheckCircle size={40} />
                    </div>
                    <h2 className="text-2xl font-black text-emerald-700 mb-2">Accepted by Hub!</h2>
                    <p className="text-slate-500 text-sm font-medium">
                      Hub staff scanned and received parcel <span className="font-mono font-bold text-slate-800">{activeJob.trackingId}</span>. Completing your trip...
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="w-16 h-16 bg-gradient-to-br from-teal-100 to-emerald-50 text-[#006D77] rounded-full flex items-center justify-center mx-auto mb-3 shadow-inner border border-teal-100">
                      <QrCode size={32} />
                    </div>
                    <h2 className="text-2xl font-black text-slate-900 mb-1 tracking-tight">Hub Handoff QR</h2>
                    <p className="text-slate-500 text-xs sm:text-sm mb-5 font-medium">
                      Show this QR code to <span className="font-bold text-slate-700">{sHub?.name || 'Source Hub'}</span> staff, or give them the Handoff Code below to receive this parcel.
                    </p>

                    {/* OPTION 1 (TOP): Scannable QR Code */}
                    <div className="bg-white border-2 border-[#006D77]/20 rounded-3xl p-5 shadow-md inline-flex flex-col items-center mb-4">
                      <span className="text-[10px] font-black uppercase tracking-widest text-[#006D77] bg-teal-50 px-3 py-1 rounded-full mb-3">
                        Option 1 • Scan QR Code
                      </span>
                      <div className="p-2 bg-white rounded-2xl border border-slate-100">
                        <HubQrCode value={hubQrPayload} size={200} />
                      </div>
                      <p className="text-[11px] font-mono font-bold text-slate-500 mt-2.5">
                        {activeJob.trackingId}
                      </p>
                    </div>

                    {/* OPTION 2 (BOTTOM): Manual Handoff Code */}
                    <div className="bg-gradient-to-br from-amber-50 to-orange-50/50 border border-amber-200 rounded-2xl p-4 mb-5 text-left">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[10px] font-black uppercase tracking-widest text-amber-700">
                          Option 2 • Hub Handoff Code
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              navigator.clipboard?.writeText(hubHandoffCode);
                              setCopiedHandoffCode(true);
                              setTimeout(() => setCopiedHandoffCode(false), 2000);
                            } catch (_) {}
                          }}
                          className="text-[11px] font-bold text-[#006D77] bg-white border border-teal-200 px-2.5 py-1 rounded-lg flex items-center gap-1 hover:bg-teal-50 cursor-pointer"
                        >
                          {copiedHandoffCode ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
                        </button>
                      </div>
                      <div className="font-mono text-2xl sm:text-3xl font-black tracking-[0.2em] text-slate-900 text-center bg-white rounded-xl py-3 border border-amber-200/80 shadow-inner select-all">
                        {hubHandoffCode}
                      </div>
                      <p className="text-[11px] text-slate-500 font-medium text-center mt-2">
                        Hub staff can enter this code or Tracking ID to view A-to-Z order & payment details.
                      </p>
                    </div>

                    {/* Live Waiting Indicator */}
                    <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#006D77] bg-teal-50 border border-teal-100 rounded-xl py-2.5 px-4 mb-4">
                      <Loader2 size={14} className="animate-spin" />
                      <span>Waiting for Hub Staff to scan & accept parcel...</span>
                    </div>

                    <button
                      onClick={() => { setExceptionType('Failed'); setShowExceptionModal(true); }}
                      className="text-red-500 font-bold text-xs hover:text-red-600 transition-colors bg-red-50 px-4 py-2 rounded-lg"
                    >
                      Report Issue (Hub Handoff Failed)
                    </button>
                  </>
                )}
              </div>
            )}

            {taskStep === 5 && !isHubDrop && (
              <div className="text-center animate-in fade-in zoom-in-95 duration-300">
                <div className="w-20 h-20 bg-gradient-to-br from-amber-100 to-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner border border-amber-100">
                  <Key size={36} />
                </div>
                <h2 className="text-2xl font-black text-slate-900 mb-2 tracking-tight">Delivery Verification</h2>
                <p className="text-slate-500 text-sm mb-8 font-medium">Ask the {isHubDrop ? 'Hub Staff' : 'Receiver'} for the 4-digit OTP.</p>
                
                <input 
                  type="tel" 
                  inputMode="numeric" 
                  pattern="[0-9]*" 
                  maxLength={4} 
                  autoComplete="one-time-code" 
                  value={otp} 
                  onChange={handleOtpChange} 
                  onKeyDown={handleOtpKeyDown} 
                  placeholder="----" 
                  className="w-full text-center text-4xl tracking-[1em] font-black py-6 px-4 bg-white/60 backdrop-blur-sm border border-white/60 shadow-inner rounded-2xl focus:border-[#006D77] focus:ring-4 focus:ring-[#006D77]/10 focus:bg-white outline-none mb-6 transition-all"
                />
                
                <button 
                  onClick={() => verifyOtp(6)} 
                  disabled={otp.length !== 4 || loading}
                  className="w-full bg-gradient-to-r from-[#006D77] to-teal-700 text-white font-black py-4.5 rounded-2xl text-lg shadow-[0_8px_20px_-6px_rgba(0,109,119,0.5)] hover:shadow-[0_12px_25px_-6px_rgba(0,109,119,0.6)] hover:-translate-y-1 transition-all disabled:opacity-50 disabled:hover:translate-y-0 mb-4"
                >
                  Verify OTP
                </button>

                <button 
                  onClick={() => { setExceptionType('Failed'); setShowExceptionModal(true); }} 
                  className="text-red-500 font-bold text-sm hover:text-red-600 transition-colors bg-red-50 px-4 py-2 rounded-lg"
                >
                  Report Issue (Delivery Failed)
                </button>
              </div>
            )}

            {taskStep === 6 && (
              <div className="text-center animate-in fade-in zoom-in-95 duration-300">
                <div className="w-20 h-20 bg-gradient-to-br from-slate-100 to-white text-slate-600 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner border border-slate-100">
                  <Camera size={36} />
                </div>
                <h2 className="text-2xl font-black text-slate-900 mb-2 tracking-tight">Capture Signature & Photo</h2>
                <p className="text-slate-500 text-sm mb-8 font-medium">Take a clear photo of the delivered package and capture receiver signature. GPS location is captured automatically.</p>
                
                <button 
                  onClick={() => setPhotoCaptured(true)}
                  className={`w-full ${photoCaptured ? 'border border-emerald-500 bg-emerald-50 text-emerald-700 shadow-inner' : 'border border-white/60 bg-white/60 backdrop-blur-sm shadow-sm hover:shadow-md hover:bg-white text-slate-600'} rounded-2xl p-6 mb-8 transition-all flex items-center justify-center gap-3 font-bold`}
                >
                   {photoCaptured ? <CheckCircle size={24} /> : <Upload size={24} />}
                   {photoCaptured ? 'Proof Uploaded ✓' : 'Capture Proof Photo / Signature'}
                </button>

                {activeJob.payment?.payer === 'Receiver' && (
                  <div className="mb-8 p-5 bg-gradient-to-br from-emerald-50 to-green-50/30 border border-emerald-100 rounded-2xl shadow-inner relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-bl-full -z-10"></div>
                    <p className="text-[10px] font-black text-emerald-700 uppercase tracking-widest mb-2">Collect Payment</p>
                    <p className="text-3xl font-black text-emerald-600 mb-4 tracking-tight">₹{activeJob.pricing?.total}</p>
                    <div className="flex items-center shadow-sm rounded-xl overflow-hidden">
                      <div className="w-12 h-12 bg-white flex items-center justify-center text-slate-400 border border-r-0 border-white/60"><Banknote size={20}/></div>
                      <input type="number" placeholder="Amount collected" value={cash} onChange={(e) => setCash(e.target.value)} className="w-full h-12 px-3 bg-white/80 border border-white/60 focus:ring-2 focus:ring-emerald-500 outline-none text-base font-black text-slate-800" />
                    </div>
                  </div>
                )}

                {(!isHubDrop && (((pf?.last_mile_charge || 0) > 0 && pf?.last_mile_payment?.status !== 'PAID') || (pf?.payment_mode === 'TO_PAY' && (pf?.shipment_charge || 0) > 0 && pf?.shipment_payment?.status !== 'PAID'))) && (
                  <p className="text-[11px] font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 mb-3">
                    Confirm Destination Delivery Payment (Cash / UPI) above before completing delivery.
                  </p>
                )}

                <button 
                  onClick={() => updateStatus(isHubDrop ? 'Source Hub Received' : 'Delivered', true)} 
                  disabled={loading || (!isHubDrop && (((pf?.last_mile_charge || 0) > 0 && pf?.last_mile_payment?.status !== 'PAID') || (pf?.payment_mode === 'TO_PAY' && (pf?.shipment_charge || 0) > 0 && pf?.shipment_payment?.status !== 'PAID')))}
                  className="w-full bg-gradient-to-r from-emerald-500 to-green-600 text-white font-black py-4.5 rounded-2xl text-lg flex justify-center items-center gap-2 shadow-[0_8px_20px_-6px_rgba(16,185,129,0.5)] hover:shadow-[0_12px_25px_-6px_rgba(16,185,129,0.6)] hover:-translate-y-1 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <span>{isHubDrop ? 'DELIVERED TO ORIGIN HUB' : 'DELIVERED PARCEL'}</span> <CheckCircle size={20}/>
                </button>
              </div>
            )}

            {taskStep === 7 && transhipmentMode && (
              <div className="text-center animate-in fade-in zoom-in-95">
                <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <MapPin size={32} />
                </div>
                <h2 className="text-xl font-bold text-slate-900 mb-2">Transhipment Handover</h2>
                
                {generatedHandoverOtp ? (
                  <div className="mb-6">
                    <p className="text-slate-500 text-sm mb-4">Show this OTP to the new Rider to securely transfer custody.</p>
                    <div className="text-5xl font-black text-[#006D77] tracking-[0.5em] text-center bg-teal-50 border border-teal-200 py-6 rounded-2xl shadow-inner mb-6">
                      {generatedHandoverOtp}
                    </div>
                    <button 
                      onClick={() => onCompleteJob()} 
                      className="w-full bg-slate-900 text-white font-bold py-4 rounded-xl text-lg mb-4 hover:bg-slate-800 transition-colors"
                    >
                      Close and wait for Acceptance
                    </button>
                  </div>
                ) : (
                  <div className="mb-6">
                    <p className="text-slate-500 text-sm mb-6">Initiate a secure handover to another Rider.</p>
                    <button 
                      onClick={handleTranshipment} 
                      disabled={loading}
                      className="w-full bg-[#006D77] text-white font-bold py-4 rounded-xl text-lg mb-4"
                    >
                      Generate Handover OTP
                    </button>
                  </div>
                )}
                
                {!generatedHandoverOtp && (
                  <button onClick={() => { setTaskStep(4); setTranshipmentMode(false); }} className="text-slate-500 font-bold text-sm hover:underline">
                    Cancel Transhipment
                  </button>
                )}
              </div>
            )}

          </div>

        </div>
      </main>

      {/* Exception (NDR) Modal */}
      {showExceptionModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[9999] flex flex-col justify-center items-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl p-5 w-full max-w-sm my-auto max-h-[82vh] flex flex-col border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0 mb-2">
              <h3 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                <XCircle className="text-red-500" size={20} /> Report Issue
              </h3>
              <button 
                type="button"
                onClick={() => setShowExceptionModal(false)}
                className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 transition-colors text-xs font-black cursor-pointer"
              >
                ✕
              </button>
            </div>
            
            {/* Scrollable Modal Content */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-2.5 py-1">
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Please select the reason why this task cannot be completed. This will be logged for operations.
              </p>
              
              <div className="space-y-2">
                {['Customer Unavailable', 'Parcel Not Ready / Unpacked', 'Prohibited Item Detected', 'Wrong Address Provided', 'Payment Not Ready', 'Customer Cancelled'].map(reason => (
                  <button 
                    key={reason}
                    type="button"
                    onClick={() => setExceptionReason(reason)}
                    className={`w-full text-left p-3 rounded-xl border ${exceptionReason === reason ? 'border-red-500 bg-red-50 text-red-700 shadow-xs ring-2 ring-red-100' : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'} font-bold text-xs transition-all`}
                  >
                    {reason}
                  </button>
                ))}
              </div>

              <div className="border border-dashed border-slate-300 rounded-xl p-3 bg-slate-50 cursor-pointer flex items-center gap-2.5 hover:bg-slate-100 transition-colors">
                <Camera size={18} className="text-slate-400" />
                <span className="font-bold text-slate-600 text-xs">Upload Proof (Mandatory)</span>
              </div>
            </div>

            {/* Sticky Action Buttons */}
            <div className="flex gap-2.5 pt-3 border-t border-slate-100 shrink-0 mt-2">
              <button 
                type="button"
                onClick={() => setShowExceptionModal(false)} 
                className="flex-1 py-3 bg-slate-100 text-slate-700 font-black rounded-xl hover:bg-slate-200 transition-colors text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button 
                type="button"
                onClick={() => updateStatus(exceptionType, true)} 
                disabled={!exceptionReason || loading}
                className="flex-[2] py-3 bg-gradient-to-r from-red-500 to-red-600 text-white font-black rounded-xl shadow-md disabled:opacity-50 transition-all text-xs cursor-pointer"
              >
                {loading ? 'Submitting...' : `Submit & ${exceptionType === 'Cancelled' ? 'Cancel Job' : 'Mark Failed'}`}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Dynamic Razorpay Payment QR Modal (Auto-verifies every 3s) */}
      {qrModal && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 w-full max-w-xs text-center shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-[#0052CC]">ZyperGo UPI / QR Pay</span>
              <button type="button" onClick={() => setQrModal(null)} className="p-1 rounded-full bg-slate-100 text-slate-500 cursor-pointer">
                <X size={16} />
              </button>
            </div>

            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase">Amount to Collect</p>
              <p className="text-3xl font-black text-slate-900 mt-0.5">₹{qrModal.amount}</p>
            </div>

            {qrModal.paid ? (
              <div className="py-6 space-y-2 bg-emerald-50 rounded-2xl border border-emerald-200">
                <CheckCircle size={48} className="text-emerald-600 mx-auto" />
                <p className="text-sm font-black text-emerald-900">Payment Received!</p>
                <p className="text-[11px] font-semibold text-emerald-700">₹{qrModal.amount} verified via Razorpay</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="bg-white p-3 rounded-2xl border-2 border-[#0052CC]/20 inline-block shadow-xs">
                  <img src={qrModal.qrImageUrl} alt="Razorpay Payment QR" className="w-52 h-52 object-contain mx-auto" />
                </div>
                <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-slate-500">
                  <Loader2 size={13} className="animate-spin text-[#0052CC]" />
                  <span>Ask customer to scan &amp; pay • Auto-verifying...</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setQrModal(null)}
              className={`w-full py-3 rounded-xl font-black text-xs cursor-pointer ${
                qrModal.paid ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {qrModal.paid ? 'Done — Continue Ride' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
