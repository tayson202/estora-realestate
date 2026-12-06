'use client';

import {
  useEffect,
  useState,
  type ReactNode,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useToastStore } from '@/lib/stores';
import { modalBackdropVariants, modalPanelVariants } from '../motion/variants';

export function EstoraButton({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'gold' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}) {
  const variants = {
    primary: 'bg-charcoal text-warm-ivory hover:bg-deep-black border border-charcoal',
    gold: 'bg-muted-gold text-deep-black hover:bg-[#a68a53] border border-muted-gold',
    outline: 'bg-transparent text-charcoal border border-border-sand hover:border-charcoal',
    ghost: 'bg-transparent text-charcoal hover:bg-border-sand/40 border border-transparent',
  };
  const sizes = {
    sm: 'px-3.5 py-2 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-7 py-3.5 text-sm',
  };

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-[2px] font-medium tracking-wide transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function EstoraInput({
  label,
  error,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5F5E5A]">
          {label}
        </label>
      )}
      <input
        className={`w-full rounded-[2px] border border-border-sand bg-soft-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-warm-gray focus:border-charcoal focus:outline-none transition-colors ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-estora-error">{error}</p>}
    </div>
  );
}

export function EstoraSelect({
  label,
  children,
  className = '',
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5F5E5A]">
          {label}
        </label>
      )}
      <select
        className={`w-full rounded-[2px] border border-border-sand bg-soft-white px-3.5 py-2.5 text-sm text-charcoal focus:border-charcoal focus:outline-none transition-colors ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}

export function EstoraBadge({
  variant = 'neutral',
  children,
  className = '',
}: {
  variant?: 'neutral' | 'gold' | 'verified' | 'dark' | 'error';
  children: ReactNode;
  className?: string;
}) {
  const styles = {
    neutral: 'border border-border-sand bg-warm-ivory text-charcoal',
    gold: 'border border-muted-gold/40 bg-gold-tint/70 text-gold-deep',
    verified: 'bg-estora-success text-white',
    dark: 'bg-deep-black text-warm-ivory',
    error: 'bg-estora-error text-white',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[2px] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function PropertyCardSkeleton() {
  return (
    <div className="border border-border-sand bg-soft-white overflow-hidden">
      <div className="shimmer-wave aspect-[4/3] w-full bg-[#EAE5DC]" />
      <div className="p-5 space-y-3">
        <div className="shimmer-wave h-3 w-24 bg-[#EAE5DC]" />
        <div className="shimmer-wave h-5 w-4/5 bg-[#EAE5DC]" />
        <div className="shimmer-wave h-4 w-1/2 bg-[#EAE5DC]" />
        <div className="pt-3 border-t border-border-sand flex justify-between">
          <div className="shimmer-wave h-4 w-28 bg-[#EAE5DC]" />
          <div className="shimmer-wave h-4 w-16 bg-[#EAE5DC]" />
        </div>
      </div>
    </div>
  );
}

export function EstoraModal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          variants={modalBackdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-deep-black/75 p-4 backdrop-blur-md"
        >
          <motion.div
            variants={modalPanelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl border border-border-sand bg-soft-white p-6 md:p-8 shadow-floating max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-border-sand pb-4 mb-5">
              <h3 className="font-serif text-2xl text-charcoal">{title}</h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="p-1 text-warm-gray hover:text-charcoal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function EstoraToastViewport() {
  const { toasts, dismissToast } = useToastStore();
  return (
    <div className="fixed bottom-5 end-5 z-[10000] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className={`pointer-events-auto border p-4 shadow-floating ${
              t.variant === 'error'
                ? 'border-estora-error bg-soft-white text-charcoal'
                : t.variant === 'success'
                  ? 'border-estora-success bg-charcoal text-warm-ivory'
                  : 'border-border-sand bg-charcoal text-warm-ivory'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">{t.title}</p>
                {t.description && <p className="mt-1 text-xs opacity-80">{t.description}</p>}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(t.id)}
                className="opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
