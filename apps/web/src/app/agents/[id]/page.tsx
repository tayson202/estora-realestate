'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { estoraApi } from '@/lib/api';
import { PropertyCard } from '@/components/properties/PropertyCard';

export default function AgentProfilePage() {
  const params = useParams<{ id: string }>();
  const { data: agent } = useQuery({
    queryKey: ['agent-profile', params.id],
    queryFn: () => estoraApi.getAgentDetail(params.id),
  });

  if (!agent) return <div className="mx-auto max-w-editorial px-5 md:px-16 py-16">Loading advisor...</div>;

  return (
    <div className="mx-auto max-w-editorial px-5 md:px-16 py-14 space-y-12">
      <motion.div
        layoutId={`agent-card-${agent.id}`}
        className="border border-border-sand bg-soft-white p-8 md:p-10 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-gold">
              {agent.title}
            </p>
            <h1 className="font-serif text-4xl text-charcoal mt-1">{agent.full_name}</h1>
          </div>
          {agent.is_verified && (
            <span className="inline-flex items-center gap-1.5 bg-estora-success px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-white">
              <ShieldCheck className="h-4 w-4" /> Verified Advisor
            </span>
          )}
        </div>
        <p className="text-base text-[#5F5E5A] max-w-3xl">{agent.bio}</p>
        <div className="flex flex-wrap gap-2 pt-2 text-xs text-charcoal">
          <span className="border border-border-sand px-3 py-1">
            Languages: {agent.languages.join(', ')}
          </span>
          <span className="border border-border-sand px-3 py-1">
            Corridors: {agent.specialization_areas.join(', ') || 'Cairo & North Coast'}
          </span>
        </div>
      </motion.div>

      <div className="space-y-6">
        <h2 className="font-serif text-3xl text-charcoal">Represented Portfolio</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
          {(agent.listings || []).map((prop) => (
            <PropertyCard key={prop.id} property={prop} />
          ))}
        </div>
      </div>
    </div>
  );
}
