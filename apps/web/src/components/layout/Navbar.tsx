'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Globe, Menu, Sparkles, User as UserIcon, X } from 'lucide-react';
import { useAuthStore, useLocaleStore } from '@/lib/stores';
import { useT } from '@/lib/i18n';
import { estoraApi } from '@/lib/api';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, toggleLocale } = useLocaleStore();
  const { user, clearSession } = useAuthStore();
  const t = useT(locale);
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardHref =
    user?.role === 'admin'
      ? '/dashboard/admin'
      : user?.role === 'developer'
        ? '/dashboard/developer'
        : user?.role === 'agent' || user?.role === 'agency'
          ? '/dashboard/agent'
          : '/dashboard/buyer';

  const handleSignOut = async () => {
    try {
      await estoraApi.logout();
    } catch {
      // clear locally regardless
    }
    clearSession();
    router.push('/');
  };

  const navItems = [
    { href: '/discover', label: t.nav.discover },
    { href: '/projects', label: t.nav.projects },
    { href: '/developers', label: t.nav.developers },
    { href: '/agents', label: t.nav.agents },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-border-sand bg-warm-ivory/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-editorial items-center justify-between px-5 md:px-16">
        <Link href="/" className="flex items-center gap-3">
          <span className="font-serif text-2xl tracking-[0.22em] font-medium text-charcoal">
            ESTORA
          </span>
          <span className="hidden sm:inline-block h-4 w-[1px] bg-border-sand" />
          <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-[0.18em] text-warm-gray">
            EGYPT
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-8">
          {navItems.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`estora-link-underline text-xs font-medium uppercase tracking-[0.14em] transition-colors ${
                  active ? 'text-charcoal' : 'text-[#5F5E5A] hover:text-charcoal'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/ai-concierge"
            className="inline-flex items-center gap-1.5 border border-muted-gold/60 bg-deep-black px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-warm-ivory transition-colors hover:border-muted-gold hover:text-muted-gold"
          >
            <Sparkles className="h-3.5 w-3.5 text-muted-gold" />
            {t.nav.ai}
          </Link>
        </nav>

        <div className="hidden lg:flex items-center gap-4">
          <button
            type="button"
            onClick={toggleLocale}
            aria-label="Switch language"
            className="inline-flex items-center gap-1.5 border border-border-sand px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-charcoal hover:border-charcoal transition-colors"
          >
            <Globe className="h-3.5 w-3.5 text-muted-gold" />
            {locale === 'en' ? 'AR' : 'EN'}
          </button>

          {user ? (
            <div className="flex items-center gap-3">
              <Link
                href={dashboardHref}
                className="inline-flex items-center gap-2 border border-border-sand bg-soft-white px-4 py-2 text-xs font-medium text-charcoal hover:border-charcoal transition-colors"
              >
                <UserIcon className="h-3.5 w-3.5 text-muted-gold" />
                <span>{user.full_name.split(' ')[0]}</span>
                <span className="text-[10px] uppercase tracking-wider text-warm-gray">
                  ({user.role})
                </span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="text-xs uppercase tracking-[0.14em] text-warm-gray hover:text-charcoal"
              >
                {t.nav.signOut}
              </button>
            </div>
          ) : (
            <Link
              href="/auth/login"
              className="border border-charcoal bg-charcoal px-5 py-2 text-xs font-medium uppercase tracking-[0.14em] text-warm-ivory hover:bg-deep-black transition-colors"
            >
              {t.nav.signIn}
            </Link>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle menu"
          className="lg:hidden p-2 text-charcoal"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-border-sand bg-warm-ivory px-5 py-6 space-y-4">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block text-sm uppercase tracking-[0.14em] text-charcoal py-1.5"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/ai-concierge"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2 text-sm uppercase tracking-[0.14em] text-gold-deep py-1.5"
          >
            <Sparkles className="h-4 w-4 text-muted-gold" />
            {t.nav.ai}
          </Link>
          <div className="pt-4 border-t border-border-sand flex items-center justify-between">
            <button
              type="button"
              onClick={toggleLocale}
              className="border border-border-sand px-3 py-1.5 text-xs font-semibold"
            >
              {locale === 'en' ? 'العربية (RTL)' : 'English (LTR)'}
            </button>
            {user ? (
              <Link
                href={dashboardHref}
                onClick={() => setMobileOpen(false)}
                className="bg-charcoal px-4 py-2 text-xs text-warm-ivory"
              >
                {t.nav.dashboard}
              </Link>
            ) : (
              <Link
                href="/auth/login"
                onClick={() => setMobileOpen(false)}
                className="bg-charcoal px-4 py-2 text-xs text-warm-ivory"
              >
                {t.nav.signIn}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
