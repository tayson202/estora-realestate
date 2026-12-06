'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowRight, Building2, Film, MapPin, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { formatEGP } from '@estora/design-system';
import { estoraApi } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useIntroStore, useLocaleStore } from '@/lib/stores';
import { CinematicIntro } from '@/components/motion/CinematicIntro';
import { MagneticWrapper } from '@/components/motion/MagneticButton';
import { ScrollClipReveal } from '@/components/motion/ScrollReveal';
import {
  cinematicEase,
  staggerContainerVariants,
  staggerItemVariants,
} from '@/components/motion/variants';
import { PropertyCard } from '@/components/properties/PropertyCard';
import { EstoraBadge, EstoraButton, PropertyCardSkeleton } from '@/components/ui/DesignSystem';

export default function HomePage() {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const requestReplay = useIntroStore((s) => s.requestReplay);
  const t = useT(locale);

  const [purpose, setPurpose] = useState<'buy' | 'rent' | 'commercial'>('buy');
  const [city, setCity] = useState('');
  const [propertyType, setPropertyType] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [aiQuery, setAiQuery] = useState('');

  const {
    data: featuredData,
    isLoading: loadingProps,
    isError: errorProps,
    refetch: refetchProps,
  } = useQuery({
    queryKey: ['featured-properties'],
    queryFn: () => estoraApi.listProperties({ featured_only: true, page_size: 6 }),
  });

  const { data: locations } = useQuery({
    queryKey: ['locations'],
    queryFn: estoraApi.listLocations,
  });

  const { data: projects } = useQuery({
    queryKey: ['projects'],
    queryFn: estoraApi.listProjects,
  });

  const { data: developers } = useQuery({
    queryKey: ['developers'],
    queryFn: estoraApi.listDevelopers,
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    params.set('purpose', purpose);
    if (city) params.set('city', city);
    if (propertyType) params.set('property_type', propertyType);
    if (maxPrice) params.set('max_price', maxPrice);
    router.push(`/discover?${params.toString()}`);
  };

  const handleAiSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q =
      aiQuery.trim() ||
      '3-bedroom apartment in New Cairo under 7 million EGP near international schools';
    router.push(`/ai-concierge?q=${encodeURIComponent(q)}`);
  };

  return (
    <>
      <CinematicIntro />

      {/* 1. CINEMATIC HERO */}
      <section className="relative overflow-hidden bg-deep-black text-warm-ivory">
        <motion.div
          initial={{ scale: 1.08 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.3, ease: cinematicEase }}
          className="absolute inset-0"
        >
          <Image
            src="/images/properties/hero-villa-new-cairo.jpg"
            alt="Cantilevered Limestone Villa in New Cairo"
            fill
            priority
            className="object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-deep-black via-deep-black/45 to-deep-black/30" />
        </motion.div>

        <div className="relative mx-auto max-w-editorial px-5 md:px-16 pt-24 pb-32 md:pt-32 md:pb-40">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, ease: cinematicEase }}
            className="max-w-3xl space-y-6"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-gold">
              {t.hero.eyebrow}
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl md:text-[72px] md:leading-[78px] font-medium tracking-[-0.02em] text-warm-ivory">
              {t.hero.title}
            </h1>
            <p className="text-base md:text-lg text-[#E7E2D8]/90 max-w-2xl leading-relaxed">
              {t.hero.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <MagneticWrapper>
                <Link
                  href="/discover"
                  className="inline-flex items-center gap-2.5 bg-muted-gold px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-deep-black transition-colors hover:bg-[#a68a53]"
                >
                  {t.hero.exploreBtn}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </MagneticWrapper>
              <Link
                href="/ai-concierge"
                className="inline-flex items-center gap-2 border border-warm-ivory/40 bg-deep-black/50 backdrop-blur-sm px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-warm-ivory transition-colors hover:border-muted-gold hover:text-muted-gold"
              >
                <Sparkles className="h-4 w-4 text-muted-gold" />
                {t.hero.aiBtn}
              </Link>
              <button
                type="button"
                onClick={requestReplay}
                className="inline-flex items-center gap-2 border border-warm-ivory/20 bg-transparent px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-warm-ivory/80 transition-colors hover:border-muted-gold hover:text-muted-gold cursor-pointer"
              >
                <Film className="h-4 w-4 text-muted-gold" />
                {locale === 'ar' ? 'إعادة عرض الفيلم المعماري' : 'Replay Film'}
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. ADVANCED PROPERTY SEARCH DOCK */}
      <section className="relative z-20 mx-auto max-w-editorial px-5 md:px-16 -mt-14">
        <form
          onSubmit={handleSearchSubmit}
          className="border border-border-sand bg-soft-white p-5 md:p-7 shadow-floating"
        >
          <div className="flex flex-wrap items-center gap-2 border-b border-border-sand pb-4 mb-5">
            {(['buy', 'rent', 'commercial'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setPurpose(tab)}
                className={`px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
                  purpose === tab
                    ? 'bg-charcoal text-warm-ivory'
                    : 'text-[#5F5E5A] hover:text-charcoal'
                }`}
              >
                {t.filters[tab]}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-4 space-y-1.5">
              <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-warm-gray">
                {t.filters.city}
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full border border-border-sand bg-warm-ivory/40 px-3.5 py-2.5 text-sm text-charcoal focus:border-charcoal focus:outline-none"
              >
                <option value="">All Egyptian Corridors</option>
                <option value="New Cairo">New Cairo · Fifth Settlement</option>
                <option value="Zamalek">Zamalek · Nile Island</option>
                <option value="Sheikh Zayed">Sheikh Zayed</option>
                <option value="North Coast">North Coast · Sidi Abdel Rahman</option>
                <option value="New Administrative Capital">New Administrative Capital</option>
                <option value="6th of October">6th of October</option>
                <option value="Mostakbal City">Mostakbal City</option>
              </select>
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-warm-gray">
                {t.filters.type}
              </label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value)}
                className="w-full border border-border-sand bg-warm-ivory/40 px-3.5 py-2.5 text-sm text-charcoal focus:border-charcoal focus:outline-none"
              >
                <option value="">All Types</option>
                <option value="villa">Villa</option>
                <option value="penthouse">Penthouse</option>
                <option value="apartment">Apartment</option>
                <option value="duplex">Duplex</option>
                <option value="chalet">Coastal Chalet</option>
                <option value="commercial_suite">Commercial Suite</option>
              </select>
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-warm-gray">
                {t.filters.maxPrice}
              </label>
              <select
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="w-full border border-border-sand bg-warm-ivory/40 px-3.5 py-2.5 text-sm text-charcoal focus:border-charcoal focus:outline-none"
              >
                <option value="">Any Budget</option>
                <option value="10000000">Up to EGP 10M</option>
                <option value="25000000">Up to EGP 25M</option>
                <option value="45000000">Up to EGP 45M</option>
                <option value="75000000">Up to EGP 75M</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <EstoraButton type="submit" className="w-full py-2.5">
                <Search className="h-4 w-4" />
                <span>{locale === 'ar' ? 'بحث' : 'Search'}</span>
              </EstoraButton>
            </div>
          </div>
        </form>
      </section>

      {/* 3. FEATURED PROPERTIES */}
      <section className="mx-auto max-w-editorial px-5 md:px-16 py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
              {t.sections.featuredEyebrow}
            </p>
            <h2 className="font-serif text-3xl md:text-[40px] md:leading-[48px] text-charcoal">
              {t.sections.featuredTitle}
            </h2>
          </div>
          <Link
            href="/discover"
            className="estora-link-underline inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-charcoal"
          >
            {locale === 'ar' ? 'عرض جميع العقارات' : 'View Full Portfolio'}
            <ArrowRight className="h-4 w-4 text-muted-gold" />
          </Link>
        </div>

        {loadingProps ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3].map((i) => (
              <PropertyCardSkeleton key={i} />
            ))}
          </div>
        ) : errorProps ? (
          <div className="border border-border-sand bg-soft-white p-10 text-center space-y-4">
            <p className="text-sm text-[#5F5E5A]">Unable to connect to the ESTORA catalog API.</p>
            <EstoraButton onClick={() => refetchProps()} variant="outline">
              Retry Loading Portfolio
            </EstoraButton>
          </div>
        ) : (
          <motion.div
            variants={staggerContainerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7"
          >
            {(featuredData?.items || []).map((prop) => (
              <motion.div key={prop.id} variants={staggerItemVariants}>
                <PropertyCard property={prop} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </section>

      {/* 4. DISCOVER BY LOCATION */}
      <section className="border-y border-border-sand bg-[#F3F0EA] py-24">
        <div className="mx-auto max-w-editorial px-5 md:px-16">
          <div className="space-y-2 mb-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
              {t.sections.locationsEyebrow}
            </p>
            <h2 className="font-serif text-3xl md:text-[40px] text-charcoal">
              {t.sections.locationsTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {(locations || []).slice(0, 6).map((loc) => (
              <Link
                key={loc.id}
                href={`/discover?city=${encodeURIComponent(loc.city)}`}
                className="group relative aspect-[16/10] overflow-hidden border border-border-sand bg-deep-black"
              >
                <Image
                  src={loc.hero_image_url || '/images/properties/compound-masterplan-capital.jpg'}
                  alt={loc.city}
                  fill
                  className="object-cover opacity-75 transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-deep-black/85 via-deep-black/25 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 text-warm-ivory">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
                    {locale === 'ar' ? loc.governorate_ar : loc.governorate} · {loc.property_count ?? 0}{' '}
                    {locale === 'ar' ? 'عقارات' : 'Residences'}
                  </p>
                  <h3 className="font-serif text-2xl mt-1">
                    {locale === 'ar' ? loc.city_ar : loc.city}
                  </h3>
                  <p className="text-xs text-[#ADABA6] mt-1 line-clamp-1">
                    {locale === 'ar' ? loc.area_name_ar : loc.area_name}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. AI DISCOVERY EXPERIENCE (DARK STAGE) */}
      <section className="bg-deep-black text-warm-ivory py-24">
        <div className="mx-auto max-w-editorial px-5 md:px-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <EstoraBadge variant="dark" className="border border-muted-gold/50 text-muted-gold">
                <Sparkles className="h-3 w-3" />
                {t.sections.aiEyebrow}
              </EstoraBadge>
              <h2 className="font-serif text-3xl md:text-[48px] md:leading-[54px] text-warm-ivory">
                {t.sections.aiTitle}
              </h2>
              <p className="text-base text-[#ADABA6] leading-relaxed">
                {t.sections.aiSubtitle}
              </p>

              <form onSubmit={handleAiSearch} className="space-y-3 pt-2">
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={aiQuery}
                    onChange={(e) => setAiQuery(e.target.value)}
                    placeholder={t.hero.aiPlaceholder}
                    className="flex-1 border border-[#31302D] bg-charcoal px-4 py-3.5 text-sm text-warm-ivory placeholder:text-warm-gray focus:border-muted-gold focus:outline-none"
                  />
                  <EstoraButton type="submit" variant="gold" size="lg">
                    <Sparkles className="h-4 w-4" />
                    <span>{locale === 'ar' ? 'تحليل وبحث' : 'Match With AI'}</span>
                  </EstoraButton>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {[
                    '3-bedroom apartment in New Cairo under 7 million EGP near international schools',
                    'Seafront chalet on North Coast with installments',
                    'Furnished Nile penthouse in Zamalek',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAiQuery(preset)}
                      className="border border-[#31302D] px-3 py-1.5 text-[11px] text-[#ADABA6] hover:border-muted-gold hover:text-muted-gold transition-colors text-left"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </form>
            </div>

            <div className="lg:col-span-6 border border-[#31302D] bg-charcoal p-7 md:p-9 space-y-5">
              <div className="flex items-center justify-between border-b border-[#31302D] pb-4">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-gold">
                  Grounded LangGraph Pipeline
                </span>
                <span className="text-xs text-[#ADABA6]">Zero Hallucination Guarantee</span>
              </div>
              <div className="space-y-4 text-sm text-[#E7E2D8]">
                <div className="flex gap-3">
                  <span className="font-serif text-muted-gold">01</span>
                  <p>Natural language constraints (budget in EGP, bedrooms, corridor) are parsed into strict SQL filters.</p>
                </div>
                <div className="flex gap-3">
                  <span className="font-serif text-muted-gold">02</span>
                  <p>pgvector semantic ranking evaluates soft preferences such as school proximity, Nile views, or courtyard privacy.</p>
                </div>
                <div className="flex gap-3">
                  <span className="font-serif text-muted-gold">03</span>
                  <p>Comparable valuation engine benchmarks EGP/sqm transparently against verified active inventory.</p>
                </div>
              </div>
              <div className="pt-2">
                <Link
                  href="/ai-concierge?tab=valuation"
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-gold hover:underline"
                >
                  Open AI Valuation Desk <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FEATURED DEVELOPMENTS */}
      <section className="mx-auto max-w-editorial px-5 md:px-16 py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
              {t.sections.projectsEyebrow}
            </p>
            <h2 className="font-serif text-3xl md:text-[40px] text-charcoal">
              {t.sections.projectsTitle}
            </h2>
          </div>
          <Link
            href="/projects"
            className="estora-link-underline inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-charcoal"
          >
            All Masterplans <ArrowRight className="h-4 w-4 text-muted-gold" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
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
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-deep">
                  <span>{locale === 'ar' ? proj.city_ar : proj.city}</span>
                  <span>Delivery {proj.delivery_year}</span>
                </div>
                <h3 className="font-serif text-2xl text-charcoal">
                  {locale === 'ar' ? proj.name_ar : proj.name}
                </h3>
                <p className="text-sm text-[#5F5E5A] line-clamp-2">
                  {locale === 'ar' ? proj.masterplan_summary_ar : proj.masterplan_summary}
                </p>
                <div className="pt-3 border-t border-border-sand flex items-center justify-between text-xs tabular-nums">
                  <span>
                    From{' '}
                    <strong className="font-medium text-charcoal">
                      {formatEGP(proj.starting_price_egp, locale)}
                    </strong>
                  </span>
                  <span className="text-warm-gray">{proj.installment_years} Yrs Plan</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 7. VERIFIED DEVELOPERS */}
      <section className="border-y border-border-sand bg-soft-white py-20">
        <div className="mx-auto max-w-editorial px-5 md:px-16">
          <div className="flex items-end justify-between mb-10">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
                {t.sections.developersEyebrow}
              </p>
              <h2 className="font-serif text-3xl text-charcoal">
                {t.sections.developersTitle}
              </h2>
            </div>
            <Link href="/developers" className="text-xs font-semibold uppercase tracking-[0.14em] text-charcoal hover:text-gold-deep">
              Directory
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {(developers || []).map((dev) => (
              <Link
                key={dev.id}
                href={`/developers/${dev.slug}`}
                className="flex flex-col sm:flex-row gap-6 border border-border-sand bg-warm-ivory/40 p-6 hover:border-charcoal transition-colors"
              >
                <div className="relative h-28 w-full sm:w-36 shrink-0 overflow-hidden bg-charcoal">
                  <Image
                    src={dev.cover_image_url || '/images/properties/compound-masterplan-capital.jpg'}
                    alt={dev.name}
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-gold" />
                    <h3 className="font-serif text-2xl text-charcoal">
                      {locale === 'ar' ? dev.name_ar : dev.name}
                    </h3>
                    {dev.is_verified && (
                      <ShieldCheck className="h-4 w-4 text-estora-success" />
                    )}
                  </div>
                  <p className="text-sm text-[#5F5E5A] line-clamp-2">
                    {locale === 'ar' ? dev.description_ar : dev.description}
                  </p>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-warm-gray">
                    {dev.active_projects_count ?? 0} Active Masterplans
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 8. LIFESTYLE EDITORIAL SECTION */}
      <section className="mx-auto max-w-editorial px-5 md:px-16 py-24">
        <ScrollClipReveal>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 relative aspect-[16/10] overflow-hidden border border-border-sand">
              <Image
                src="/images/properties/interior-travertine-suite.jpg"
                alt="Travertine & Walnut Interior Craft"
                fill
                className="object-cover"
              />
            </div>
            <div className="lg:col-span-5 space-y-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-gold">
                {t.sections.lifestyleEyebrow}
              </p>
              <h2 className="font-serif text-3xl md:text-[40px] md:leading-[48px] text-charcoal">
                {t.sections.lifestyleTitle}
              </h2>
              <p className="text-base text-[#5F5E5A] leading-relaxed">
                {t.sections.lifestyleBody}
              </p>
              <div className="pt-2">
                <Link
                  href="/agents"
                  className="inline-flex items-center gap-2 border border-charcoal px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal hover:bg-charcoal hover:text-warm-ivory transition-colors"
                >
                  Meet Private Advisors <MapPin className="h-3.5 w-3.5 text-muted-gold" />
                </Link>
              </div>
            </div>
          </div>
        </ScrollClipReveal>
      </section>

      {/* 9. FINAL EDITORIAL CTA */}
      <section className="border-t border-border-sand bg-[#F3F0EA] py-20 text-center">
        <div className="mx-auto max-w-2xl px-5 space-y-5">
          <h2 className="font-serif text-3xl md:text-5xl text-charcoal">
            {t.sections.ctaTitle}
          </h2>
          <p className="text-base text-[#5F5E5A]">{t.sections.ctaSubtitle}</p>
          <div className="flex flex-wrap justify-center gap-4 pt-3">
            <MagneticWrapper>
              <Link
                href="/discover"
                className="inline-flex items-center gap-2 bg-charcoal px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-warm-ivory hover:bg-deep-black"
              >
                Explore Portfolio
              </Link>
            </MagneticWrapper>
            <Link
              href="/auth/register"
              className="inline-flex items-center gap-2 border border-charcoal px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-charcoal hover:bg-charcoal hover:text-warm-ivory transition-colors"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
