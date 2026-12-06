'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { formatEGP } from '@estora/design-system';
import { estoraApi } from '@/lib/api';
import { useLocaleStore } from '@/lib/stores';

export default function ProjectsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const { data: projects, isLoading } = useQuery({
    queryKey: ['projects-list'],
    queryFn: estoraApi.listProjects,
  });

  return (
    <div className="mx-auto max-w-editorial px-5 md:px-16 py-14 space-y-10">
      <div className="border-b border-border-sand pb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
          ARCHITECTURAL MASTERPLANS
        </p>
        <h1 className="font-serif text-4xl md:text-5xl text-charcoal mt-1">
          {locale === 'ar' ? 'المشاريع والمجتمعات العمرانية' : 'Masterplans & Compounds'}
        </h1>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-7 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-96 bg-[#EAE5DC]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {(projects || []).map((proj) => (
            <Link
              key={proj.id}
              href={`/projects/${proj.slug}`}
              className="group border border-border-sand bg-soft-white overflow-hidden"
            >
              <div className="relative aspect-[16/10] overflow-hidden">
                <Image
                  src={proj.hero_image_url}
                  alt={proj.name}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
              </div>
              <div className="p-6 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-deep">
                  {locale === 'ar' ? proj.city_ar : proj.city} · Delivery {proj.delivery_year}
                </p>
                <h2 className="font-serif text-2xl text-charcoal">
                  {locale === 'ar' ? proj.name_ar : proj.name}
                </h2>
                <p className="text-sm text-[#5F5E5A] line-clamp-2">
                  {locale === 'ar' ? proj.masterplan_summary_ar : proj.masterplan_summary}
                </p>
                <div className="pt-3 border-t border-border-sand flex justify-between text-xs tabular-nums">
                  <span>From {formatEGP(proj.starting_price_egp, locale)}</span>
                  <span className="text-warm-gray">{proj.available_units} Available Units</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
