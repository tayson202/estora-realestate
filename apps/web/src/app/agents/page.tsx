'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ShieldCheck, UserCheck } from 'lucide-react';
import { estoraApi } from '@/lib/api';

export default function AgentsPage() {
  const { data: agents } = useQuery({
    queryKey: ['agents-directory'],
    queryFn: estoraApi.listAgents,
  });

  return (
    <div className="mx-auto max-w-editorial px-5 md:px-16 py-14 space-y-10">
      <div className="border-b border-border-sand pb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
          PRIVATE ADVISORS
        </p>
        <h1 className="font-serif text-4xl md:text-5xl text-charcoal mt-1">
          Curated Real Estate Advisors
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
        {(agents || []).map((agent) => (
          <motion.div key={agent.id} layoutId={`agent-card-${agent.id}`}>
            <Link
              href={`/agents/${agent.id}`}
              className="block border border-border-sand bg-soft-white p-7 space-y-4 hover:border-charcoal transition-colors"
            >
              <div className="flex items-start justify-between">
                <div className="h-12 w-12 bg-charcoal text-warm-ivory flex items-center justify-center font-serif text-xl">
                  {agent.full_name.charAt(0)}
                </div>
                {agent.is_verified && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-estora-success">
                    <ShieldCheck className="h-3.5 w-3.5" /> Verified
                  </span>
                )}
              </div>
              <div>
                <h2 className="font-serif text-2xl text-charcoal">{agent.full_name}</h2>
                <p className="text-xs text-gold-deep uppercase tracking-wider mt-0.5">{agent.title}</p>
              </div>
              <p className="text-sm text-[#5F5E5A] line-clamp-2">{agent.bio}</p>
              <div className="pt-3 border-t border-border-sand flex items-center justify-between text-xs text-warm-gray">
                <span className="inline-flex items-center gap-1">
                  <UserCheck className="h-3.5 w-3.5 text-muted-gold" />
                  {agent.specialization_areas.slice(0, 2).join(', ') || 'Cairo'}
                </span>
                <span>{agent.active_listings_count ?? 0} Listings</span>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
