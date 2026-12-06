'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeftRight, Heart, MapPin, ShieldCheck } from 'lucide-react';
import type { PropertySummary } from '@estora/shared-types';
import { formatEGP, formatResidenceSpecs } from '@estora/design-system';
import { useAuthStore, useCompareStore, useLocaleStore, useToastStore } from '@/lib/stores';
import { estoraApi } from '@/lib/api';
import { cinematicEase } from '../motion/variants';

export function PropertyCard({
  property,
  onFavoriteToggled,
}: {
  property: PropertySummary;
  onFavoriteToggled?: (id: string, isFavorited: boolean) => void;
}) {
  const locale = useLocaleStore((s) => s.locale);
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);
  const { selectedIds, toggleCompareId } = useCompareStore();
  const [favorited, setFavorited] = useState(Boolean(property.is_favorited));
  const [animatingFav, setAnimatingFav] = useState(false);

  const isCompared = selectedIds.includes(property.id);
  const title = locale === 'ar' ? property.title_ar : property.title;
  const city = locale === 'ar' ? property.city_ar : property.city;
  const area = locale === 'ar' ? property.area_name_ar : property.area_name;

  const handleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      pushToast({
        title: locale === 'ar' ? 'يرجى تسجيل الدخول لحفظ العقار' : 'Sign in to curate favorites',
        description:
          locale === 'ar'
            ? 'أنشئ حساباً لحفظ العقارات ومقارنتها.'
            : 'Create a buyer profile to save residences and schedule viewings.',
      });
      return;
    }
    setAnimatingFav(true);
    try {
      const res = await estoraApi.toggleFavorite(property.id);
      setFavorited(res.is_favorited);
      onFavoriteToggled?.(property.id, res.is_favorited);
      pushToast({
        variant: 'success',
        title: res.is_favorited
          ? locale === 'ar'
            ? 'تمت الإضافة إلى المفضلة'
            : 'Saved to your residence portfolio'
          : locale === 'ar'
            ? 'تمت الإزالة من المفضلة'
            : 'Removed from favorites',
      });
    } catch {
      pushToast({ variant: 'error', title: 'Could not update favorite' });
    } finally {
      setTimeout(() => setAnimatingFav(false), 300);
    }
  };

  const handleCompare = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleCompareId(property.id);
  };

  return (
    <motion.article
      layout
      whileHover={{ y: -3 }}
      transition={{ duration: 0.45, ease: cinematicEase }}
      className="group border border-border-sand bg-soft-white transition-colors hover:border-charcoal/40"
    >
      <Link href={`/properties/${property.slug}`} className="block">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EAE5DC]">
          <Image
            src={property.primary_image_url || '/images/properties/hero-villa-new-cairo.jpg'}
            alt={title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-deep-black/45 via-transparent to-transparent" />

          <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="bg-deep-black/85 backdrop-blur-sm px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-warm-ivory">
                {property.purpose === 'rent'
                  ? locale === 'ar'
                    ? 'إيجار'
                    : 'Lease'
                  : property.purpose === 'commercial'
                    ? locale === 'ar'
                      ? 'تجاري'
                      : 'Commercial'
                    : locale === 'ar'
                      ? 'للبيع'
                      : 'For Sale'}
              </span>
              {property.is_verified && (
                <span className="inline-flex items-center gap-1 bg-estora-success/95 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white">
                  <ShieldCheck className="h-3 w-3" />
                  {locale === 'ar' ? 'موثق' : 'Verified'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCompare}
                title={locale === 'ar' ? 'مقارنة' : 'Compare residence'}
                className={`p-2 backdrop-blur-md transition-colors ${
                  isCompared
                    ? 'bg-muted-gold text-deep-black'
                    : 'bg-deep-black/60 text-warm-ivory hover:bg-deep-black'
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleFavorite}
                aria-label="Save residence"
                className="p-2 bg-deep-black/60 backdrop-blur-md text-warm-ivory hover:bg-deep-black transition-transform"
              >
                <Heart
                  className={`h-3.5 w-3.5 transition-transform duration-300 ${
                    animatingFav ? 'scale-125' : 'scale-100'
                  } ${favorited ? 'fill-muted-gold text-muted-gold' : ''}`}
                />
              </button>
            </div>
          </div>

          <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-end justify-between text-warm-ivory">
            <p className="font-serif text-xl md:text-2xl tabular-nums tracking-tight">
              {formatEGP(property.price_egp, locale)}
              {property.purpose === 'rent' && (
                <span className="text-xs font-sans opacity-80">
                  {locale === 'ar' ? ' / شهرياً' : ' / mo'}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="p-5 space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-deep">
            <MapPin className="h-3 w-3 text-muted-gold shrink-0" />
            <span className="truncate">
              {city} · {area}
            </span>
          </div>

          <h3 className="font-serif text-xl leading-snug text-charcoal line-clamp-2 group-hover:text-deep-black">
            {title}
          </h3>

          <div className="pt-3 border-t border-border-sand flex items-center justify-between text-xs text-[#5F5E5A] tabular-nums">
            <span>
              {formatResidenceSpecs(
                property.bedrooms,
                property.bathrooms,
                property.area_sqm,
                locale,
              )}
            </span>
            <span className="uppercase tracking-[0.12em] text-[10px] font-semibold text-warm-gray">
              {property.property_type.replace('_', ' ')}
            </span>
          </div>
        </div>
      </Link>
    </motion.article>
  );
}
