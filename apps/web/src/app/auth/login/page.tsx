'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ApiError, estoraApi } from '@/lib/api';
import { useAuthStore, useToastStore } from '@/lib/stores';
import { EstoraButton, EstoraInput } from '@/components/ui/DesignSystem';

const loginSchema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const DEMO_ACCOUNTS = [
  { label: 'Buyer', email: 'buyer@estora.eg', pass: 'EstoraBuyer!2026' },
  { label: 'Independent Agent', email: 'agent@estora.eg', pass: 'EstoraAgent!2026' },
  { label: 'Agency', email: 'agency@nileatelier.eg', pass: 'EstoraAgency!2026' },
  { label: 'Developer', email: 'developer@palmsands.eg', pass: 'EstoraDev!2026' },
  { label: 'Admin', email: 'admin@estora.eg', pass: 'EstoraAdmin!2026' },
];

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const pushToast = useToastStore((s) => s.pushToast);

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  const redirectByRole = (role: string) => {
    if (role === 'admin') router.push('/dashboard/admin');
    else if (role === 'developer') router.push('/dashboard/developer');
    else if (role === 'agent' || role === 'agency') router.push('/dashboard/agent');
    else router.push('/dashboard/buyer');
  };

  const handleLogin = async (email: string, password: string) => {
    try {
      const res = await estoraApi.login(email, password);
      setSession(res.user, res.access_token);
      pushToast({ variant: 'success', title: `Welcome back, ${res.user.full_name}` });
      redirectByRole(res.user.role);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Authentication failed',
        description: err instanceof ApiError ? err.message : 'Invalid credentials.',
      });
    }
  };

  return (
    <div className="mx-auto max-w-xl px-5 py-16 md:py-24">
      <div className="border border-border-sand bg-soft-white p-8 md:p-10 shadow-floating space-y-6">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
            ESTORA PORTAL ACCESS
          </p>
          <h1 className="font-serif text-3xl text-charcoal">Sign In To Your Account</h1>
        </div>

        <form
          onSubmit={form.handleSubmit((v) => handleLogin(v.email, v.password))}
          className="space-y-4"
        >
          <EstoraInput
            label="Email Address"
            type="email"
            {...form.register('email')}
            error={form.formState.errors.email?.message}
          />
          <EstoraInput
            label="Password"
            type="password"
            {...form.register('password')}
            error={form.formState.errors.password?.message}
          />
          <EstoraButton
            type="submit"
            className="w-full"
            disabled={form.formState.isSubmitting}
          >
            Sign In
          </EstoraButton>
        </form>

        {process.env.NEXT_PUBLIC_DEMO_MODE !== 'false' && (
          <div className="border-t border-border-sand pt-5 space-y-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-warm-gray">
              Development Demo Accounts (Click To Sign In)
            </p>
            <div className="flex flex-wrap gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => handleLogin(acc.email, acc.pass)}
                  className="border border-border-sand bg-warm-ivory/60 px-3 py-1.5 text-xs font-medium text-charcoal hover:border-charcoal"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="text-xs text-[#5F5E5A]">
          New to ESTORA?{' '}
          <Link href="/auth/register" className="text-gold-deep font-semibold underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
