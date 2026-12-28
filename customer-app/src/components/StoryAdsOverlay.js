import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  SafeAreaView,
} from 'react-native';
import { Video, ResizeMode } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import api, { getImageUrl } from '../services/api';
import { getCachedBanners, setCachedBanners } from '../services/customerCache';

const { width: SCREEN_W } = Dimensions.get('window');

function prefetchAllMedia(homeBanners = [], storyAds = []) {
  const urls = [
    ...homeBanners.map((b) => getImageUrl(b?.imageUrl)),
    ...storyAds.filter((s) => s?.mediaType !== 'video').map((s) => getImageUrl(s?.mediaUrl)),
  ].filter(Boolean);

  urls.forEach((u) => {
    Image.prefetch(u).catch(() => {});
  });
}

export default function StoryAdsOverlay({ onFinish }) {
  const [checking, setChecking] = useState(true);
  const [slides, setSlides] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const cached = await getCachedBanners();
      if (mounted && cached?.storyAds?.length > 0) {
        prefetchAllMedia(cached.homeBanners || [], cached.storyAds);
        setSlides(cached.storyAds);
        setChecking(false);
      }

      try {
        const res = await api.get('/support/banners', { timeout: 2500 });
        if (!mounted) return;
        const data = res.data?.data || {};
        const activeHome = (data.homeBanners || []).filter((b) => b.isActive !== false && b.imageUrl);
        const activeAds = (data.storyAds || []).filter((s) => s.isActive !== false && s.mediaUrl);

        prefetchAllMedia(activeHome, activeAds);
        await setCachedBanners({
          homeBanners: activeHome,
          storyAds: activeAds,
          homeIntervalMs: Math.max(500, Number(data.homeIntervalMs) || 1000),
        });

        if (activeAds.length > 0) {
          // If not already showing cached slides, warm first image before showing so there is zero blank flash
          if (!cached?.storyAds?.length && activeAds[0].mediaType !== 'video') {
            const firstUrl = getImageUrl(activeAds[0].mediaUrl);
            if (firstUrl) {
              await Image.prefetch(firstUrl).catch(() => {});
            }
          }
          if (!mounted) return;
          setSlides(activeAds);
          setChecking(false);
        } else {
          setChecking(false);
          onFinish?.();
        }
      } catch {
        if (!mounted) return;
        if (!cached?.storyAds?.length) {
          setChecking(false);
          onFinish?.();
        }
      }
    })();

    return () => {
      mounted = false;
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const currentSlide = slides[currentIndex];

  useEffect(() => {
    if (checking || slides.length === 0 || !currentSlide) return;
    if (currentSlide.mediaType === 'video') {
      setProgress(0);
      return;
    }

    const durationMs = Math.max(2000, (Number(currentSlide.durationSec) || 5) * 1000);
    const start = Date.now();
    setProgress(0);
    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      const pct = Math.min(1, (Date.now() - start) / durationMs);
      setProgress(pct);
      if (pct >= 1) {
        clearInterval(timerRef.current);
        handleNext();
      }
    }, 50);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [currentIndex, slides.length, checking]);

  const handleNext = () => {
    if (currentIndex + 1 < slides.length) {
      setCurrentIndex((i) => i + 1);
      setProgress(0);
    } else {
      onFinish?.();
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
      setProgress(0);
    }
  };

  const handleTap = (evt) => {
    const x = evt.nativeEvent.locationX;
    if (x < SCREEN_W * 0.35) {
      handlePrev();
    } else {
      handleNext();
    }
  };

  if (checking) {
    return (
      <View style={styles.splashHold}>
        <Image source={require('../../assets/splash-logo.png')} style={styles.splashLogo} resizeMode="contain" />
      </View>
    );
  }

  if (slides.length === 0 || !currentSlide) return null;

  const mediaUrl = getImageUrl(currentSlide.mediaUrl);

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.topOverlay}>
        <View style={styles.progressRow}>
          {slides.map((_, idx) => {
            const fill = idx < currentIndex ? 1 : idx === currentIndex ? progress : 0;
            return (
              <View key={idx} style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.round(fill * 100)}%` }]} />
              </View>
            );
          })}
        </View>

        <View style={styles.topControls}>
          <View style={styles.brandBadge}>
            <Text style={styles.brandText}>ZyperGo</Text>
          </View>
          <View style={styles.rightControls}>
            {currentSlide.mediaType === 'video' && (
              <TouchableOpacity style={styles.muteBtn} onPress={() => setIsMuted((m) => !m)}>
                <Ionicons name={isMuted ? 'volume-mute' : 'volume-high'} size={18} color="#FFFFFF" />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.skipBtn} onPress={() => onFinish?.()}>
              <Text style={styles.skipText}>Skip</Text>
              <Ionicons name="chevron-forward" size={14} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>

      <TouchableOpacity activeOpacity={1} onPress={handleTap} style={styles.mediaArea}>
        {slides.map((s, idx) => {
          const isCurrent = idx === currentIndex;
          const sUrl = getImageUrl(s.mediaUrl);
          if (s.mediaType === 'video') {
            if (!isCurrent) return null;
            return (
              <Video
                key={s._id || sUrl || idx}
                source={{ uri: sUrl }}
                style={styles.media}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay
                isMuted={isMuted}
                progressUpdateIntervalMillis={100}
                onPlaybackStatusUpdate={(status) => {
                  if (status.isLoaded && status.durationMillis > 0) {
                    setProgress(status.positionMillis / status.durationMillis);
                    if (status.didJustFinish) {
                      handleNext();
                    }
                  }
                }}
                onError={handleNext}
              />
            );
          }
          return (
            <Image
              key={s._id || sUrl || idx}
              source={{ uri: sUrl }}
              style={[
                styles.media,
                {
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  opacity: isCurrent ? 1 : 0,
                  zIndex: isCurrent ? 2 : 1,
                },
              ]}
              resizeMode="contain"
              fadeDuration={0}
            />
          );
        })}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  splashHold: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLogo: {
    width: 170,
    height: 70,
  },
  container: {
    flex: 1,
    backgroundColor: '#020617',
  },
  topOverlay: {
    position: 'absolute',
    top: 8,
    left: 12,
    right: 12,
    zIndex: 20,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 5,
    marginBottom: 12,
  },
  progressTrack: {
    flex: 1,
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.28)',
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  topControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandBadge: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  brandText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  muteBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  skipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  mediaArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  media: {
    width: '100%',
    height: '100%',
  },
});
