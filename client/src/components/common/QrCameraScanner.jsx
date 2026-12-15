import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, AlertTriangle, RefreshCw } from 'lucide-react';

export default function QrCameraScanner({ onScan, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const scannedRef = useRef(false);

  const [error, setError] = useState('');
  const [facingMode, setFacingMode] = useState('environment');
  const [cameraReady, setCameraReady] = useState(false);

  useEffect(() => {
    let active = true;
    scannedRef.current = false;

    const stopCamera = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };

    const startScanner = async () => {
      setError('');
      setCameraReady(false);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError('Camera access is not supported in this browser. Please enter the Handoff Code manually.');
        return;
      }

      if (typeof window.BarcodeDetector === 'undefined') {
        setError('Live QR scanning requires Chrome, Edge, or Android Chrome. Please enter the Handoff Code below.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }

        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });

        const tick = async () => {
          if (!active || scannedRef.current) return;
          const video = videoRef.current;
          if (video && video.readyState >= 2) {
            try {
              const barcodes = await detector.detect(video);
              if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
                scannedRef.current = true;
                const val = barcodes[0].rawValue;
                stopCamera();
                onScan(val);
                return;
              }
            } catch (_) {
              // Ignore transient frame decode errors
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        if (!active) return;
        if (err?.name === 'NotAllowedError') {
          setError('Camera permission denied. Allow camera access or enter the Handoff Code manually.');
        } else if (err?.name === 'NotFoundError') {
          setError('No camera found on this device. Please enter the Handoff Code manually.');
        } else {
          setError(err?.message || 'Unable to start camera scanner. Use manual Handoff Code instead.');
        }
      }
    };

    startScanner();
    return () => {
      active = false;
      stopCamera();
    };
  }, [facingMode, onScan]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#006D77] flex items-center justify-center">
              <Camera size={16} />
            </div>
            <div>
              <h3 className="font-bold text-sm">Scan Rider QR Code</h3>
              <p className="text-[11px] text-slate-300">Point camera at Rider&apos;s Hub Handoff QR</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title="Switch Camera"
            >
              <RefreshCw size={15} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title="Close Scanner"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="p-4">
          {error ? (
            <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-3">
              <AlertTriangle size={28} className="text-amber-500 mx-auto" />
              <p className="text-xs font-bold text-amber-800 leading-relaxed">{error}</p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Enter Handoff Code Manually
              </button>
            </div>
          ) : (
            <div className="relative rounded-2xl overflow-hidden bg-black aspect-square flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {/* Scanning Reticle */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-56 h-56 border-2 border-[#83C5BE] rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] relative">
                  <div className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-4 border-l-4 border-[#00E5FF] rounded-tl-xl" />
                  <div className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-4 border-r-4 border-[#00E5FF] rounded-tr-xl" />
                  <div className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-4 border-l-4 border-[#00E5FF] rounded-bl-xl" />
                  <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-4 border-r-4 border-[#00E5FF] rounded-br-xl" />
                </div>
              </div>
              {!cameraReady && (
                <div className="absolute inset-0 bg-slate-900/70 flex items-center justify-center text-white text-xs font-bold">
                  Starting camera...
                </div>
              )}
            </div>
          )}
          <p className="text-[11px] text-center text-slate-500 font-medium mt-3">
            Works for Hub Relay / Outstation parcels only. Scanning will show full A-to-Z order &amp; payment details before accepting.
          </p>
        </div>
      </div>
    </div>
  );
}
