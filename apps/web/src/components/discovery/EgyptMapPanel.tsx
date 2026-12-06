'use client';

import Link from 'next/link';
import { formatEGP } from '@estora/design-system';
import type { PropertySummary } from '@estora/shared-types';
import { useLocaleStore } from '@/lib/stores';
import { MapPin } from 'lucide-react';

/**
 * Synchronized interactive coordinate map for Egypt's luxury real estate corridors
 * (North Coast ~30.97N,28.73E through Cairo/Giza ~29.97-30.10N, 30.94-31.74E).
 */
export function EgyptMapPanel({
  properties,
  activeId,
  onHoverProperty,
}: {
  properties: PropertySummary[];
  activeId: string | null;
  onHoverProperty: (id: string | null) => void;
}) {
  const locale = useLocaleStore((s) => s.locale);

  // Project Egyptian lat/lng bounds cleanly onto interactive canvas
  const minLng = 28.4;
  const maxLng = 32.1;
  const minLat = 29.85;
  const maxLat = 31.15;

  const project = (lat: number, lng: number) => {
    const x = Math.min(92, Math.max(8, ((lng - minLng) / (maxLng - minLng)) * 84 + 8));
    const y = Math.min(90, Math.max(10, (1 - (lat - minLat) / (maxLat - minLat)) * 80 + 10));
    return { x, y };
  };

  return (
    <div className="relative h-[560px] w-full border border-border-sand bg-[#EBE6DC] overflow-hidden">
      {/* Subtle architectural grid & Nile silhouette */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full pointer-events-none opacity-60"
      >
        <defs>
          <pattern id="estora-grid" width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#D8D1C5" strokeWidth="0.2" />
          </pattern>
        </defs>
        <rect width="100" height="100" fill="url(#estora-grid)" />
        {/* Mediterranean coast curve */}
        <path
          d="M 0 18 Q 20 26 42 22 T 100 20 L 100 0 L 0 0 Z"
          fill="#DCE5E7"
          opacity="0.7"
        />
        {/* Nile Delta & River path */}
        <path
          d="M 68 22 Q 75 45 73 72 T 71 100"
          fill="none"
          stroke="#B8CAD1"
          strokeWidth="1.1"
        />
      </svg>

      {/* Corridor labels */}
      <div className="absolute top-4 left-4 z-10 bg-soft-white/90 border border-border-sand px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal">
        {locale === 'ar' ? 'خريطة مصر التفاعلية' : 'Interactive Egypt Portfolio Map'}
      </div>

      {properties.map((p) => {
        const { x, y } = project(p.latitude, p.longitude);
        const isActive = activeId === p.id;
        return (
          <div
            key={p.id}
            style={{ left: `${x}%`, top: `${y}%` }}
            onMouseEnter={() => onHoverProperty(p.id)}
            onMouseLeave={() => onHoverProperty(null)}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
          >
            <Link
              href={`/properties/${p.slug}`}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] font-semibold tabular-nums shadow-sm transition-all ${
                isActive
                  ? 'scale-110 border-muted-gold bg-deep-black text-muted-gold z-30'
                  : 'border-charcoal/30 bg-soft-white text-charcoal hover:bg-charcoal hover:text-warm-ivory'
              }`}
            >
              <MapPin className="h-3 w-3 text-muted-gold shrink-0" />
              <span>{formatEGP(p.price_egp, locale, true)}</span>
            </Link>
          </div>
        );
      })}
    </div>
  );
}
