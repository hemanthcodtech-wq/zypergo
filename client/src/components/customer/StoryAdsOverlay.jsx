import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ChevronRight, Volume2, VolumeX } from 'lucide-react';
import api from '../../api';
import { getImageUrl } from '../../utils/imageUrl';
import { getCachedMediaUrl, warmMediaCache } from '../../utils/mediaCache';

const STORY_CACHE_KEY = 'zypergo_story_ads_cache';
const HOME_BANNERS_CACHE_KEY = 'zypergo_home_banners_cache';

function readCachedAds() {
  try {
    const raw = localStorage.getItem(STORY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Hotstar / WhatsApp-Status style full-screen Story Ads overlay shown immediately after Splash.
 * - Reads cached ads synchronously so there is ZERO black screen & ZERO Home page flash.
 * - Preloads both Story Ads and Home Banners so switching/rendering is instant.
 */
export default function StoryAdsOverlay({ onBlockingChange }) {
  const navigate = useNavigate();
  const location = useLocation();
  const alreadySeen = sessionStorage.getItem('zypergo_story_ads_seen') === '1';

  const initialCached = !alreadySeen ? readCachedAds() : null;
  const [slides, setSlides] = useState(() => (initialCached && initialCached.length > 0 ? initialCached : []));
  const [visible, setVisible] = useState(() => !alreadySeen && Boolean(initialCached && initialCached.length > 0));
  const [checking, setChecking] = useState(() => !alreadySeen && initialCached === null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [mediaReady, setMediaReady] = useState(false);
  const [resolvedUrls, setResolvedUrls] = useState({});
  const [isMuted, setIsMuted] = useState(false);
  const videoRef = useRef(null);

  useEffect(() => {
    if (typeof onBlockingChange === 'function') {
      onBlockingChange(visible || checking);
    }
  }, [visible, checking, onBlockingChange]);

  useEffect(() => {
    let mounted = true;
    api.get('/support/banners', { timeout: 3000 })
      .then((res) => {
        if (!mounted) return;
        const data = res.data?.data || {};
        const activeHome = (data.homeBanners || []).filter((b) => b.isActive !== false && b.imageUrl);
        const activeAds = (data.storyAds || []).filter((s) => s.isActive !== false && s.mediaUrl);

        // Cache Home Banners & Story Ads for instant 0ms render
        try {
          localStorage.setItem(HOME_BANNERS_CACHE_KEY, JSON.stringify({
            banners: activeHome,
            intervalMs: Math.max(500, Number(data.homeIntervalMs) || 1000)
          }));
          localStorage.setItem(STORY_CACHE_KEY, JSON.stringify(activeAds));
        } catch {}

        // Preload all images & videos into persistent Cache Storage (0ms even with LOAD_NO_CACHE)
        warmMediaCache([
          ...activeHome.map((b) => b.imageUrl),
          ...activeAds.map((ad) => ad.mediaUrl)
        ]);
        Promise.all(
          activeAds.map(async (ad) => [ad.mediaUrl, await getCachedMediaUrl(ad.mediaUrl)])
        ).then((entries) => {
          if (!mounted) return;
          setResolvedUrls((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
        }).catch(() => {});

        if (alreadySeen) return;

        if (activeAds.length > 0) {
          // If first slide is an image and not cached yet, preload before showing so there's zero black screen
          const first = activeAds[0];
          const showNow = () => {
            if (!mounted) return;
            setSlides((prev) => {
              if (prev.length > 0 && prev[0]?.mediaUrl === activeAds[0]?.mediaUrl && prev.length === activeAds.length) {
                return prev;
              }
              setCurrentIndex(0);
              setProgress(0);
              setMediaReady(false);
              return activeAds;
            });
            setVisible(true);
            setChecking(false);
          };

          if (visible) {
            showNow();
          } else if (first.mediaType !== 'video') {
            const preImg = new Image();
            preImg.onload = showNow;
            preImg.onerror = showNow;
            preImg.src = getImageUrl(first.mediaUrl);
          } else {
            showNow();
          }
        } else {
          sessionStorage.setItem('zypergo_story_ads_seen', '1');
          setVisible(false);
          setChecking(false);
        }
      })
      .catch(() => {
        if (!mounted) return;
        if (!initialCached || initialCached.length === 0) {
          sessionStorage.setItem('zypergo_story_ads_seen', '1');
          setVisible(false);
        }
        setChecking(false);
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
      setMediaReady(false);
    } else {
      finishAds();
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
      setProgress(0);
      setMediaReady(false);
    } else {
      setProgress(0);
    }
  };

  // Auto-advance timer for image slides (only ticks once image is decoded/ready)
  useEffect(() => {
    if (!visible || slides.length === 0 || !mediaReady) return;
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
  }, [visible, currentIndex, slides.length, mediaReady]);

  // Ensure instant video playback (auto-fallback to muted if WebView/browser blocks unmuted autoplay)
  useEffect(() => {
    if (!visible || slides.length === 0) return;
    const active = slides[currentIndex];
    if (!active || active.mediaType !== 'video') return;
    const vid = videoRef.current;
    if (!vid) return;

    vid.muted = isMuted;
    const playPromise = vid.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setIsMuted(true);
        vid.muted = true;
        vid.play().catch(() => {});
      });
    }
  }, [visible, currentIndex, slides.length]);

  // Resolve cached blob URLs for initial slides immediately on mount
  useEffect(() => {
    if (!visible || slides.length === 0) return;
    let mounted = true;
    Promise.all(
      slides.map(async (ad) => [ad.mediaUrl, await getCachedMediaUrl(ad.mediaUrl)])
    ).then((entries) => {
      if (!mounted) return;
      setResolvedUrls((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
    }).catch(() => {});
    return () => { mounted = false; };
  }, [visible, slides]);

  if (checking && !visible) {
    return <div className="fixed inset-0 z-100 bg-slate-950" />;
  }

  if (!visible || slides.length === 0) return null;

  const currentSlide = slides[currentIndex];
  const mediaSrc = resolvedUrls[currentSlide?.mediaUrl] || getImageUrl(currentSlide?.mediaUrl);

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
      {/* Top WhatsApp-Status Segmented Progress Bars + Controls */}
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

        <div className="flex items-center justify-end gap-2">

          <div className="flex items-center gap-2 shrink-0">
            {currentSlide?.mediaType === 'video' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const nextMuted = !isMuted;
                  setIsMuted(nextMuted);
                  if (videoRef.current) videoRef.current.muted = nextMuted;
                }}
                className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/30 text-white cursor-pointer"
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
            )}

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
            preload="auto"
            muted={isMuted}
            onCanPlay={() => setMediaReady(true)}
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
            loading="eager"
            decoding="sync"
            onLoad={() => setMediaReady(true)}
            onError={() => setMediaReady(true)}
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
