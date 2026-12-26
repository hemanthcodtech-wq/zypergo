import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { X, ChevronRight } from 'lucide-react';
import api from '../../api';
import { getImageUrl } from '../../utils/imageUrl';

/**
 * Hotstar / WhatsApp-Status style full-screen Story Ads overlay shown right after splash.
 * - Tap Right (65%) -> Next slide
 * - Tap Left (35%) -> Previous slide
 * - Skip button -> Exits immediately to Dashboard (if logged in) or Login (if logged out)
 */
export default function StoryAdsOverlay() {
  const navigate = useNavigate();
  const location = useLocation();
  const [slides, setSlides] = useState([]);
  const [visible, setVisible] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef(null);

  useEffect(() => {
    // Only show once per app launch/session
    if (sessionStorage.getItem('zypergo_story_ads_seen') === '1') {
      return;
    }

    let mounted = true;
    api.get('/support/banners')
      .then((res) => {
        if (!mounted) return;
        const activeAds = (res.data?.data?.storyAds || []).filter((s) => s.isActive !== false && s.mediaUrl);
        if (activeAds.length > 0) {
          setSlides(activeAds);
          setCurrentIndex(0);
          setProgress(0);
          setVisible(true);
        } else {
          sessionStorage.setItem('zypergo_story_ads_seen', '1');
        }
      })
      .catch(() => {
        sessionStorage.setItem('zypergo_story_ads_seen', '1');
      });

    return () => {
      mounted = false;
    };
  }, []);

  const finishAds = () => {
    sessionStorage.setItem('zypergo_story_ads_seen', '1');
    setVisible(false);

    const token = localStorage.getItem('zypergo_token');
    let isCustomerAuth = false;
    try {
      const user = JSON.parse(localStorage.getItem('zypergo_user') || 'null');
      isCustomerAuth = Boolean(token && (!user?.role || user.role === 'Customer'));
    } catch {
      isCustomerAuth = Boolean(token);
    }

    const isPrefix = location.pathname.startsWith('/customer');
    if (isCustomerAuth) {
      navigate(isPrefix ? '/customer/dashboard' : '/dashboard', { replace: true });
    } else {
      navigate(isPrefix ? '/customer/login' : '/login', { replace: true });
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 < slides.length) {
      setCurrentIndex((prev) => prev + 1);
      setProgress(0);
    } else {
      finishAds();
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
      setProgress(0);
    } else {
      setProgress(0);
    }
  };

  // Auto-advance timer for image slides (videos advance on onTimeUpdate / onEnded)
  useEffect(() => {
    if (!visible || slides.length === 0) return;
    const active = slides[currentIndex];
    if (!active || active.mediaType === 'video') return;

    const durationMs = Math.max(2000, (Number(active.durationSec) || 5) * 1000);
    const startedAt = Date.now();

    const timer = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgress(pct);
      if (elapsed >= durationMs) {
        clearInterval(timer);
        handleNext();
      }
    }, 50);

    return () => clearInterval(timer);
  }, [visible, currentIndex, slides.length]);

  if (!visible || slides.length === 0) return null;

  const currentSlide = slides[currentIndex];
  const mediaSrc = getImageUrl(currentSlide?.mediaUrl);

  const handleTapZone = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    if (clickX < rect.width * 0.35) {
      handlePrev();
    } else {
      handleNext();
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] bg-black flex flex-col justify-between select-none overflow-hidden">
      {/* Top WhatsApp-Status Segmented Progress Bars + Skip Button */}
      <div className="relative z-30 pt-3 px-3 pb-2 bg-gradient-to-b from-black/75 via-black/35 to-transparent">
        <div className="flex items-center gap-1.5 mb-3">
          {slides.map((s, idx) => {
            const widthPct =
              idx < currentIndex ? 100 : idx === currentIndex ? progress : 0;
            return (
              <div
                key={s._id || idx}
                className="flex-1 h-1 rounded-full bg-white/30 overflow-hidden"
              >
                <div
                  className="h-full bg-white rounded-full transition-[width] duration-75 ease-linear"
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between">
          <div className="min-w-0 pr-3">
            {currentSlide?.title ? (
              <span className="text-xs font-black text-white drop-shadow truncate block">
                {currentSlide.title}
              </span>
            ) : (
              <span className="text-[11px] font-bold text-white/80 uppercase tracking-wider">
                ZyperGo Featured
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              finishAds();
            }}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/30 text-white text-xs font-black shadow-md cursor-pointer active:scale-95 transition"
          >
            <span>Skip</span>
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* Full-Screen Media (object-contain prevents any edge cropping/cut issues) */}
      <div
        onClick={handleTapZone}
        className="absolute inset-0 z-10 flex items-center justify-center bg-black cursor-pointer"
      >
        {currentSlide?.mediaType === 'video' ? (
          <video
            ref={videoRef}
            key={mediaSrc}
            src={mediaSrc}
            autoPlay
            playsInline
            muted={false}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (v.duration > 0) {
                setProgress(Math.min(100, (v.currentTime / v.duration) * 100));
              }
            }}
            onEnded={handleNext}
            onError={handleNext}
            className="w-full h-full object-contain"
          />
        ) : (
          <img
            src={mediaSrc}
            alt={currentSlide?.title || 'ZyperGo Ad'}
            className="w-full h-full object-contain"
          />
        )}
      </div>

      {/* Bottom subtle tap hint */}
      <div className="relative z-20 pb-4 px-4 flex items-center justify-between text-[10px] font-bold text-white/50 pointer-events-none">
        <span>‹ Tap left for previous</span>
        <span>
          {currentIndex + 1} / {slides.length}
        </span>
        <span>Tap right for next ›</span>
      </div>
    </div>
  );
}
