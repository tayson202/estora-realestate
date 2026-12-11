'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import { useIntroStore, useLocaleStore } from '@/lib/stores';
import type { FilmStageInfo } from '@/components/intro/StudioConstructionFilm';
import { cinematicEase } from './variants';

const StudioConstructionFilm = dynamic(
  () =>
    import('@/components/intro/StudioConstructionFilm').then(
      (mod) => mod.StudioConstructionFilm,
    ),
  { ssr: false },
);

interface FilmPhase {
  key: string;
  eyebrow: string;
  eyebrowAr: string;
  title: string;
  titleAr: string;
  subtitle: string;
  subtitleAr: string;
}

const FILM_PHASES: FilmPhase[] = [
  {
    key: 'vision',
    eyebrow: 'THE VISION',
    eyebrowAr: 'الرؤية',
    title: 'EVERY LANDMARK STARTS WITH A VISION',
    titleAr: 'كل معلم معماري يبدأ برؤية',
    subtitle: 'Every detail begins with a purpose.',
    subtitleAr: 'كل تفصيل يبدأ بهدف.',
  },
  {
    key: 'foundation',
    eyebrow: '01 / THE FOUNDATION',
    eyebrowAr: '٠١ / الأساسات',
    title: '01 / THE FOUNDATION',
    titleAr: '٠١ / الأساسات',
    subtitle: 'Built on precision. Designed to last.',
    subtitleAr: 'مبنية بدقة. مصممة لتدوم.',
  },
  {
    key: 'structure',
    eyebrow: '02 / THE STRUCTURE',
    eyebrowAr: '٠٢ / الهيكل الإنشائي',
    title: '02 / THE STRUCTURE',
    titleAr: '٠٢ / الهيكل الإنشائي',
    subtitle: 'Strength in every detail.',
    subtitleAr: 'القوة في كل تفصيل.',
  },
  {
    key: 'architecture',
    eyebrow: '03 / THE ARCHITECTURE',
    eyebrowAr: '٠٣ / العمارة',
    title: '03 / THE ARCHITECTURE',
    titleAr: '٠٣ / العمارة',
    subtitle: 'Where craftsmanship meets design.',
    subtitleAr: 'حيث تلتقي الحرفية بالتصميم.',
  },
  {
    key: 'environment',
    eyebrow: '04 / THE DETAILS',
    eyebrowAr: '٠٤ / التفاصيل',
    title: '04 / THE DETAILS',
    titleAr: '٠٤ / التفاصيل',
    subtitle: 'Every element has its place.',
    subtitleAr: 'لكل عنصر مكانه المدروس.',
  },
  {
    key: 'masterpiece',
    eyebrow: 'THE MASTERPIECE',
    eyebrowAr: 'التحفة المعمارية',
    title: 'BUILT TO BELONG.',
    titleAr: 'صُممت لتنتمي إليها.',
    subtitle: 'A new perspective on finding your place.',
    subtitleAr: 'منظور جديد لاختيار مكانك.',
  },
  {
    key: 'estora',
    eyebrow: 'ESTORA',
    eyebrowAr: 'إستورا',
    title: 'ESTORA',
    titleAr: 'ESTORA',
    subtitle: 'FIND MORE THAN A PROPERTY. FIND YOUR PLACE.',
    subtitleAr: 'اعثر على ما هو أكثر من مجرد عقار. اعثر على مكانك.',
  },
];

