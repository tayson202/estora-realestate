'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatEGP } from '@estora/design-system';
import { estoraApi } from '@/lib/api';
import { useAuthStore, useToastStore } from '@/lib/stores';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { EstoraBadge, EstoraButton } from '@/components/ui/DesignSystem';

export default function AdminDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);
  const [tab, setTab] = useState<'analytics' | 'moderation' | 'verifications' | 'users' | 'ai' | 'audit'>('analytics');

  const { data: platform } = useQuery({
    queryKey: ['admin-platform'],
    queryFn: estoraApi.getPlatformAnalytics,
    enabled: user?.role === 'admin',
  });
  const { data: pendingProps, refetch: refetchPending } = useQuery({
    queryKey: ['admin-pending-props'],
    queryFn: estoraApi.listPendingModeration,
    enabled: user?.role === 'admin',
  });
  const { data: verifications, refetch: refetchVerifs } = useQuery({
    queryKey: ['admin-verifications'],
    queryFn: estoraApi.listVerifications,
    enabled: user?.role === 'admin',
  });
  const { data: users } = useQuery({
    queryKey: ['admin-users'],
    queryFn: estoraApi.listAdminUsers,
    enabled: user?.role === 'admin',
  });
  const { data: aiUsage } = useQuery({
    queryKey: ['admin-ai-usage'],
    queryFn: estoraApi.listAIUsage,
    enabled: user?.role === 'admin',
  });
  const { data: auditLogs } = useQuery({
    queryKey: ['admin-audit'],
    queryFn: estoraApi.listAuditLogs,
    enabled: user?.role === 'admin',
  });

  return (
    <DashboardShell
      eyebrow="PLATFORM GOVERNANCE"
      title="ESTORA Administration & Moderation"
      allowedRoles={['admin']}
    >
      <div className="flex flex-wrap gap-2 border-b border-border-sand pb-4">
        {[
          { id: 'analytics', label: 'Platform Analytics' },
          { id: 'moderation', label: `Property Moderation (${pendingProps?.length ?? 0})` },
          { id: 'verifications', label: `Verifications (${verifications?.length ?? 0})` },
          { id: 'users', label: `Users (${users?.length ?? 0})` },
          { id: 'ai', label: `AI Telemetry (${aiUsage?.length ?? 0})` },
          { id: 'audit', label: `Audit Logs (${auditLogs?.length ?? 0})` },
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

      {tab === 'analytics' && platform && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          {Object.entries(platform).map(([k, v]) => (
            <div key={k} className="border border-border-sand bg-soft-white p-6">
              <p className="text-[10px] uppercase tracking-[0.16em] text-warm-gray">{k.replace(/_/g, ' ')}</p>
              <p className="font-serif text-4xl text-charcoal mt-2 tabular-nums">{v}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'moderation' && (
        <div className="space-y-4">
          {(pendingProps || []).map((p) => (
            <div key={String(p.id)} className="border border-border-sand bg-soft-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-serif text-xl text-charcoal">{String(p.title)}</p>
                <p className="text-xs text-[#5F5E5A]">
                  {String(p.city)} · {formatEGP(Number(p.price_egp))} · Status: {String(p.status)}
                </p>
              </div>
              <div className="flex gap-2">
                <EstoraButton
                  size="sm"
                  onClick={async () => {
                    await estoraApi.moderateProperty(String(p.id), 'approve');
                    refetchPending();
                    pushToast({ variant: 'success', title: 'Property approved & published' });
                  }}
                >
                  Approve & Publish
                </EstoraButton>
                <EstoraButton
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await estoraApi.moderateProperty(String(p.id), 'reject', 'Requires clearer documentation');
                    refetchPending();
                    pushToast({ title: 'Property rejected' });
                  }}
                >
                  Reject
                </EstoraButton>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'verifications' && (
        <div className="space-y-4">
          {(verifications || []).map((v) => (
            <div key={String(v.id)} className="border border-border-sand bg-soft-white p-5 flex items-center justify-between">
              <div>
                <p className="font-serif text-xl text-charcoal capitalize">{String(v.entity_type)} Verification</p>
                <p className="text-xs text-[#5F5E5A]">Status: {String(v.status)}</p>
              </div>
              {v.status === 'pending' && (
                <div className="flex gap-2">
                  <EstoraButton
                    size="sm"
                    onClick={async () => {
                      await estoraApi.decideVerification(String(v.id), 'approve');
                      refetchVerifs();
                      pushToast({ variant: 'success', title: 'Entity verified' });
                    }}
                  >
                    Approve
                  </EstoraButton>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="overflow-x-auto border border-border-sand bg-soft-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border-sand bg-warm-ivory/60 text-[11px] uppercase tracking-[0.14em] text-warm-gray">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Verified</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-sand">
              {(users || []).map((u) => (
                <tr key={String(u.id)}>
                  <td className="px-5 py-3">{String(u.full_name)}</td>
                  <td className="px-5 py-3">{String(u.email)}</td>
                  <td className="px-5 py-3 uppercase text-xs font-semibold">{String(u.role)}</td>
                  <td className="px-5 py-3">
                    <EstoraBadge variant={u.is_verified ? 'verified' : 'neutral'}>
                      {u.is_verified ? 'Verified' : 'Unverified'}
                    </EstoraBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'ai' && (
        <div className="overflow-x-auto border border-border-sand bg-soft-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border-sand bg-warm-ivory/60 text-[11px] uppercase tracking-[0.14em] text-warm-gray">
              <tr>
                <th className="px-5 py-3">Workflow</th>
                <th className="px-5 py-3">Model</th>
                <th className="px-5 py-3">Latency</th>
                <th className="px-5 py-3">Tokens</th>
                <th className="px-5 py-3">Cost (USD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-sand">
              {(aiUsage || []).map((log) => (
                <tr key={String(log.id)}>
                  <td className="px-5 py-3">{String(log.workflow_name)}</td>
                  <td className="px-5 py-3">{String(log.model)}</td>
                  <td className="px-5 py-3 tabular-nums">{String(log.latency_ms)} ms</td>
                  <td className="px-5 py-3 tabular-nums">
                    {Number(log.prompt_tokens) + Number(log.completion_tokens)}
                  </td>
                  <td className="px-5 py-3 tabular-nums">${String(log.estimated_cost_usd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'audit' && (
        <div className="space-y-3">
          {(auditLogs || []).map((a) => (
            <div key={String(a.id)} className="border border-border-sand bg-soft-white p-4 text-xs flex justify-between">
              <span>
                <strong>{String(a.action)}</strong> on {String(a.resource_type)} ({String(a.resource_id)})
              </span>
              <span className="text-warm-gray">{new Date(String(a.created_at)).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
