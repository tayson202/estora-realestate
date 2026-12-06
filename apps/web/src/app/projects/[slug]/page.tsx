'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { formatEGP } from '@estora/design-system';
import { estoraApi } from '@/lib/api';

export default function ProjectDetailPage() {
  const params = useParams<{ slug: string }>();
  const { data: project, isLoading } = useQuery({
    queryKey: ['project-detail', params.slug],
    queryFn: () => estoraApi.getProjectDetail(params.slug),
  });

  if (isLoading || !project) {
    return <div className="mx-auto max-w-editorial px-5 md:px-16 py-16">Loading masterplan...</div>;
  }

  const units = (project.units || []) as {
    id: string;
    unit_code: string;
    unit_type: string;
    area_sqm: number;
    bedrooms: number;
    bathrooms: number;
    price_egp: number;
    availability_status: string;
  }[];

  return (
    <div className="mx-auto max-w-editorial px-5 md:px-16 py-12 space-y-12">
      <div className="space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
          {project.developer_name} · {project.city}
        </p>
        <h1 className="font-serif text-4xl md:text-5xl text-charcoal">{project.name}</h1>
        <p className="text-base text-[#5F5E5A] max-w-3xl">{project.masterplan_summary}</p>
      </div>

      <div className="relative aspect-[16/7] w-full overflow-hidden border border-border-sand">
        <Image src={project.hero_image_url} alt={project.name} fill className="object-cover" />
      </div>

      <div className="space-y-4">
        <h2 className="font-serif text-3xl text-charcoal">Individual Residences & Unit Matrix</h2>
        <div className="overflow-x-auto border border-border-sand bg-soft-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border-sand bg-warm-ivory/60 text-[11px] uppercase tracking-[0.14em] text-warm-gray">
              <tr>
                <th className="px-5 py-3">Unit Code</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Specs</th>
                <th className="px-5 py-3">Price</th>
                <th className="px-5 py-3">Availability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-sand">
              {units.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-3.5 font-medium">{u.unit_code}</td>
                  <td className="px-5 py-3.5 capitalize">{u.unit_type}</td>
                  <td className="px-5 py-3.5 tabular-nums">
                    {u.bedrooms} Beds · {u.bathrooms} Baths · {u.area_sqm} sqm
                  </td>
                  <td className="px-5 py-3.5 font-medium tabular-nums">
                    {formatEGP(u.price_egp)}
                  </td>
                  <td className="px-5 py-3.5 uppercase text-xs font-semibold text-estora-success">
                    {u.availability_status}
                  </td>
                </tr>
              ))}
              {units.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-warm-gray">
                    Units are currently available by private developer inquiry.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Link href="/discover" className="inline-block text-xs uppercase tracking-[0.14em] text-gold-deep underline">
          Browse Published Residences
        </Link>
      </div>
    </div>
  );
}
