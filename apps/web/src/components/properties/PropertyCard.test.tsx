import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PropertyCard } from './PropertyCard';
import type { PropertySummary } from '@estora/shared-types';

vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => <img {...props} alt={String(props.alt || '')} />,
}));

vi.mock('next/link', () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

const sampleProperty: PropertySummary = {
  id: '11111111-1111-1111-1111-111111111111',
  slug: 'cantilevered-limestone-villa-new-cairo',
  title: 'Cantilevered Limestone Villa',
  title_ar: 'فيلا حجرية بتصميم معلق',
  purpose: 'buy',
  property_type: 'villa',
  status: 'published',
  price_egp: 42500000,
  area_sqm: 540,
  bedrooms: 5,
  bathrooms: 6,
  finishing_status: 'fully_finished',
  payment_plan_type: 'installments',
  delivery_year: 2026,
  city: 'New Cairo',
  city_ar: 'القاهرة الجديدة',
  area_name: 'Fifth Settlement',
  area_name_ar: 'التجمع الخامس',
  latitude: 30.026,
  longitude: 31.492,
  primary_image_url: '/images/properties/hero-villa-new-cairo.jpg',
  is_featured: true,
  is_verified: true,
  created_at: '2026-12-06T00:00:00Z',
};

describe('PropertyCard', () => {
  it('renders EGP formatted valuation, title, and architectural specs', () => {
    render(<PropertyCard property={sampleProperty} />);
    expect(screen.getByText('Cantilevered Limestone Villa')).toBeInTheDocument();
    expect(screen.getByText('EGP 42,500,000')).toBeInTheDocument();
    expect(screen.getByText('5 Beds · 6 Baths · 540 sqm')).toBeInTheDocument();
    expect(screen.getByText('Verified')).toBeInTheDocument();
  });
});
