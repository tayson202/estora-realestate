'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatEGP } from '@estora/design-system';
import { estoraApi } from '@/lib/api';
import { useAuthStore, useToastStore } from '@/lib/stores';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { EstoraButton, EstoraInput, EstoraSelect } from '@/components/ui/DesignSystem';

export default function DeveloperDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);
  const [tab, setTab] = useState<'overview' | 'projects' | 'leads'>('overview');

  const { data: analytics } = useQuery({
    queryKey: ['dev-analytics'],
    queryFn: estoraApi.getOrgAnalytics,
    enabled: Boolean(user),
  });
  const { data: projects, refetch: refetchProjects } = useQuery({
    queryKey: ['dev-projects'],
    queryFn: estoraApi.listProjects,
    enabled: Boolean(user),
  });
  const { data: leads } = useQuery({
    queryKey: ['dev-leads'],
    queryFn: estoraApi.listLeads,
    enabled: Boolean(user),
  });

  const [projName, setProjName] = useState('');
  const [projCity, setProjCity] = useState('New Cairo');
  const [projArea, setProjArea] = useState('Golden Square');
  const [projPrice, setProjPrice] = useState(14500000);
  const [projDelivery, setProjDelivery] = useState(2028);
  const [projSummary, setProjSummary] = useState('');

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await estoraApi.createProject({
        name: projName,
        city: projCity,
        area_name: projArea,
        starting_price_egp: projPrice,
        delivery_year: projDelivery,
        masterplan_summary: projSummary,
      });
      setProjName('');
      setProjSummary('');
      refetchProjects();
      pushToast({ variant: 'success', title: 'Masterplan project created' });
    } catch {
      pushToast({ variant: 'error', title: 'Could not create project' });
    }
  };

  return (
    <DashboardShell
      eyebrow="DEVELOPER MASTERPLAN CONSOLE"
      title="Development & Compound Matrix"
      allowedRoles={['developer', 'admin']}
    >
      <div className="flex flex-wrap gap-2 border-b border-border-sand pb-4">
        {[
          { id: 'overview', label: 'Company Overview' },
          { id: 'projects', label: `Projects (${projects?.length ?? 0})` },
          { id: 'leads', label: `Sales Leads (${leads?.length ?? 0})` },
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="border border-border-sand bg-soft-white p-6">
            <p className="text-[10px] uppercase tracking-[0.16em] text-warm-gray">Active Projects</p>
            <p className="font-serif text-4xl text-charcoal mt-2">{projects?.length ?? 0}</p>
          </div>
          <div className="border border-border-sand bg-soft-white p-6">
            <p className="text-[10px] uppercase tracking-[0.16em] text-warm-gray">Organization Views</p>
            <p className="font-serif text-4xl text-charcoal mt-2">{String(analytics?.total_views ?? 0)}</p>
          </div>
          <div className="border border-border-sand bg-soft-white p-6">
            <p className="text-[10px] uppercase tracking-[0.16em] text-warm-gray">Incoming Leads</p>
            <p className="font-serif text-4xl text-charcoal mt-2">{String(analytics?.total_leads ?? 0)}</p>
          </div>
        </div>
      )}

      {tab === 'projects' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleCreateProject} className="lg:col-span-5 border border-border-sand bg-soft-white p-6 space-y-4">
            <h2 className="font-serif text-2xl text-charcoal">Launch New Masterplan</h2>
            <EstoraInput label="Project Name" value={projName} onChange={(e) => setProjName(e.target.value)} required />
            <EstoraSelect label="City" value={projCity} onChange={(e) => setProjCity(e.target.value)}>
              <option value="New Cairo">New Cairo</option>
              <option value="New Administrative Capital">New Administrative Capital</option>
              <option value="Sheikh Zayed">Sheikh Zayed</option>
              <option value="North Coast">North Coast</option>
              <option value="Mostakbal City">Mostakbal City</option>
            </EstoraSelect>
            <EstoraInput label="District / Corridor" value={projArea} onChange={(e) => setProjArea(e.target.value)} required />
            <div className="grid grid-cols-2 gap-4">
              <EstoraInput label="Starting Price (EGP)" type="number" value={projPrice} onChange={(e) => setProjPrice(Number(e.target.value))} />
              <EstoraInput label="Delivery Year" type="number" value={projDelivery} onChange={(e) => setProjDelivery(Number(e.target.value))} />
            </div>
            <textarea
              rows={3}
              value={projSummary}
              onChange={(e) => setProjSummary(e.target.value)}
              placeholder="Masterplan architectural summary..."
              required
              className="w-full border border-border-sand p-3 text-sm"
            />
            <EstoraButton type="submit">Create Project</EstoraButton>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {(projects || []).map((p) => (
              <div key={p.id} className="border border-border-sand bg-soft-white p-5 flex items-center justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.14em] text-gold-deep">{p.city} · Delivery {p.delivery_year}</p>
                  <p className="font-serif text-2xl text-charcoal">{p.name}</p>
                  <p className="text-xs text-[#5F5E5A] mt-1">Starting {formatEGP(p.starting_price_egp)}</p>
                </div>
                <span className="text-xs font-semibold text-estora-success">{p.available_units} Units</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'leads' && (
        <div className="space-y-3">
          {(leads || []).map((ld) => (
            <div key={String(ld.id)} className="border border-border-sand bg-soft-white p-5">
              <p className="font-serif text-xl text-charcoal">{String(ld.client_name)}</p>
              <p className="text-xs text-[#5F5E5A]">{String(ld.client_email)} · Stage: {String(ld.stage)}</p>
            </div>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
