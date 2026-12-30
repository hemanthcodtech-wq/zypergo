import React from 'react';
import { X, Printer, Download, MapPin, Package, Truck, CreditCard, CheckCircle2 } from 'lucide-react';
import { ZYPERGO_LOGO } from '../../assets/logoDataUri';

export default function InvoiceModal({ booking, onClose }) {
  if (!booking) return null;

  const trackingId = booking.trackingId || booking._id || 'ZYP-ORDER';
  const createdDate = booking.createdAt ? new Date(booking.createdAt).toLocaleString('en-IN') : new Date().toLocaleString('en-IN');
  const pf = booking.paymentFlow || {};
  const isOutstation = booking.deliveryMode === 'HUB_RELAY' || booking.deliveryMode === 'DIRECT_OUTSTATION';
  const serviceLabel = booking.deliveryMode === 'HUB_RELAY'
    ? 'Outstation (Hub Relay)'
    : booking.deliveryMode === 'DIRECT_OUTSTATION'
      ? 'Outstation (Direct Truck)'
      : 'Within City (Direct)';

  const sourceHubName = booking.metadata?.sourceHub?.name || booking.metadata?.sourceHubName || '';
  const sourceHubCity = booking.metadata?.sourceHub?.address?.city || '';
  const destHubName = booking.metadata?.destinationHub?.name || booking.metadata?.destinationHubName || '';
  const destHubCity = booking.metadata?.destinationHub?.address?.city || '';

  const pickupCharge = Number(pf.pickup_charge) || 0;
  const shipmentCharge = Number(pf.shipment_charge) || 0;
  const lastMileCharge = Number(pf.last_mile_charge) || 0;
  const totalAmount = Number(booking.pricing?.total) || (pickupCharge + shipmentCharge + lastMileCharge) || 0;

  const dims = booking.packageDetails?.dimensions;
  const dimText = (dims?.length && dims?.width && dims?.height)
    ? `${dims.length} × ${dims.width} × ${dims.height} cm`
    : null;

  const buildPrintableHtml = () => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>ZyperGo Invoice - ${trackingId}</title>
  <style>
    * { box-sizing: border-box; font-family: 'Segoe UI', Arial, sans-serif; }
    body { margin: 0; padding: 24px; background: #f8fafc; color: #0f172a; }
    .invoice-frame { max-width: 780px; margin: 0 auto; background: #fff; border: 4px solid #0052CC; border-radius: 16px; padding: 6px; }
    .invoice-inner { border: 2px solid #FF6B00; border-radius: 12px; padding: 28px; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 20px; }
    .logo { height: 42px; }
    .badge { background: #eff6ff; color: #0052CC; border: 1px solid #bfdbfe; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 800; text-transform: uppercase; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 18px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; }
    .label { font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px; }
    .val { font-size: 13px; font-weight: 700; color: #0f172a; line-height: 1.45; }
    .sub { font-size: 11px; color: #475569; margin-top: 3px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; text-align: left; }
    th { background: #0052CC; color: #fff; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; }
    .total-row td { font-weight: 900; font-size: 15px; color: #0052CC; background: #eff6ff; border-top: 2px solid #0052CC; }
    .footer { margin-top: 20px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px dashed #cbd5e1; padding-top: 12px; }
    @media print { body { background: #fff; padding: 0; } }
  </style>
</head>
<body>
  <div class="invoice-frame">
    <div class="invoice-inner">
      <div class="header">
        <div>
          <img src="${ZYPERGO_LOGO}" alt="ZyperGo" class="logo" />
          <div class="sub">ZyperGo Logistics &amp; Intercity Parcel Network</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:18px;font-weight:900;color:#0052CC;">TAX / BOOKING INVOICE</div>
          <div class="sub"><strong>Tracking ID:</strong> #${trackingId}</div>
          <div class="sub"><strong>Date:</strong> ${createdDate}</div>
          <div style="margin-top:6px;"><span class="badge">${serviceLabel}</span></div>
        </div>
      </div>

      <div class="grid-2">
        <div class="box">
          <div class="label">Sender &amp; Pickup Location</div>
          <div class="val">${booking.senderDetails?.name || booking.sender?.name || 'Sender'}</div>
          <div class="sub">${booking.senderDetails?.phone || booking.sender?.phone || ''}</div>
          <div class="sub">${booking.pickupLocation?.address || 'Pickup Address'}</div>
        </div>
        <div class="box">
          <div class="label">Receiver &amp; Drop Location</div>
          <div class="val">${booking.receiver?.name || 'Receiver'}</div>
          <div class="sub">${booking.receiver?.phone || ''}</div>
          <div class="sub">${booking.dropLocation?.address || 'Drop Address'}</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="box">
          <div class="label">Parcel &amp; Vehicle Details</div>
          <div class="val">${booking.packageDetails?.category || 'General Parcel'} — ${booking.packageDetails?.weight || 5} kg</div>
          ${dimText ? `<div class="sub">Dimensions: ${dimText}</div>` : ''}
          <div class="sub">Vehicle: ${booking.metadata?.vehicleType || 'Standard'} | Status: ${booking.status}</div>
        </div>
        <div class="box">
          <div class="label">${isOutstation ? 'Hub Relay / Route Info' : 'Payment Details'}</div>
          ${isOutstation ? `
            <div class="val">${sourceHubName || 'Origin Hub'}${sourceHubCity ? ` (${sourceHubCity})` : ''} → ${destHubName || 'Destination Hub'}${destHubCity ? ` (${destHubCity})` : ''}</div>
            <div class="sub">Payment Mode: ${pf.payment_mode || booking.payment?.mode || 'Online'}</div>
          ` : `
            <div class="val">${pf.payment_mode || booking.payment?.mode || 'Online'}</div>
            <div class="sub">Payment Status: ${booking.payment?.status || 'Confirmed'}</div>
          `}
        </div>
      </div>

      <table>
        <thead>
          <tr><th>Description</th><th style="text-align:right;">Amount (INR)</th></tr>
        </thead>
        <tbody>
          ${(pickupCharge > 0 || shipmentCharge > 0 || lastMileCharge > 0) ? `
            <tr><td>Origin Pickup Charge (Sender)</td><td style="text-align:right;">₹${pickupCharge.toLocaleString('en-IN')}</td></tr>
            <tr><td>Intercity Shipment Charge</td><td style="text-align:right;">₹${shipmentCharge.toLocaleString('en-IN')}</td></tr>
            <tr><td>Destination Last-Mile Delivery Charge</td><td style="text-align:right;">₹${lastMileCharge.toLocaleString('en-IN')}</td></tr>
          ` : `
            <tr><td>Delivery &amp; Logistics Freight (${serviceLabel})</td><td style="text-align:right;">₹${totalAmount.toLocaleString('en-IN')}</td></tr>
          `}
          <tr class="total-row"><td>Total Invoice Amount</td><td style="text-align:right;">₹${totalAmount.toLocaleString('en-IN')}</td></tr>
        </tbody>
      </table>

      <div class="footer">
        Thank you for shipping with <strong>ZyperGo</strong> • Support: +91 80 1234 5678 • Computer generated invoice.
      </div>
    </div>
  </div>
</body>
</html>`;

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=850,height=900');
    if (!win) {
      window.print();
      return;
    }
    win.document.write(buildPrintableHtml());
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  };

  const handleDownload = () => {
    const html = buildPrintableHtml();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ZyperGo-Invoice-${trackingId}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Top Action Bar */}
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-xs font-black text-slate-700 uppercase tracking-wider truncate">
              Order Invoice #{trackingId}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="sm:hidden p-1.5 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-700 shrink-0 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handlePrint}
              className="flex-1 sm:flex-none justify-center whitespace-nowrap px-3 py-2 sm:py-1.5 rounded-lg bg-[#0052CC] hover:bg-[#0047cc] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer size={14} />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex-1 sm:flex-none justify-center whitespace-nowrap px-3 py-2 sm:py-1.5 rounded-lg bg-[#FF6B00] hover:bg-orange-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="hidden sm:inline-flex p-1.5 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-700 shrink-0 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Branded Document Body with App Colors Double Border */}
        <div className="p-4 sm:p-5 overflow-y-auto">
          <div className="border-4 border-[#0052CC] rounded-2xl p-1.5 bg-white">
            <div className="border-2 border-[#FF6B00] rounded-xl p-4 sm:p-6 space-y-4">
              {/* Brand Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <img src={ZYPERGO_LOGO} alt="ZyperGo" className="h-9 w-auto object-contain" />
                  <p className="text-[11px] font-bold text-slate-500 mt-1">ZyperGo Logistics &amp; Intercity Network</p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-sm font-black text-[#0052CC] uppercase tracking-wide">Booking Invoice</p>
                  <p className="text-xs font-bold text-slate-700">#{trackingId}</p>
                  <p className="text-[11px] text-slate-500">{createdDate}</p>
                  <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0052CC] border border-blue-200 text-[10px] font-black uppercase">
                    {serviceLabel}
                  </span>
                </div>
              </div>

              {/* Pickup & Drop Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                    <MapPin size={12} className="text-[#0052CC]" /> Sender &amp; Pickup
                  </p>
                  <p className="text-xs font-black text-slate-900">{booking.senderDetails?.name || booking.sender?.name || 'Sender'}</p>
                  <p className="text-[11px] font-semibold text-slate-600">{booking.senderDetails?.phone || booking.sender?.phone || ''}</p>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{booking.pickupLocation?.address || 'Pickup Address'}</p>
                </div>

                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                    <MapPin size={12} className="text-[#FF6B00]" /> Receiver &amp; Drop
                  </p>
                  <p className="text-xs font-black text-slate-900">{booking.receiver?.name || 'Receiver'}</p>
                  <p className="text-[11px] font-semibold text-slate-600">{booking.receiver?.phone || ''}</p>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{booking.dropLocation?.address || 'Drop Address'}</p>
                </div>
              </div>

              {/* Parcel & Hub Relay Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                    <Package size={12} className="text-[#0052CC]" /> Parcel Details
                  </p>
                  <p className="text-xs font-black text-slate-900">
                    {booking.packageDetails?.category || 'General Parcel'} • {booking.packageDetails?.weight || 5} kg
                  </p>
                  {dimText && <p className="text-[11px] text-slate-600 mt-0.5">Box Dimensions: {dimText}</p>}
                  <p className="text-[11px] text-slate-600 mt-0.5">Vehicle: {booking.metadata?.vehicleType || 'Standard'}</p>
                </div>

                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                    <Truck size={12} className="text-[#FF6B00]" /> {isOutstation ? 'Hub Relay Route' : 'Status & Payment'}
                  </p>
                  {isOutstation ? (
                    <>
                      <p className="text-xs font-black text-slate-900">
                        {sourceHubName || 'Origin Hub'} → {destHubName || 'Destination Hub'}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        Status: <span className="font-bold text-[#0052CC]">{booking.status}</span>
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-black text-slate-900">{booking.status}</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">Mode: {pf.payment_mode || booking.payment?.mode || 'Online'}</p>
                    </>
                  )}
                </div>
              </div>

              {/* Fare Breakdown */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-[#0052CC] text-white px-3.5 py-2 flex justify-between text-[11px] font-black uppercase tracking-wider">
                  <span>Charge Breakdown</span>
                  <span>Amount</span>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {(pickupCharge > 0 || shipmentCharge > 0 || lastMileCharge > 0) ? (
                    <>
                      <div className="px-3.5 py-2 flex justify-between">
                        <span className="text-slate-600 font-medium">Origin Pickup Charge</span>
                        <span className="font-bold text-slate-900">₹{pickupCharge.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="px-3.5 py-2 flex justify-between">
                        <span className="text-slate-600 font-medium">Intercity Shipment Charge</span>
                        <span className="font-bold text-slate-900">₹{shipmentCharge.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="px-3.5 py-2 flex justify-between">
                        <span className="text-slate-600 font-medium">Destination Last-Mile Charge</span>
                        <span className="font-bold text-slate-900">₹{lastMileCharge.toLocaleString('en-IN')}</span>
                      </div>
                    </>
                  ) : (
                    <div className="px-3.5 py-2 flex justify-between">
                      <span className="text-slate-600 font-medium">Freight &amp; Logistics ({serviceLabel})</span>
                      <span className="font-bold text-slate-900">₹{totalAmount.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="px-3.5 py-2.5 bg-blue-50/70 flex justify-between items-center">
                    <span className="font-black text-[#0052CC] flex items-center gap-1.5">
                      <CreditCard size={14} /> Total ({pf.payment_mode || booking.payment?.mode || 'Online'})
                    </span>
                    <span className="text-base font-black text-[#0052CC]">₹{totalAmount.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              <div className="text-center text-[10px] font-semibold text-slate-400 pt-1 flex items-center justify-center gap-1">
                <CheckCircle2 size={12} className="text-emerald-500" />
                <span>ZyperGo Verified Digital Invoice • Thank you for shipping with us</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
