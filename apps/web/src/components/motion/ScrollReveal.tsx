'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';

export function ScrollClipReveal({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (prefersReduced || !containerRef.current) return;
    let ctx: { revert: () => void } | null = null;
    let active = true;

    (async () => {
      const gsapMod = await import('gsap');
      const stMod = await import('gsap/ScrollTrigger');
      if (!active || !containerRef.current) return;
      const gsap = gsapMod.default;
      const ScrollTrigger = stMod.ScrollTrigger;
      gsap.registerPlugin(ScrollTrigger);

      ctx = gsap.context(() => {
        gsap.fromTo(
          containerRef.current,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.85,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: containerRef.current,
              start: 'top 86%',
              once: true,
            },
          },
        );
      }, containerRef);
    })();

    return () => {
      active = false;
      ctx?.revert();
    };
  }, [prefersReduced]);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
}

export function ScrollProgressBar() {
  const barRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (prefersReduced || !barRef.current) return;
    let ctx: { revert: () => void } | null = null;
    let active = true;

    (async () => {
      const gsapMod = await import('gsap');
      const stMod = await import('gsap/ScrollTrigger');
      if (!active || !barRef.current) return;
      const gsap = gsapMod.default;
      const ScrollTrigger = stMod.ScrollTrigger;
      gsap.registerPlugin(ScrollTrigger);

      ctx = gsap.context(() => {
        gsap.to(barRef.current, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: document.documentElement,
            start: 'top top',
            end: 'bottom bottom',
            scrub: true,
          },
        });
      });
    })();

    return () => {
      active = false;
      ctx?.revert();
    };
  }, [prefersReduced]);

  return (
    <div
      ref={barRef}
      style={{ transform: 'scaleX(0)' }}
      className="fixed top-0 left-0 right-0 z-[60] h-[2px] origin-left bg-muted-gold pointer-events-none"
    />
  );
}
