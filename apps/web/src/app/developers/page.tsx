'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Building2, ShieldCheck } from 'lucide-react';
import { estoraApi } from '@/lib/api';

export default function DevelopersPage() {
  const { data: developers } = useQuery({
    queryKey: ['developers-directory'],
    queryFn: estoraApi.listDevelopers,
  });

  return (
    <div className="mx-auto max-w-editorial px-5 md:px-16 py-14 space-y-10">
      <div className="border-b border-border-sand pb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
          VERIFIED DEVELOPERS
        </p>
        <h1 className="font-serif text-4xl md:text-5xl text-charcoal mt-1">
          Architectural Developers
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {(developers || []).map((dev) => (
          <Link
            key={dev.id}
            href={`/developers/${dev.slug}`}
            className="border border-border-sand bg-soft-white overflow-hidden hover:border-charcoal transition-colors"
          >
            <div className="relative aspect-[16/8]">
              <Image
                src={dev.cover_image_url || '/images/properties/compound-masterplan-capital.jpg'}
                alt={dev.name}
                fill
                className="object-cover"
              />
            </div>
            <div className="p-6 space-y-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-gold" />
                <h2 className="font-serif text-2xl text-charcoal">{dev.name}</h2>
                {dev.is_verified && <ShieldCheck className="h-4 w-4 text-estora-success" />}
              </div>
              <p className="text-sm text-[#5F5E5A]">{dev.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
