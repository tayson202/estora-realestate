'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { cinematicEase } from './variants';

export function CinematicIntro({ onComplete }: { onComplete?: () => void }) {
  const prefersReduced = useReducedMotion();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (prefersReduced) {
      onComplete?.();
      return;
    }
    const seen = typeof window !== 'undefined' ? sessionStorage.getItem('estora_intro_seen') : '1';
    if (seen) {
      onComplete?.();
      return;
    }
    setVisible(true);
    const timer = window.setTimeout(() => {
      sessionStorage.setItem('estora_intro_seen', '1');
      setVisible(false);
      onComplete?.();
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [prefersReduced, onComplete]);

  const handleSkip = () => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('estora_intro_seen', '1');
    }
    setVisible(false);
    onComplete?.();
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="estora-intro"
          initial={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
          exit={{
            clipPath: 'inset(0% 0% 100% 0%)',
            transition: { duration: 0.85, ease: cinematicEase },
          }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-deep-black text-warm-ivory px-6"
          aria-label="ESTORA Architectural Intro"
        >
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: cinematicEase }}
            className="text-center"
          >
            <p className="font-serif text-4xl md:text-6xl tracking-[0.26em] font-medium text-warm-ivory">
              ESTORA
            </p>
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.75, delay: 0.35, ease: cinematicEase }}
              className="mx-auto my-5 h-[1px] w-40 origin-center bg-muted-gold"
            />
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.65 }}
              className="text-[11px] uppercase tracking-[0.22em] text-warm-gray"
            >
              Curated Architecture Across Egypt
            </motion.p>
          </motion.div>

          <button
            type="button"
            onClick={handleSkip}
            className="mt-12 border border-[#31302D] px-5 py-2 text-[11px] uppercase tracking-[0.18em] text-warm-ivory/75 transition-colors hover:border-muted-gold hover:text-muted-gold"
          >
            Skip Intro
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
