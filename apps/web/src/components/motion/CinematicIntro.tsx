'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import { useIntroStore, useLocaleStore } from '@/lib/stores';
import { cinematicEase } from './variants';
import type { SceneStageInfo } from '../intro/ArchitecturalSceneCanvas';
import { ArchitecturalAmbientAudio } from '../intro/ambientAudio';

const ArchitecturalSceneCanvas = dynamic(
  () =>
    import('../intro/ArchitecturalSceneCanvas').then(
      (mod) => mod.ArchitecturalSceneCanvas,
    ),
  { ssr: false },
);

const SCENE_CHAPTERS = [
  {
    code: '01',
    enLabel: 'THE EMPTY LAND',
    arLabel: 'الأرض البكر',
    enHeadline: 'EVERYTHING BEGINS WITH A VISION.',
    arHeadline: 'كل شيء يبدأ برؤية.',
  },
  {
    code: '02',
    enLabel: 'EXCAVATION & FOUNDATION',
    arLabel: 'الحفر والأساسات',
    enHeadline: 'FOUNDATIONS ANCHORED IN PRECISION.',
    arHeadline: 'أساسات راسخة بدقة هندسية.',
  },
  {
    code: '03',
    enLabel: 'STRUCTURAL CONSTRUCTION',
    arLabel: 'الهيكل الإنشائي',
    enHeadline: 'STRUCTURE RISING IN PROPORTION.',
    arHeadline: 'بناء يرتقي بتوازن وتناسق.',
  },
  {
    code: '04',
    enLabel: 'ARCHITECTURAL TRANSFORMATION',
    arLabel: 'التحول المعماري',
    enHeadline: 'LIMESTONE, BRONZE, AND DAYLIGHT.',
    arHeadline: 'الحجر الجيري والبرونز وضوء النهار.',
  },
  {
    code: '05',
    enLabel: 'LANDSCAPE & FINISHING',
    arLabel: 'تنسيق الحدائق والتشطيبات',
    enHeadline: 'SANCTUARY & LANDSCAPE COMPLETED.',
    arHeadline: 'اكتمل الملاذ والطبيعة المحيطة.',
  },
  {
    code: '06',
    enLabel: 'FROM VISION TO REALITY',
    arLabel: 'من الرؤية إلى الواقع',
    enHeadline: '',
    arHeadline: '',
  },
] as const;

