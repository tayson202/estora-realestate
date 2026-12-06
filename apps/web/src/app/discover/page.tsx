'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, LayoutGrid, Map as MapIcon, SlidersHorizontal } from 'lucide-react';
import { estoraApi, type PropertyQueryParams } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useAuthStore, useLocaleStore, useToastStore } from '@/lib/stores';
import { PropertyCard } from '@/components/properties/PropertyCard';
import { EgyptMapPanel } from '@/components/discovery/EgyptMapPanel';
import { EstoraButton, PropertyCardSkeleton } from '@/components/ui/DesignSystem';

function DiscoverContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const t = useT(locale);
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);

  const [viewMode, setViewMode] = useState<'grid' | 'split'>('split');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const [filters, setFilters] = useState<PropertyQueryParams>({
    q: searchParams.get('q') || '',
    purpose: searchParams.get('purpose') || '',
    city: searchParams.get('city') || '',
    area: searchParams.get('area') || '',
    compound: searchParams.get('compound') || '',
    property_type: searchParams.get('property_type') || '',
    max_price: searchParams.get('max_price') ? Number(searchParams.get('max_price')) : undefined,
    min_price: searchParams.get('min_price') ? Number(searchParams.get('min_price')) : undefined,
    min_bedrooms: searchParams.get('min_bedrooms') ? Number(searchParams.get('min_bedrooms')) : undefined,
    min_bathrooms: searchParams.get('min_bathrooms') ? Number(searchParams.get('min_bathrooms')) : undefined,
    min_area: searchParams.get('min_area') ? Number(searchParams.get('min_area')) : undefined,
    finishing_status: searchParams.get('finishing_status') || '',
    payment_plan_type: searchParams.get('payment_plan_type') || '',
    is_furnished: searchParams.get('is_furnished') === 'true' ? true : undefined,
    sort_by: searchParams.get('sort_by') || 'featured',
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['discover-properties', filters, page],
    queryFn: () => estoraApi.listProperties({ ...filters, page, page_size: 9 }),
  });

  const updateFilter = (key: keyof PropertyQueryParams, value: unknown) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setPage(1);
    setFilters({ sort_by: 'featured' });
    router.replace('/discover');
  };

  const handleSaveSearch = async () => {
    if (!user) {
      pushToast({ title: 'Sign in required', description: 'Log in as a buyer to save search alerts.' });
      return;
    }
    const label = `${filters.city || 'Egypt'} · ${filters.property_type || 'Residences'}`;
    try {
      await estoraApi.createSavedSearch(label, filters as Record<string, unknown>);
      pushToast({ variant: 'success', title: 'Search saved', description: `Alerts enabled for "${label}".` });
    } catch {
      pushToast({ variant: 'error', title: 'Failed to save search' });
    }
  };

  return (
    <div className="mx-auto max-w-editorial px-5 md:px-16 py-10 space-y-8">
      {/* Header & View Switch */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border-sand pb-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
            ESTORA DISCOVERY
          </p>
          <h1 className="font-serif text-3xl md:text-5xl text-charcoal mt-1">
            {locale === 'ar' ? 'استكشاف العقارات' : 'Curated Egyptian Residences'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSaveSearch}
            className="inline-flex items-center gap-1.5 border border-border-sand bg-soft-white px-4 py-2 text-xs font-medium text-charcoal hover:border-charcoal"
          >
            <Bookmark className="h-3.5 w-3.5 text-muted-gold" />
            {t.filters.saveSearch}
          </button>
          <div className="flex border border-border-sand bg-soft-white">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium ${
                viewMode === 'grid' ? 'bg-charcoal text-warm-ivory' : 'text-charcoal'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              {t.filters.grid}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium ${
                viewMode === 'split' ? 'bg-charcoal text-warm-ivory' : 'text-charcoal'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              {t.filters.map}
            </button>
          </div>
        </div>
      </div>

      {/* Comprehensive Server-Side Filter Bar */}
      <div className="border border-border-sand bg-soft-white p-5 space-y-4">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-warm-gray">
          <SlidersHorizontal className="h-3.5 w-3.5 text-muted-gold" />
          <span>Precision Filters</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input
            type="text"
            value={filters.q || ''}
            onChange={(e) => updateFilter('q', e.target.value)}
            placeholder="Keyword, area, compound..."
            className="border border-border-sand px-3 py-2 text-sm focus:border-charcoal focus:outline-none"
          />

          <select
            value={filters.purpose || ''}
            onChange={(e) => updateFilter('purpose', e.target.value)}
            className="border border-border-sand px-3 py-2 text-sm focus:border-charcoal focus:outline-none"
          >
            <option value="">All Purposes</option>
            <option value="buy">Buy</option>
            <option value="rent">Rent</option>
            <option value="commercial">Commercial</option>
          </select>

          <select
            value={filters.city || ''}
            onChange={(e) => updateFilter('city', e.target.value)}
            className="border border-border-sand px-3 py-2 text-sm focus:border-charcoal focus:outline-none"
          >
            <option value="">All Cities</option>
            <option value="New Cairo">New Cairo</option>
            <option value="Zamalek">Zamalek</option>
            <option value="Sheikh Zayed">Sheikh Zayed</option>
            <option value="North Coast">North Coast</option>
            <option value="New Administrative Capital">New Administrative Capital</option>
            <option value="6th of October">6th of October</option>
            <option value="Mostakbal City">Mostakbal City</option>
          </select>

          <select
            value={filters.property_type || ''}
            onChange={(e) => updateFilter('property_type', e.target.value)}
            className="border border-border-sand px-3 py-2 text-sm focus:border-charcoal focus:outline-none"
          >
            <option value="">All Types</option>
            <option value="villa">Villa</option>
            <option value="penthouse">Penthouse</option>
            <option value="apartment">Apartment</option>
            <option value="duplex">Duplex</option>
            <option value="chalet">Chalet</option>
            <option value="commercial_suite">Commercial Suite</option>
          </select>

          <select
            value={filters.min_bedrooms ?? ''}
            onChange={(e) =>
              updateFilter('min_bedrooms', e.target.value ? Number(e.target.value) : undefined)
            }
            className="border border-border-sand px-3 py-2 text-sm focus:border-charcoal focus:outline-none"
          >
            <option value="">Any Bedrooms</option>
            <option value="2">2+ Beds</option>
            <option value="3">3+ Beds</option>
            <option value="4">4+ Beds</option>
            <option value="5">5+ Beds</option>
          </select>

          <select
            value={filters.max_price ?? ''}
            onChange={(e) =>
              updateFilter('max_price', e.target.value ? Number(e.target.value) : undefined)
            }
            className="border border-border-sand px-3 py-2 text-sm focus:border-charcoal focus:outline-none"
          >
            <option value="">Max Price (EGP)</option>
            <option value="7000000">Up to 7M EGP</option>
            <option value="15000000">Up to 15M EGP</option>
            <option value="30000000">Up to 30M EGP</option>
            <option value="60000000">Up to 60M EGP</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
          <select
            value={filters.finishing_status || ''}
            onChange={(e) => updateFilter('finishing_status', e.target.value)}
            className="border border-border-sand px-3 py-2 text-sm focus:border-charcoal focus:outline-none"
          >
            <option value="">Any Finishing</option>
            <option value="core_and_shell">Core & Shell</option>
            <option value="semi_finished">Semi-Finished</option>
            <option value="fully_finished">Fully Finished</option>
            <option value="furnished">Furnished</option>
          </select>

          <select
            value={filters.payment_plan_type || ''}
            onChange={(e) => updateFilter('payment_plan_type', e.target.value)}
            className="border border-border-sand px-3 py-2 text-sm focus:border-charcoal focus:outline-none"
          >
            <option value="">Any Payment Plan</option>
            <option value="installments">Installments</option>
            <option value="cash">Cash</option>
            <option value="mortgage_eligible">Mortgage Eligible</option>
          </select>

          <input
            type="number"
            value={filters.min_area ?? ''}
            onChange={(e) =>
              updateFilter('min_area', e.target.value ? Number(e.target.value) : undefined)
            }
            placeholder="Min Area (sqm)"
            className="border border-border-sand px-3 py-2 text-sm focus:border-charcoal focus:outline-none"
          />

          <select
            value={filters.sort_by || 'featured'}
            onChange={(e) => updateFilter('sort_by', e.target.value)}
            className="border border-border-sand px-3 py-2 text-sm focus:border-charcoal focus:outline-none"
          >
            <option value="featured">Sort: Curated Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="area_desc">Area: Largest First</option>
            <option value="newest">Newest Listed</option>
          </select>

          <EstoraButton type="button" variant="outline" onClick={resetFilters}>
            {t.filters.reset}
          </EstoraButton>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-[#5F5E5A]">
        <span>
          Showing <strong>{data?.items.length ?? 0}</strong> of{' '}
          <strong>{data?.total ?? 0}</strong> verified residences
        </span>
        {data && data.total_pages > 1 && (
          <span>
            Page {data.page} of {data.total_pages}
          </span>
        )}
      </div>

      {/* Grid + Synchronized Map */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <PropertyCardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <div className="border border-border-sand bg-soft-white p-12 text-center space-y-3">
          <p className="text-sm text-[#5F5E5A]">Unable to load listings from backend.</p>
          <EstoraButton onClick={() => refetch()}>Retry</EstoraButton>
        </div>
      ) : data?.items.length === 0 ? (
        <div className="border border-border-sand bg-soft-white p-12 text-center space-y-3">
          <p className="font-serif text-2xl text-charcoal">No residences matched these exact criteria</p>
          <p className="text-sm text-[#5F5E5A]">Try broadening your price ceiling or selecting another corridor.</p>
          <EstoraButton onClick={resetFilters} variant="outline">
            Reset All Filters
          </EstoraButton>
        </div>
      ) : viewMode === 'split' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {data?.items.map((prop) => (
              <div
                key={prop.id}
                onMouseEnter={() => setHoveredId(prop.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={hoveredId === prop.id ? 'ring-1 ring-muted-gold' : ''}
              >
                <PropertyCard property={prop} />
              </div>
            ))}
          </div>
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <EgyptMapPanel
              properties={data?.items || []}
              activeId={hoveredId}
              onHoverProperty={setHoveredId}
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {data?.items.map((prop) => (
            <PropertyCard key={prop.id} property={prop} />
          ))}
        </div>
      )}

      {/* Server-side Pagination */}
      {data && data.total_pages > 1 && (
        <div className="flex justify-center gap-3 pt-4">
          <EstoraButton
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </EstoraButton>
          <EstoraButton
            variant="outline"
            disabled={page >= data.total_pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </EstoraButton>
        </div>
      )}
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-editorial px-5 md:px-16 py-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <PropertyCardSkeleton />
          <PropertyCardSkeleton />
          <PropertyCardSkeleton />
        </div>
      }
    >
      <DiscoverContent />
    </Suspense>
  );
}