export function CinematicIntro({ onComplete }: { onComplete?: () => void }) {
  const prefersReduced = useReducedMotion();
  const locale = useLocaleStore((s) => s.locale);
  const replayRequested = useIntroStore((s) => s.replayRequested);

  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const hasPreRenderedFilm = !videoError;
  const [webglFailed, setWebglFailed] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [muted, setMuted] = useState(true);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (prefersReduced) {
      onCompleteRef.current?.();
      return;
    }
    const seen =
      typeof window !== 'undefined' ? sessionStorage.getItem('estora_intro_seen') : '1';
    if (!seen) {
      setVisible(true);
    } else {
      onCompleteRef.current?.();
    }
  }, [prefersReduced]);

  useEffect(() => {
    if (replayRequested > 0 && !prefersReduced) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setVideoError(false);
      setWebglFailed(false);
      setPhaseIndex(0);
      setProgress(0);
      setRunKey((k) => k + 1);
      setVisible(true);
    }
  }, [replayRequested, prefersReduced]);

  const closeIntro = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('estora_intro_seen', '1');
    }
    setVisible(false);
    onCompleteRef.current?.();
  }, []);

  const handleSkip = useCallback(() => {
    closeIntro();
  }, [closeIntro]);

  const handleStageUpdate = useCallback((info: FilmStageInfo) => {
    setPhaseIndex(info.phaseIndex);
    setProgress(info.progress);
  }, []);

  const handleFilmComplete = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(closeIntro, 1400);
  }, [closeIntro]);

  const handleWebGLUnavailable = useCallback(() => {
    setWebglFailed(true);
  }, []);

  // Safety timeout when pre-rendered video stalls or autoplay is blocked so homepage is never trapped
  useEffect(() => {
    if (!visible || !hasPreRenderedFilm) return;
    const safety = window.setTimeout(closeIntro, 18000);
    return () => window.clearTimeout(safety);
  }, [visible, hasPreRenderedFilm, runKey, closeIntro]);

  // Fallback editorial reveal only when WebGL is unavailable and no pre-rendered MP4 exists
  useEffect(() => {
    if (!visible || hasPreRenderedFilm || !webglFailed) return;
    setPhaseIndex(5);
    setProgress(0.45);
    const t1 = window.setTimeout(() => {
      setPhaseIndex(6);
      setProgress(1);
    }, 1500);
    const t2 = window.setTimeout(() => {
      closeIntro();
    }, 3800);
    timerRef.current = t2;
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [visible, hasPreRenderedFilm, webglFailed, closeIntro]);

  useEffect(() => {
    if (!visible) return;
    const prevOverflow = document.body.style.overflow;
    const prevGutter = document.documentElement.style.scrollbarGutter;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.scrollbarGutter = 'auto';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.documentElement.style.scrollbarGutter = prevGutter;
      window.removeEventListener('keydown', onKey);
    };
  }, [visible, handleSkip]);

  const toggleSound = () => {
    if (videoRef.current) {
      videoRef.current.muted = !muted;
    }
    setMuted((m) => !m);
  };

  if (!mounted) return null;

  const activePhase = FILM_PHASES[phaseIndex] || FILM_PHASES[6];
  const isFinalBrand = activePhase.key === 'estora';

  return createPortal(
    <AnimatePresence>
      {visible && (
        <motion.div
          key="estora-brand-film-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="ESTORA Architectural Brand Film"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            transition: { duration: 0.85, ease: cinematicEase },
          }}
          className="fixed inset-0 w-screen h-screen z-[10000] bg-deep-black text-warm-ivory overflow-hidden select-none"
        >
          {/* Primary Photorealistic Architectural Construction Film, Live 3D Fallback, or Static Fallback */}
          {hasPreRenderedFilm ? (
            <video
              key={runKey}
              ref={videoRef}
              data-testid="estora-brand-film-video"
              src="/videos/estora-brand-film.mp4"
              autoPlay
              muted={muted}
              playsInline
              preload="auto"
              onError={() => setVideoError(true)}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (!v.duration) return;
                const p = Math.min(1, v.currentTime / v.duration);
                setProgress(p);
                if (p < 0.24) setPhaseIndex(0);
                else if (p < 0.43) setPhaseIndex(1);
                else if (p < 0.68) setPhaseIndex(2);
                else if (p < 0.85) setPhaseIndex(3);
                else if (p < 0.95) setPhaseIndex(5);
                else setPhaseIndex(6);
              }}
              onEnded={() => {
                setProgress(1);
                setPhaseIndex(6);
                timerRef.current = window.setTimeout(closeIntro, 2400);
              }}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : !webglFailed ? (
            <StudioConstructionFilm
              key={runKey}
              onStageUpdate={handleStageUpdate}
              onFilmComplete={handleFilmComplete}
              onWebGLUnavailable={handleWebGLUnavailable}
            />
          ) : (
            <motion.div
              initial={{ scale: 1.05, opacity: 0.35 }}
              animate={{ scale: 1, opacity: 0.78 }}
              transition={{ duration: 2.2, ease: cinematicEase }}
              className="absolute inset-0"
            >
              <Image
                src="/images/properties/hero-villa-new-cairo.jpg"
                alt="ESTORA Architectural Residence"
                fill
                priority
                className="object-cover"
              />
            </motion.div>
          )}

          {/* Subtle Architectural Scrim for Post-Production Contrast */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-deep-black/75 via-transparent to-deep-black/35" />

          {/* Top Controls */}
          <div className="relative z-20 flex items-center justify-between px-6 md:px-16 pt-7">
            <div className={isFinalBrand ? 'opacity-0 pointer-events-none' : 'inline-flex items-center border border-warm-ivory/20 bg-deep-black/55 backdrop-blur-md px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-muted-gold transition-opacity duration-500'}>
              {locale === 'ar' ? activePhase.eyebrowAr : activePhase.eyebrow}
            </div>

            <div className="flex items-center gap-3">
              {hasPreRenderedFilm && (
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={muted ? 'Unmute film audio' : 'Mute film audio'}
                  className="inline-flex items-center gap-1.5 border border-warm-ivory/25 bg-deep-black/50 backdrop-blur-md px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-warm-ivory/85 hover:border-muted-gold hover:text-muted-gold transition-colors cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-muted-gold" />
                  )}
                  <span className="hidden sm:inline">{muted ? 'Sound Off' : 'Sound On'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSkip}
                className="border border-warm-ivory/30 bg-deep-black/55 backdrop-blur-md px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-warm-ivory hover:border-muted-gold hover:text-muted-gold transition-colors cursor-pointer"
              >
                {locale === 'ar' ? 'تخطي' : 'Skip Intro'}
              </button>
            </div>
          </div>

          {/* Real Post-Production Typography Safe Area */}
          <div className="pointer-events-none relative z-10 flex h-[calc(100%-130px)] flex-col justify-end px-6 md:px-16 pb-14">
            <AnimatePresence mode="wait">
              {!isFinalBrand ? (
                <motion.div
                  key={activePhase.key}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.35, ease: cinematicEase }}
                  className="max-w-2xl space-y-2.5"
                >
                  <p className="font-serif text-2xl sm:text-3xl md:text-4xl text-warm-ivory tracking-[-0.01em]">
                    {locale === 'ar' ? activePhase.titleAr : activePhase.title}
                  </p>
                  <p className="text-xs sm:text-sm text-[#E7E2D8]/85 tracking-wide">
                    {locale === 'ar' ? activePhase.subtitleAr : activePhase.subtitle}
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="estora-final-lockup"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.85, ease: cinematicEase }}
                  className="max-w-xl space-y-4"
                >
                  <p className="font-serif text-4xl sm:text-5xl md:text-6xl tracking-[0.26em] font-medium text-warm-ivory">
                    ESTORA
                  </p>
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.8, delay: 0.2, ease: cinematicEase }}
                    className="h-[1px] w-40 origin-left bg-muted-gold"
                  />
                  <p className="text-[11px] sm:text-xs font-medium uppercase tracking-[0.22em] text-[#E7E2D8]">
                    {locale === 'ar' ? activePhase.subtitleAr : activePhase.subtitle}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Fine Gold Timeline Progress Line */}
          <div className="absolute bottom-6 left-6 right-6 md:left-16 md:right-16 z-20">
            <div className="h-[1px] w-full bg-warm-ivory/20 overflow-hidden">
              <div
                style={{ transform: `scaleX(${Math.max(0.03, progress)})` }}
                className="h-full w-full origin-left bg-muted-gold transition-transform duration-300 ease-out"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