export function CinematicIntro({ onComplete }: { onComplete?: () => void }) {
  const prefersReduced = useReducedMotion();
  const locale = useLocaleStore((s) => s.locale);
  const replayRequested = useIntroStore((s) => s.replayRequested);

  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [hasPreRenderedFilm, setHasPreRenderedFilm] = useState(false);
  const [stage, setStage] = useState<SceneStageInfo>({ sceneIndex: 0, progress: 0 });
  const [muted, setMuted] = useState(true);
  const [runKey, setRunKey] = useState(0);

  const audioRef = useRef<ArchitecturalAmbientAudio | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const finishTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setMounted(true);
    // Check if pre-rendered architectural brand film exists in public/videos/
    fetch('/videos/estora-brand-film.mp4', { method: 'HEAD' })
      .then((res) => {
        if (res.ok) setHasPreRenderedFilm(true);
      })
      .catch(() => {});
  }, []);

  // Initial mount check
  useEffect(() => {
    if (prefersReduced) {
      onComplete?.();
      return;
    }
    const seen = typeof window !== 'undefined' ? sessionStorage.getItem('estora_intro_seen') : '1';
    if (!seen) {
      setVisible(true);
    } else {
      onComplete?.();
    }
  }, [prefersReduced, onComplete]);

  // Explicit replay request from homepage
  useEffect(() => {
    if (replayRequested > 0 && !prefersReduced) {
      setStage({ sceneIndex: 0, progress: 0 });
      setWebglFailed(false);
      setRunKey((k) => k + 1);
      setVisible(true);
    }
  }, [replayRequested, prefersReduced]);

  // Body scroll lock while cinematic intro is active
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
      if (finishTimerRef.current) window.clearTimeout(finishTimerRef.current);
      audioRef.current?.dispose();
      audioRef.current = null;
      setMuted(true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const closeIntro = useCallback(() => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('estora_intro_seen', '1');
    }
    audioRef.current?.mute();
    setVisible(false);
    onComplete?.();
  }, [onComplete]);

  const handleSkip = useCallback(() => {
    if (finishTimerRef.current) window.clearTimeout(finishTimerRef.current);
    closeIntro();
  }, [closeIntro]);

  const handleTimelineComplete = useCallback(() => {
    // Hold the completed final brand reveal briefly before transitioning to homepage
    finishTimerRef.current = window.setTimeout(() => {
      closeIntro();
    }, 1800);
  }, [closeIntro]);

  const handleStageUpdate = useCallback((info: SceneStageInfo) => {
    setStage(info);
  }, []);

  const handleWebGLUnavailable = useCallback(() => {
    setWebglFailed(true);
    finishTimerRef.current = window.setTimeout(() => {
      closeIntro();
    }, 2800);
  }, [closeIntro]);

  const toggleSound = () => {
    if (hasPreRenderedFilm && videoRef.current) {
      videoRef.current.muted = !muted;
      setMuted(!muted);
      return;
    }
    if (!audioRef.current) {
      audioRef.current = new ArchitecturalAmbientAudio();
    }
    if (muted) {
      audioRef.current.startUnmuted();
      setMuted(false);
    } else {
      audioRef.current.mute();
      setMuted(true);
    }
  };

  if (!mounted) return null;

  const currentChapter = SCENE_CHAPTERS[stage.sceneIndex] || SCENE_CHAPTERS[0];
  const isFinalReveal = stage.sceneIndex === 5 || webglFailed;

  return createPortal(
    <AnimatePresence>
      {visible && (
        <motion.div
          key={`estora-construction-intro-${runKey}`}
          role="dialog"
          aria-modal="true"
          aria-label="ESTORA Architectural Construction Film"
          initial={{ opacity: 1 }}
          exit={{
            clipPath: 'inset(0% 0% 100% 0%)',
            opacity: 0,
            transition: { duration: 0.9, ease: cinematicEase },
          }}
          className="fixed inset-0 w-screen h-screen z-[10000] bg-[#090908] text-warm-ivory overflow-hidden select-none"
        >
          {/* Pre-rendered Brand Film Video (when supplied) -> 3D WebGL Fallback -> Static Fallback */}
          {hasPreRenderedFilm ? (
            <video
              ref={videoRef}
              autoPlay
              muted={muted}
              playsInline
              preload="metadata"
              poster="/images/properties/hero-villa-new-cairo.jpg"
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (!v.duration) return;
                const p = Math.min(1, v.currentTime / v.duration);
                let sceneIdx = 0;
                if (p < 0.14) sceneIdx = 0;
                else if (p < 0.30) sceneIdx = 1;
                else if (p < 0.50) sceneIdx = 2;
                else if (p < 0.68) sceneIdx = 3;
                else if (p < 0.84) sceneIdx = 4;
                else sceneIdx = 5;
                setStage({ sceneIndex: sceneIdx, progress: p });
              }}
              onEnded={handleTimelineComplete}
              className="absolute inset-0 w-full h-full object-cover"
            >
              <source src="/videos/estora-brand-film.webm" type="video/webm" />
              <source src="/videos/estora-brand-film.mp4" type="video/mp4" />
            </video>
          ) : webglFailed ? (
            <div className="absolute inset-0">
              <Image
                src="/images/properties/hero-villa-new-cairo.jpg"
                alt="ESTORA Completed Architecture"
                fill
                priority
                className="object-cover opacity-70"
              />
            </div>
          ) : (
            <ArchitecturalSceneCanvas
              key={runKey}
              onStageUpdate={handleStageUpdate}
              onTimelineComplete={handleTimelineComplete}
              onWebGLUnavailable={handleWebGLUnavailable}
            />
          )}

          {/* Subtle Cinematic Vignette */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-deep-black/75 via-transparent to-deep-black/55" />

          {/* Top Bar: Chapter Indicator + Sound & Skip Controls */}
          <div className="relative z-20 flex items-center justify-between px-5 md:px-14 pt-6 md:pt-8">
            <div className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.2em]">
              <span className="text-muted-gold">{currentChapter.code} / 06</span>
              <span className="h-3 w-[1px] bg-warm-ivory/25" />
              <span className="text-warm-ivory/85">
                {locale === 'ar' ? currentChapter.arLabel : currentChapter.enLabel}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {!webglFailed && (
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={muted ? 'Enable ambient sound' : 'Mute ambient sound'}
                  className="inline-flex items-center gap-1.5 border border-warm-ivory/25 bg-deep-black/55 backdrop-blur-md px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-warm-ivory/85 hover:border-muted-gold hover:text-muted-gold transition-colors cursor-pointer"
                >
                  {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-muted-gold" />}
                  <span className="hidden sm:inline">{muted ? 'Sound Off' : 'Sound On'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSkip}
                className="border border-warm-ivory/30 bg-deep-black/60 backdrop-blur-md px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-warm-ivory hover:border-muted-gold hover:text-muted-gold transition-colors cursor-pointer"
              >
                {locale === 'ar' ? 'تخطي المقدمة' : 'Skip Intro'}
              </button>
            </div>
          </div>

          {/* Scene Narrative Overlay */}
          <div className="pointer-events-none relative z-10 flex h-[calc(100%-140px)] flex-col items-center justify-end pb-12 md:pb-16 px-6 text-center">
            <AnimatePresence mode="wait">
              {!isFinalReveal ? (
                <motion.div
                  key={currentChapter.code}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.65, ease: cinematicEase }}
                  className="max-w-2xl"
                >
                  <p className="text-[11px] md:text-xs font-semibold uppercase tracking-[0.26em] text-warm-ivory drop-shadow-md">
                    {locale === 'ar' ? currentChapter.arHeadline : currentChapter.enHeadline}
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="final-brand-reveal"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.85, ease: cinematicEase }}
                  className="max-w-2xl px-6 py-8 backdrop-blur-[2px] bg-deep-black/25 border border-warm-ivory/10"
                >
                  <motion.p
                    initial={{ opacity: 0, filter: 'blur(10px)', letterSpacing: '0.34em' }}
                    animate={{ opacity: 1, filter: 'blur(0px)', letterSpacing: '0.26em' }}
                    transition={{ duration: 1.0, ease: cinematicEase }}
                    className="font-serif text-4xl sm:text-5xl md:text-6xl font-medium text-warm-ivory"
                  >
                    ESTORA
                  </motion.p>
                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.75, delay: 0.35, ease: cinematicEase }}
                    className="mt-4 text-sm md:text-base tracking-wide text-[#E7E2D8]"
                  >
                    {locale === 'ar'
                      ? 'اعثر على ما هو أكثر من مجرد عقار. اعثر على مكانك.'
                      : 'Find More Than a Property. Find Your Place.'}
                  </motion.p>
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.85, delay: 0.55, ease: cinematicEase }}
                    className="mx-auto mt-5 h-[1px] w-48 origin-center bg-muted-gold"
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Minimal Branded Progress Bar */}
          <div className="absolute bottom-6 left-5 right-5 md:left-14 md:right-14 z-20 space-y-2">
            <div className="h-[2px] w-full bg-warm-ivory/15 overflow-hidden">
              <div
                style={{ transform: `scaleX(${Math.max(0.02, stage.progress)})` }}
                className="h-full w-full origin-left bg-muted-gold transition-transform duration-100 ease-linear"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
