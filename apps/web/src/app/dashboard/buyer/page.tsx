'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bell, Calendar, Heart, MessageSquare, Search, Sparkles, User } from 'lucide-react';
import { estoraApi } from '@/lib/api';
import { useAuthStore, useToastStore } from '@/lib/stores';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { PropertyCard } from '@/components/properties/PropertyCard';
import { EstoraButton, EstoraInput } from '@/components/ui/DesignSystem';

export default function BuyerDashboardPage() {
  const { user, updateUser } = useAuthStore();
  const pushToast = useToastStore((s) => s.pushToast);
  const [tab, setTab] = useState<'overview' | 'favorites' | 'inquiries' | 'appointments' | 'saved' | 'ai' | 'profile'>('overview');

  const { data: favorites, refetch: refetchFavs } = useQuery({
    queryKey: ['buyer-favorites'],
    queryFn: estoraApi.listFavorites,
    enabled: Boolean(user),
  });
  const { data: inquiries } = useQuery({
    queryKey: ['buyer-inquiries'],
    queryFn: estoraApi.listMyInquiries,
    enabled: Boolean(user),
  });
  const { data: appointments, refetch: refetchAppts } = useQuery({
    queryKey: ['buyer-appointments'],
    queryFn: estoraApi.listMyAppointments,
    enabled: Boolean(user),
  });
  const { data: savedSearches, refetch: refetchSaved } = useQuery({
    queryKey: ['buyer-saved-searches'],
    queryFn: estoraApi.listSavedSearches,
    enabled: Boolean(user),
  });
  const { data: aiConvos } = useQuery({
    queryKey: ['buyer-ai-convos'],
    queryFn: estoraApi.listAIConversations,
    enabled: Boolean(user),
  });

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [emailAlerts, setEmailAlerts] = useState(true);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await estoraApi.updateMe({
        full_name: fullName,
        phone,
        notification_preferences: { email_alerts: emailAlerts, appointment_reminders: true },
      });
      updateUser(updated);
      pushToast({ variant: 'success', title: 'Profile & notification settings saved' });
    } catch {
      pushToast({ variant: 'error', title: 'Failed to update profile' });
    }
  };

  return (
    <DashboardShell
      eyebrow="BUYER & RENTER PORTFOLIO"
      title="Your Private Residence Desk"
      allowedRoles={['buyer', 'admin']}
    >
      <div className="flex flex-wrap gap-2 border-b border-border-sand pb-4">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'favorites', label: `Favorites (${favorites?.length ?? 0})`, icon: Heart },
          { id: 'appointments', label: `Viewings (${appointments?.length ?? 0})`, icon: Calendar },
          { id: 'inquiries', label: `Inquiries (${inquiries?.length ?? 0})`, icon: MessageSquare },
          { id: 'saved', label: `Saved Searches (${savedSearches?.length ?? 0})`, icon: Search },
          { id: 'ai', label: `AI History (${aiConvos?.length ?? 0})`, icon: Sparkles },
          { id: 'profile', label: 'Profile & Alerts', icon: User },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] border transition-colors ${
              tab === item.id
                ? 'border-charcoal bg-charcoal text-warm-ivory'
                : 'border-border-sand bg-soft-white text-charcoal hover:border-charcoal'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { label: 'Saved Favorites', value: favorites?.length ?? 0 },
            { label: 'Scheduled Viewings', value: appointments?.length ?? 0 },
            { label: 'Active Inquiries', value: inquiries?.length ?? 0 },
            { label: 'Saved Search Alerts', value: savedSearches?.length ?? 0 },
          ].map((stat) => (
            <div key={stat.label} className="border border-border-sand bg-soft-white p-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-warm-gray">
                {stat.label}
              </p>
              <p className="font-serif text-4xl text-charcoal mt-2 tabular-nums">{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'favorites' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(favorites || []).map((p) => (
            <PropertyCard key={p.id} property={p} onFavoriteToggled={() => refetchFavs()} />
          ))}
          {(!favorites || favorites.length === 0) && (
            <p className="text-sm text-[#5F5E5A]">No saved residences yet. Explore the catalog to curate favorites.</p>
          )}
        </div>
      )}

      {tab === 'appointments' && (
        <div className="space-y-4">
          {(appointments || []).map((a) => (
            <div
              key={String(a.id)}
              className="border border-border-sand bg-soft-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <Link href={`/properties/${a.property_slug}`} className="font-serif text-xl text-charcoal hover:underline">
                  {String(a.property_title)}
                </Link>
                <p className="text-xs text-[#5F5E5A] mt-1">
                  {new Date(String(a.scheduled_at)).toLocaleString()} · {String(a.viewing_type)} · Status:{' '}
                  <strong className="uppercase">{String(a.status)}</strong>
                </p>
              </div>
              {a.status !== 'cancelled' && (
                <EstoraButton
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    await estoraApi.cancelAppointment(String(a.id));
                    refetchAppts();
                    pushToast({ title: 'Appointment cancelled' });
                  }}
                >
                  Cancel Viewing
                </EstoraButton>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'inquiries' && (
        <div className="space-y-4">
          {(inquiries || []).map((inq) => (
            <div key={String(inq.id)} className="border border-border-sand bg-soft-white p-5 space-y-1">
              <p className="font-serif text-xl text-charcoal">{String(inq.property_title)}</p>
              <p className="text-sm text-[#5F5E5A]">{String(inq.message)}</p>
              <p className="text-xs uppercase tracking-wider text-gold-deep">
                Status: {String(inq.status)}
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === 'saved' && (
        <div className="space-y-4">
          {(savedSearches || []).map((s) => (
            <div key={s.id} className="border border-border-sand bg-soft-white p-5 flex items-center justify-between">
              <div>
                <p className="font-serif text-xl text-charcoal">{s.name}</p>
                <p className="text-xs text-[#5F5E5A]">Alerts: {s.alert_frequency}</p>
              </div>
              <EstoraButton
                variant="outline"
                size="sm"
                onClick={async () => {
                  await estoraApi.deleteSavedSearch(s.id);
                  refetchSaved();
                }}
              >
                Remove
              </EstoraButton>
            </div>
          ))}
        </div>
      )}

      {tab === 'ai' && (
        <div className="space-y-4">
          {(aiConvos || []).map((c) => (
            <div key={String(c.id)} className="border border-border-sand bg-soft-white p-5 space-y-2">
              <p className="font-serif text-xl text-charcoal">{String(c.title)}</p>
              <p className="text-xs text-[#5F5E5A]">
                {(c.messages as unknown[] | undefined)?.length ?? 0} messages
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="max-w-lg border border-border-sand bg-soft-white p-6 space-y-4">
          <EstoraInput label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <EstoraInput label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <label className="flex items-center gap-2 text-sm text-charcoal">
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={(e) => setEmailAlerts(e.target.checked)}
            />
            <Bell className="h-4 w-4 text-muted-gold" />
            Receive property match & appointment email alerts
          </label>
          <EstoraButton type="submit">Save Settings</EstoraButton>
        </form>
      )}
    </DashboardShell>
  );
}
