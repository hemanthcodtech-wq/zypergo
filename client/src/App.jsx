import React, { useEffect, useState } from 'react';
import AppRouter from './routes/AppRouter';

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err) {
    console.error('AppErrorBoundary caught error:', err);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center font-sans">
          <div className="bg-white rounded-3xl p-6 max-w-xs w-full shadow-lg border border-slate-200 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto font-black text-xl">!</div>
            <h2 className="text-base font-black text-slate-900">Something went wrong</h2>
            <p className="text-xs font-medium text-slate-500">Tap below to reload the screen.</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-3 bg-[#0052CC] text-white font-black text-xs rounded-xl cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  useEffect(() => {
    // 1. Override window.alert globally across the entire SPA to prevent native browser
    // "The page at https://zypergo.com says:" alert dialogs in Android WebViews
    if (typeof window !== 'undefined') {
      window.__nativeAlert = window.alert;
      window.alert = function (message) {
        if (!message) return;
        const msgStr = typeof message === 'string' ? message : JSON.stringify(message);
        console.warn('[WebView Alert Intercepted & Displayed In-App]:', msgStr);
        setToast({ show: true, message: msgStr, type: 'error' });
      };

      // Custom toast event listener for decoupled component alerts
      const handleCustomToast = (e) => {
        if (e.detail?.message) {
          setToast({
            show: true,
            message: e.detail.message,
            type: e.detail.type || 'info'
          });
        }
      };
      window.addEventListener('zypergo_toast', handleCustomToast);

      // Auto dismiss toast after 4 seconds
      let toastTimer = null;
      if (toast.show) {
        toastTimer = setTimeout(() => {
          setToast(prev => ({ ...prev, show: false }));
        }, 4000);
      }

      return () => {
        window.removeEventListener('zypergo_toast', handleCustomToast);
        if (toastTimer) clearTimeout(toastTimer);
      };
    }
  }, [toast.show]);

  return (
    <>
      {/* Sleek In-App Toast Notification (Replaces unsightly browser window.alert popups) */}
      {toast.show && (
        <div className="fixed top-5 left-4 right-4 z-[999999] max-w-sm mx-auto animate-in slide-in-from-top duration-300 pointer-events-auto">
          <div className={`p-4 rounded-2xl shadow-2xl border flex items-center justify-between gap-3 ${
            toast.type === 'error' 
              ? 'bg-slate-950 text-white border-red-500/40 shadow-red-950/30' 
              : 'bg-slate-900 text-white border-amber-400/40 shadow-amber-950/20'
          }`}>
            <div className="flex items-center gap-3">
              <span className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                toast.type === 'error' ? 'bg-red-500/20 text-red-400' : 'bg-amber-400/20 text-amber-400'
              }`}>
                {toast.type === 'error' ? '!' : 'i'}
              </span>
              <p className="text-xs font-semibold leading-snug">{toast.message}</p>
            </div>
            <button 
              type="button"
              onClick={() => setToast(prev => ({ ...prev, show: false }))}
              className="text-slate-400 hover:text-white p-1 text-xs shrink-0 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}
      <AppErrorBoundary>
        <AppRouter />
      </AppErrorBoundary>
    </>
  );
}

export default App;
