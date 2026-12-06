'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ApiError, estoraApi } from '@/lib/api';
import { useAuthStore, useToastStore } from '@/lib/stores';
import { EstoraButton, EstoraInput, EstoraSelect } from '@/components/ui/DesignSystem';

const registerSchema = z.object({
  full_name: z.string().min(2, 'Full name required'),
  email: z.string().email('Valid email required'),
  phone: z.string().optional(),
  password: z.string().min(8, 'Minimum 8 characters required'),
  role: z.enum(['buyer', 'agent', 'agency', 'developer']),
  organization_name: z.string().optional(),
});

export default function RegisterPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const pushToast = useToastStore((s) => s.pushToast);

  const form = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'buyer' },
  });

  const selectedRole = form.watch('role');

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const res = await estoraApi.register(values);
      setSession(res.user, res.access_token);
      pushToast({ variant: 'success', title: 'Account created', description: 'Welcome to ESTORA.' });
      if (res.user.role === 'developer') router.push('/dashboard/developer');
      else if (res.user.role === 'agent' || res.user.role === 'agency') router.push('/dashboard/agent');
      else router.push('/dashboard/buyer');
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Registration failed',
        description: err instanceof ApiError ? err.message : 'Please review your inputs.',
      });
    }
  });

  return (
    <div className="mx-auto max-w-xl px-5 py-14 md:py-20">
      <div className="border border-border-sand bg-soft-white p-8 md:p-10 shadow-floating space-y-6">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
            JOIN ESTORA
          </p>
          <h1 className="font-serif text-3xl text-charcoal">Create Your ESTORA Account</h1>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <EstoraSelect label="Account Role" {...form.register('role')}>
            <option value="buyer">Buyer / Renter</option>
            <option value="agent">Independent Real Estate Agent</option>
            <option value="agency">Real Estate Agency</option>
            <option value="developer">Property Developer</option>
          </EstoraSelect>

          <EstoraInput
            label="Full Name"
            {...form.register('full_name')}
            error={form.formState.errors.full_name?.message}
          />
          {selectedRole !== 'buyer' && (
            <EstoraInput
              label="Organization / Brokerage / Developer Name"
              {...form.register('organization_name')}
            />
          )}
          <EstoraInput
            label="Email Address"
            type="email"
            {...form.register('email')}
            error={form.formState.errors.email?.message}
          />
          <EstoraInput label="Phone (Egypt / International)" {...form.register('phone')} />
          <EstoraInput
            label="Password (min 8 chars)"
            type="password"
            {...form.register('password')}
            error={form.formState.errors.password?.message}
          />

          <EstoraButton type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            Create Account
          </EstoraButton>
        </form>

        <p className="text-xs text-[#5F5E5A]">
          Already registered?{' '}
          <Link href="/auth/login" className="text-gold-deep font-semibold underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
