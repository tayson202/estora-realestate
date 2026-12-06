'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import type { UserRole } from '@estora/shared-types';
import { useAuthStore } from '@/lib/stores';

export function DashboardShell({
  title,
  eyebrow,
  allowedRoles,
  children,
}: {
  title: string;
  eyebrow: string;
  allowedRoles: UserRole[];
  children: ReactNode;
}) {
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-24 text-center space-y-4">
        <h1 className="font-serif text-3xl text-charcoal">Authentication Required</h1>
        <p className="text-sm text-[#5F5E5A]">Please sign in to access your ESTORA portal.</p>
        <Link
          href="/auth/login"
          className="inline-block bg-charcoal px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-warm-ivory"
        >
          Go to Sign In
        </Link>
      </div>
    );
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-24 text-center space-y-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-estora-error">
          Access Restricted
        </p>
        <h1 className="font-serif text-3xl text-charcoal">
          Role &ldquo;{user.role}&rdquo; cannot access this portal
        </h1>
        <p className="text-sm text-[#5F5E5A]">
          Permissions are enforced on both the backend API and workspace portals.
        </p>
        <Link
          href="/"
          className="inline-block border border-charcoal px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal"
        >
          Return Home
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-editorial px-5 md:px-16 py-10 space-y-8">
      <div className="border-b border-border-sand pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
            {eyebrow}
          </p>
          <h1 className="font-serif text-3xl md:text-4xl text-charcoal mt-1">{title}</h1>
        </div>
        <div className="text-xs text-[#5F5E5A]">
          Signed in as <strong className="text-charcoal">{user.full_name}</strong> ·{' '}
          <span className="uppercase tracking-wider text-gold-deep">{user.role}</span>
          {user.organization_name && ` · ${user.organization_name}`}
        </div>
      </div>
      {children}
    </div>
  );
}
