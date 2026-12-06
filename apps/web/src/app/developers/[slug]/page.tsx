'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { formatEGP } from '@estora/design-system';
import { estoraApi } from '@/lib/api';

export default function DeveloperDetailPage() {
  const params = useParams<{ slug: string }>();
  const { data: dev } = useQuery({
    queryKey: ['developer-detail', params.slug],
    queryFn: () => estoraApi.getDeveloperDetail(params.slug),
  });

  if (!dev) return <div className="mx-auto max-w-editorial px-5 md:px-16 py-16">Loading developer...</div>;

  return (
    <div className="mx-auto max-w-editorial px-5 md:px-16 py-14 space-y-12">
      <div className="border-b border-border-sand pb-8 space-y-3">
        <div className="flex items-center gap-2">
          <h1 className="font-serif text-4xl md:text-5xl text-charcoal">{dev.name}</h1>
          {dev.is_verified && <ShieldCheck className="h-5 w-5 text-estora-success" />}
        </div>
        <p className="text-base text-[#5F5E5A] max-w-3xl">{dev.description}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
        {(dev.projects || []).map((p) => (
          <Link key={p.id} href={`/projects/${p.slug}`} className="border border-border-sand bg-soft-white overflow-hidden">
            <div className="relative aspect-[16/10]">
              <Image src={p.hero_image_url} alt={p.name} fill className="object-cover" />
            </div>
            <div className="p-5 space-y-2">
              <p className="text-[11px] uppercase tracking-[0.14em] text-gold-deep">{p.city}</p>
              <h2 className="font-serif text-xl text-charcoal">{p.name}</h2>
              <p className="text-xs text-[#5F5E5A] tabular-nums">From {formatEGP(p.starting_price_egp)}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
