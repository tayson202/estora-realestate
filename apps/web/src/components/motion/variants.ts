import type { Transition, Variants } from 'framer-motion';

export const cinematicEase = [0.16, 1, 0.3, 1] as const;
export const microEase = [0.2, 0, 0, 1] as const;

export const transitions = {
  micro: { duration: 0.22, ease: microEase } satisfies Transition,
  cardHover: { duration: 0.5, ease: cinematicEase } satisfies Transition,
  surfaceEnter: { duration: 0.6, ease: cinematicEase } satisfies Transition,
  cinematicReveal: { duration: 0.95, ease: cinematicEase } satisfies Transition,
};

export const surfaceEnterVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: transitions.surfaceEnter,
  },
};

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.05,
    },
  },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 22 },
  visible: {
    opacity: 1,
    y: 0,
    transition: transitions.surfaceEnter,
  },
};

export const modalBackdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: transitions.micro },
  exit: { opacity: 0, transition: transitions.micro },
};

export const modalPanelVariants: Variants = {
  hidden: { opacity: 0, scale: 0.97, y: 12 },
  visible: { opacity: 1, scale: 1, y: 0, transition: transitions.surfaceEnter },
  exit: { opacity: 0, scale: 0.98, y: 8, transition: transitions.micro },
};
