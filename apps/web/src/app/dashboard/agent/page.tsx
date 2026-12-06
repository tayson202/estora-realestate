'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { formatEGP } from '@estora/design-system';
import { ApiError, estoraApi } from '@/lib/api';
import { useAuthStore, useToastStore } from '@/lib/stores';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { EstoraBadge, EstoraButton, EstoraInput, EstoraSelect } from '@/components/ui/DesignSystem';

export default function AgentDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);
  const [tab, setTab] = useState<'overview' | 'listings' | 'add' | 'leads' | 'appointments' | 'verification'>('overview');

  const { data: analytics } = useQuery({
    queryKey: ['org-analytics'],
    queryFn: estoraApi.getOrgAnalytics,
    enabled: Boolean(user),
  });
  const { data: myProps, refetch: refetchProps } = useQuery({
    queryKey: ['agent-my-properties'],
    queryFn: estoraApi.listMyOrgProperties,
    enabled: Boolean(user),
  });
  const { data: leads, refetch: refetchLeads } = useQuery({
    queryKey: ['agent-leads'],
    queryFn: estoraApi.listLeads,
    enabled: Boolean(user),
  });
  const { data: appointments } = useQuery({
    queryKey: ['agent-appointments'],
    queryFn: estoraApi.listMyAppointments,
    enabled: Boolean(user),
  });

  // Add Property + AI Listing Assistant state
  const [rawNotes, setRawNotes] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('New Cairo');
  const [areaName, setAreaName] = useState('Fifth Settlement');
  const [propertyType, setPropertyType] = useState('villa');
  const [purpose, setPurpose] = useState('buy');
  const [priceEgp, setPriceEgp] = useState(25000000);
  const [areaSqm, setAreaSqm] = useState(380);
  const [bedrooms, setBedrooms] = useState(4);
  const [bathrooms, setBathrooms] = useState(4);
  const [aiWarnings, setAiWarnings] = useState<string[]>([]);

  const handleRunListingAI = async () => {
    if (rawNotes.trim().length < 15) {
      pushToast({ variant: 'error', title: 'Enter at least 15 characters of raw notes first' });
      return;
    }
    try {
      const res = await estoraApi.aiAnalyzeListing({
        raw_notes: rawNotes,
        city,
        price_egp: priceEgp,
        area_sqm: areaSqm,
        property_type: propertyType,
      });
      setTitle(res.suggested_title);
      setDescription(res.suggested_description);
      const warnings: string[] = [];
      if (res.missing_fields.length) warnings.push(`Missing fields: ${res.missing_fields.join(', ')}`);
      if (res.possible_duplicates.length) warnings.push(`Possible duplicate listing detected (${res.possible_duplicates.length})`);
      setAiWarnings(warnings);
      pushToast({ variant: 'success', title: 'AI Listing Draft Ready for Your Review' });
    } catch {
      pushToast({ variant: 'error', title: 'AI Listing Assistant unavailable' });
    }
  };

  const handleCreateProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await estoraApi.createProperty({
        title,
        description,
        purpose,
        property_type: propertyType,
        price_egp: priceEgp,
        area_sqm: areaSqm,
        bedrooms,
        bathrooms,
        city,
        area_name: areaName,
      });
      pushToast({ variant: 'success', title: 'Draft property created', description: 'Submit it for moderation when ready.' });
      refetchProps();
      setTab('listings');
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Creation failed',
        description: err instanceof ApiError ? err.message : 'Check property inputs.',
      });
    }
  };

  return (
    <DashboardShell
      eyebrow="AGENT & AGENCY PORTAL"
      title="Brokerage & Advisory Console"
      allowedRoles={['agent', 'agency', 'admin']}
    >
      <div className="flex flex-wrap gap-2 border-b border-border-sand pb-4">
        {[
          { id: 'overview', label: 'Overview & Analytics' },
          { id: 'listings', label: `My Listings (${myProps?.length ?? 0})` },
          { id: 'add', label: 'Add Property + AI' },
          { id: 'leads', label: `Leads Inbox (${leads?.length ?? 0})` },
          { id: 'appointments', label: `Viewings (${appointments?.length ?? 0})` },
          { id: 'verification', label: 'Verification' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] border ${
              tab === item.id ? 'border-charcoal bg-charcoal text-warm-ivory' : 'border-border-sand bg-soft-white text-charcoal'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { label: 'Total Listings', value: analytics?.total_listings ?? 0 },
            { label: 'Published', value: analytics?.published_listings ?? 0 },
            { label: 'Total Views', value: analytics?.total_views ?? 0 },
            { label: 'Active Leads', value: analytics?.total_leads ?? 0 },
          ].map((s) => (
            <div key={s.label} className="border border-border-sand bg-soft-white p-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-warm-gray">{s.label}</p>
              <p className="font-serif text-4xl text-charcoal mt-2 tabular-nums">{String(s.value)}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'listings' && (
        <div className="overflow-x-auto border border-border-sand bg-soft-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border-sand bg-warm-ivory/60 text-[11px] uppercase tracking-[0.14em] text-warm-gray">
              <tr>
                <th className="px-5 py-3">Residence</th>
                <th className="px-5 py-3">Corridor</th>
                <th className="px-5 py-3">Price</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-sand">
              {(myProps || []).map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3.5 font-medium">{p.title}</td>
                  <td className="px-5 py-3.5">{p.city}</td>
                  <td className="px-5 py-3.5 tabular-nums">{formatEGP(p.price_egp)}</td>
                  <td className="px-5 py-3.5">
                    <EstoraBadge variant={p.status === 'published' ? 'verified' : 'gold'}>
                      {p.status}
                    </EstoraBadge>
                  </td>
                  <td className="px-5 py-3.5">
                    {p.status === 'draft' && (
                      <EstoraButton
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await estoraApi.submitProperty(p.id);
                          refetchProps();
                          pushToast({ variant: 'success', title: 'Submitted for moderation' });
                        }}
                      >
                        Submit For Approval
                      </EstoraButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'add' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 border border-[#31302D] bg-deep-black text-warm-ivory p-6 space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-gold flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" /> AI Listing Assistant
            </p>
            <textarea
              rows={5}
              value={rawNotes}
              onChange={(e) => setRawNotes(e.target.value)}
              placeholder="Paste raw broker notes, e.g. 4-bedroom standalone villa in New Cairo Golden Square, 380 sqm, private pool, near international schools..."
              className="w-full border border-[#31302D] bg-charcoal p-3 text-sm text-warm-ivory focus:border-muted-gold focus:outline-none"
            />
            <EstoraButton type="button" variant="gold" onClick={handleRunListingAI}>
              Generate Editorial Draft & Check Duplicates
            </EstoraButton>
            {aiWarnings.map((w) => (
              <p key={w} className="text-xs text-muted-gold">• {w}</p>
            ))}
          </div>

          <form onSubmit={handleCreateProperty} className="lg:col-span-7 border border-border-sand bg-soft-white p-6 space-y-4">
            <EstoraInput label="Residence Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <EstoraSelect label="Purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)}>
                <option value="buy">Buy</option>
                <option value="rent">Rent</option>
                <option value="commercial">Commercial</option>
              </EstoraSelect>
              <EstoraSelect label="Type" value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
                <option value="villa">Villa</option>
                <option value="penthouse">Penthouse</option>
                <option value="apartment">Apartment</option>
                <option value="duplex">Duplex</option>
                <option value="chalet">Chalet</option>
              </EstoraSelect>
              <EstoraSelect label="City" value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="New Cairo">New Cairo</option>
                <option value="Sheikh Zayed">Sheikh Zayed</option>
                <option value="North Coast">North Coast</option>
                <option value="Zamalek">Zamalek</option>
                <option value="New Administrative Capital">New Administrative Capital</option>
              </EstoraSelect>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <EstoraInput label="Price (EGP)" type="number" value={priceEgp} onChange={(e) => setPriceEgp(Number(e.target.value))} />
              <EstoraInput label="Area (sqm)" type="number" value={areaSqm} onChange={(e) => setAreaSqm(Number(e.target.value))} />
              <EstoraInput label="Bedrooms" type="number" value={bedrooms} onChange={(e) => setBedrooms(Number(e.target.value))} />
              <EstoraInput label="Bathrooms" type="number" value={bathrooms} onChange={(e) => setBathrooms(Number(e.target.value))} />
            </div>
            <EstoraInput label="Area / District" value={areaName} onChange={(e) => setAreaName(e.target.value)} />
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5F5E5A]">
                Architectural Description (Review Before Publication)
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                className="w-full border border-border-sand p-3 text-sm"
              />
            </div>
            <EstoraButton type="submit">Save Residence Draft</EstoraButton>
          </form>
        </div>
      )}

      {tab === 'leads' && (
        <div className="space-y-4">
          {(leads || []).map((ld) => (
            <div key={String(ld.id)} className="border border-border-sand bg-soft-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-serif text-xl text-charcoal">{String(ld.client_name)}</p>
                <p className="text-xs text-[#5F5E5A]">
                  {String(ld.client_email)} · {String(ld.client_phone)} · {String(ld.property_title || '')}
                </p>
                {Boolean(ld.notes) && <p className="text-sm text-charcoal mt-1">{String(ld.notes)}</p>}
              </div>
              <select
                value={String(ld.stage)}
                onChange={async (e) => {
                  await estoraApi.updateLeadStage(String(ld.id), e.target.value);
                  refetchLeads();
                  pushToast({ variant: 'success', title: 'Lead stage updated' });
                }}
                className="border border-border-sand px-3 py-2 text-xs font-semibold uppercase"
              >
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="viewing_scheduled">Viewing Scheduled</option>
                <option value="negotiating">Negotiating</option>
                <option value="closed_won">Closed Won</option>
                <option value="closed_lost">Closed Lost</option>
              </select>
            </div>
          ))}
        </div>
      )}

      {tab === 'appointments' && (
        <div className="space-y-3">
          {(appointments || []).map((a) => (
            <div key={String(a.id)} className="border border-border-sand bg-soft-white p-5">
              <p className="font-serif text-xl text-charcoal">{String(a.property_title)}</p>
              <p className="text-xs text-[#5F5E5A]">
                Client: {String(a.client_name)} ({String(a.client_phone)}) ·{' '}
                {new Date(String(a.scheduled_at)).toLocaleString()} · {String(a.status)}
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === 'verification' && (
        <div className="max-w-lg border border-border-sand bg-soft-white p-6 space-y-4">
          <h2 className="font-serif text-2xl text-charcoal">Advisor Verification Credentials</h2>
          <p className="text-sm text-[#5F5E5A]">
            Submit your FRA brokerage registration or commercial license to unlock verified badge and direct publication rights.
          </p>
          <EstoraButton
            onClick={async () => {
              await estoraApi.submitVerification({
                entity_type: user?.role === 'agency' ? 'agency' : 'agent',
                document_urls: ['https://estora.eg/docs/fra-license-sample.pdf'],
                notes: 'Submitted via Agent Portal',
              });
              pushToast({ variant: 'success', title: 'Verification request submitted for Admin review' });
            }}
          >
            Submit Verification Dossier
          </EstoraButton>
        </div>
      )}
    </DashboardShell>
  );
}
