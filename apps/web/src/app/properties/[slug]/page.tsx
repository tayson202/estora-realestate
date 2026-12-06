'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Expand,
  Heart,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { formatEGP, formatResidenceSpecs } from '@estora/design-system';
import { ApiError, estoraApi } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useAuthStore, useLocaleStore, useToastStore } from '@/lib/stores';
import { PropertyCard } from '@/components/properties/PropertyCard';
import { EstoraBadge, EstoraButton, EstoraInput } from '@/components/ui/DesignSystem';

const inquirySchema = z.object({
  full_name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email required'),
  phone: z.string().min(7, 'Phone number is required'),
  message: z.string().min(10, 'Please include at least 10 characters'),
  preferred_contact_method: z.enum(['phone', 'whatsapp', 'email']),
});

const appointmentSchema = z.object({
  client_name: z.string().min(2, 'Full name is required'),
  client_email: z.string().email('Valid email required'),
  client_phone: z.string().min(7, 'Phone number is required'),
  scheduled_at: z.string().min(10, 'Select date & time'),
  viewing_type: z.enum(['in_person', 'video']),
  notes: z.string().optional(),
});

export default function PropertyDetailPage() {
  const params = useParams<{ slug: string }>();
  const locale = useLocaleStore((s) => s.locale);
  const t = useT(locale);
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);

  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [panelTab, setPanelTab] = useState<'inquiry' | 'viewing'>('inquiry');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!lightboxOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [lightboxOpen]);

  const { data: property, isLoading, isError, refetch } = useQuery({
    queryKey: ['property-detail', params.slug],
    queryFn: () => estoraApi.getPropertyDetail(params.slug),
  });

  const inquiryForm = useForm<z.infer<typeof inquirySchema>>({
    resolver: zodResolver(inquirySchema),
    defaultValues: {
      full_name: user?.full_name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      message: 'I would like to receive the full architectural dossier and payment schedule.',
      preferred_contact_method: 'phone',
    },
  });

  const apptForm = useForm<z.infer<typeof appointmentSchema>>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      client_name: user?.full_name || '',
      client_email: user?.email || '',
      client_phone: user?.phone || '',
      scheduled_at: '',
      viewing_type: 'in_person',
      notes: '',
    },
  });

  const onSubmitInquiry = inquiryForm.handleSubmit(async (values) => {
    if (!property) return;
    try {
      await estoraApi.createInquiry({ ...values, property_id: property.id });
      pushToast({
        variant: 'success',
        title: 'Dossier Request Sent',
        description: 'The advisor will contact you shortly.',
      });
      inquiryForm.reset();
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Submission failed',
        description: err instanceof ApiError ? err.message : 'Please review your inputs.',
      });
    }
  });

  const onSubmitViewing = apptForm.handleSubmit(async (values) => {
    if (!property) return;
    try {
      await estoraApi.scheduleAppointment({
        ...values,
        property_id: property.id,
        scheduled_at: new Date(values.scheduled_at).toISOString(),
      });
      pushToast({
        variant: 'success',
        title: 'Private Viewing Confirmed',
        description: 'Your appointment has been added to your dashboard.',
      });
      apptForm.reset();
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Scheduling Conflict or Error',
        description: err instanceof ApiError ? err.message : 'Unable to book this slot.',
      });
    }
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-editorial px-5 md:px-16 py-12 space-y-8 animate-pulse">
        <div className="h-8 w-1/3 bg-[#EAE5DC]" />
        <div className="aspect-[16/9] w-full bg-[#EAE5DC]" />
        <div className="h-40 w-full bg-[#EAE5DC]" />
      </div>
    );
  }

  if (isError || !property) {
    return (
      <div className="mx-auto max-w-editorial px-5 md:px-16 py-24 text-center space-y-4">
        <h1 className="font-serif text-3xl text-charcoal">Residence not found</h1>
        <EstoraButton onClick={() => refetch()} variant="outline">
          Retry
        </EstoraButton>
      </div>
    );
  }

  const media = property.media.length
    ? property.media
    : [{ id: 'default', url: property.primary_image_url, media_type: 'image' as const, is_primary: true, sort_order: 0 }];
  const title = locale === 'ar' ? property.title_ar : property.title;
  const description = locale === 'ar' ? property.description_ar : property.description;
  const city = locale === 'ar' ? property.city_ar : property.city;
  const area = locale === 'ar' ? property.area_name_ar : property.area_name;

  return (
    <div className="pb-24">
      {/* Gallery Header */}
      <div className="mx-auto max-w-editorial px-5 md:px-16 pt-8 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <EstoraBadge variant="gold">{property.purpose.toUpperCase()}</EstoraBadge>
              {property.is_verified && (
                <EstoraBadge variant="verified">
                  <ShieldCheck className="h-3 w-3" /> {t.property.verifiedBadge}
                </EstoraBadge>
              )}
              <span className="text-xs text-warm-gray uppercase tracking-[0.14em]">
                {property.compound_name || area}
              </span>
            </div>
            <h1 className="font-serif text-3xl md:text-5xl text-charcoal">{title}</h1>
            <p className="flex items-center gap-1.5 text-sm text-[#5F5E5A]">
              <MapPin className="h-4 w-4 text-muted-gold" />
              {city} · {area}
            </p>
          </div>

          <div className="text-left md:text-right space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-warm-gray">
              Valuation Price
            </p>
            <p className="font-serif text-3xl md:text-4xl text-charcoal tabular-nums">
              {formatEGP(property.price_egp, locale)}
            </p>
            <p className="text-xs text-[#5F5E5A] tabular-nums">
              {formatResidenceSpecs(property.bedrooms, property.bathrooms, property.area_sqm, locale)}
            </p>
          </div>
        </div>

        {/* Main Architectural Photo + Thumbnails */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            onClick={() => setLightboxOpen(true)}
            className="lg:col-span-9 relative aspect-[16/10] overflow-hidden border border-border-sand bg-deep-black cursor-zoom-in group"
          >
            <Image
              src={media[activeIdx]?.url || property.primary_image_url}
              alt={title}
              fill
              priority
              className="object-cover transition-transform duration-700 group-hover:scale-[1.02]"
            />
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="absolute bottom-4 right-4 inline-flex items-center gap-2 bg-deep-black/80 px-4 py-2 text-xs text-warm-ivory backdrop-blur-md"
            >
              <Expand className="h-3.5 w-3.5 text-muted-gold" />
              Full-Screen Gallery ({media.length})
            </button>
          </div>

          <div className="lg:col-span-3 grid grid-cols-3 lg:grid-cols-1 gap-3">
            {media.slice(0, 3).map((m, idx) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`relative aspect-[16/10] overflow-hidden border transition-all ${
                  activeIdx === idx ? 'border-muted-gold ring-1 ring-muted-gold' : 'border-border-sand opacity-80 hover:opacity-100'
                }`}
              >
                <Image src={m.url} alt={m.caption || title} fill className="object-cover" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content + Sticky Desktop Dock */}
      <div className="mx-auto max-w-editorial px-5 md:px-16 pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Editorial Column */}
          <div className="lg:col-span-8 space-y-12">
            {/* Key Specs Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-border-sand py-6">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-warm-gray">Area</p>
                <p className="font-serif text-2xl text-charcoal tabular-nums mt-1">{property.area_sqm} sqm</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-warm-gray">Bedrooms</p>
                <p className="font-serif text-2xl text-charcoal tabular-nums mt-1">{property.bedrooms}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-warm-gray">Finishing</p>
                <p className="text-sm font-medium text-charcoal capitalize mt-2">
                  {property.finishing_status.replace('_', ' ')}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-warm-gray">Delivery</p>
                <p className="font-serif text-2xl text-charcoal tabular-nums mt-1">
                  {property.delivery_year || 'Ready'}
                </p>
              </div>
            </div>

            {/* Description */}
            <section className="space-y-4">
              <h2 className="font-serif text-2xl md:text-3xl text-charcoal">
                {t.property.overview}
              </h2>
              <p className="text-base text-[#4A4945] leading-relaxed whitespace-pre-line">
                {description}
              </p>
            </section>

            {/* Payment Plan */}
            {property.payment_plan && (
              <section className="border border-border-sand bg-soft-white p-6 md:p-8 space-y-4">
                <h2 className="font-serif text-2xl text-charcoal">{t.property.paymentPlan}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-warm-gray">Down Payment</p>
                    <p className="font-serif text-2xl text-charcoal tabular-nums mt-1">
                      {property.payment_plan.down_payment_percent}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-warm-gray">Installment Horizon</p>
                    <p className="font-serif text-2xl text-charcoal tabular-nums mt-1">
                      {property.payment_plan.installment_years} Years
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-warm-gray">Est. Monthly</p>
                    <p className="font-serif text-2xl text-charcoal tabular-nums mt-1">
                      {property.payment_plan.monthly_installment_egp
                        ? formatEGP(property.payment_plan.monthly_installment_egp, locale)
                        : 'Upon Consultation'}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Amenities */}
            {property.amenities.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-serif text-2xl text-charcoal">{t.property.amenities}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {property.amenities.map((a) => (
                    <div key={a} className="flex items-center gap-2.5 border border-border-sand bg-soft-white px-4 py-3 text-sm text-charcoal">
                      <CheckCircle2 className="h-4 w-4 text-muted-gold shrink-0" />
                      <span>{a}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Nearby Landmarks */}
            {property.nearby_landmarks.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-serif text-2xl text-charcoal">{t.property.landmarks}</h2>
                <div className="divide-y divide-border-sand border border-border-sand bg-soft-white">
                  {property.nearby_landmarks.map((lm) => (
                    <div key={lm.name} className="flex items-center justify-between px-5 py-3.5 text-sm">
                      <span>{locale === 'ar' ? lm.name_ar : lm.name}</span>
                      <span className="text-xs font-semibold text-gold-deep tabular-nums">
                        {lm.distance_minutes} min drive
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Advisor & Developer Cards */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {property.agent && (
                <Link
                  href={`/agents/${property.agent.id}`}
                  className="border border-border-sand bg-soft-white p-6 space-y-2 hover:border-charcoal transition-colors"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-gold">
                    Private Advisor
                  </p>
                  <h3 className="font-serif text-2xl text-charcoal">{property.agent.full_name}</h3>
                  <p className="text-xs text-[#5F5E5A]">{property.agent.title}</p>
                </Link>
              )}
              {property.developer && (
                <Link
                  href={`/developers/${property.developer.slug}`}
                  className="border border-border-sand bg-soft-white p-6 space-y-2 hover:border-charcoal transition-colors"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-gold">
                    Verified Developer
                  </p>
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-gold" />
                    <h3 className="font-serif text-2xl text-charcoal">{property.developer.name}</h3>
                  </div>
                  <p className="text-xs text-[#5F5E5A] line-clamp-2">{property.developer.description}</p>
                </Link>
              )}
            </section>
          </div>

          {/* Sticky Desktop Inquiry & Viewing Panel */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="border border-border-sand bg-soft-white p-6 shadow-floating space-y-5">
              <div className="grid grid-cols-2 border border-border-sand">
                <button
                  type="button"
                  onClick={() => setPanelTab('inquiry')}
                  className={`py-2.5 text-xs font-semibold uppercase tracking-[0.14em] ${
                    panelTab === 'inquiry' ? 'bg-charcoal text-warm-ivory' : 'text-charcoal'
                  }`}
                >
                  {t.property.inquire}
                </button>
                <button
                  type="button"
                  onClick={() => setPanelTab('viewing')}
                  className={`py-2.5 text-xs font-semibold uppercase tracking-[0.14em] ${
                    panelTab === 'viewing' ? 'bg-charcoal text-warm-ivory' : 'text-charcoal'
                  }`}
                >
                  {t.property.bookViewing}
                </button>
              </div>

              {panelTab === 'inquiry' ? (
                <form onSubmit={onSubmitInquiry} className="space-y-4">
                  <EstoraInput
                    label="Full Name"
                    {...inquiryForm.register('full_name')}
                    error={inquiryForm.formState.errors.full_name?.message}
                  />
                  <EstoraInput
                    label="Email"
                    type="email"
                    {...inquiryForm.register('email')}
                    error={inquiryForm.formState.errors.email?.message}
                  />
                  <EstoraInput
                    label="Phone / WhatsApp"
                    {...inquiryForm.register('phone')}
                    error={inquiryForm.formState.errors.phone?.message}
                  />
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5F5E5A]">
                      Preferred Channel
                    </label>
                    <select
                      {...inquiryForm.register('preferred_contact_method')}
                      className="w-full border border-border-sand px-3 py-2 text-sm"
                    >
                      <option value="phone">Phone Call</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="email">Email Dossier</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5F5E5A]">
                      Inquiry Message
                    </label>
                    <textarea
                      rows={3}
                      {...inquiryForm.register('message')}
                      className="w-full border border-border-sand p-3 text-sm focus:border-charcoal focus:outline-none"
                    />
                    {inquiryForm.formState.errors.message && (
                      <p className="text-xs text-estora-error">
                        {inquiryForm.formState.errors.message.message}
                      </p>
                    )}
                  </div>
                  <EstoraButton
                    type="submit"
                    className="w-full"
                    disabled={inquiryForm.formState.isSubmitting}
                  >
                    <Phone className="h-4 w-4" />
                    Request Private Dossier
                  </EstoraButton>
                </form>
              ) : (
                <form onSubmit={onSubmitViewing} className="space-y-4">
                  <EstoraInput
                    label="Client Name"
                    {...apptForm.register('client_name')}
                    error={apptForm.formState.errors.client_name?.message}
                  />
                  <EstoraInput
                    label="Email"
                    type="email"
                    {...apptForm.register('client_email')}
                    error={apptForm.formState.errors.client_email?.message}
                  />
                  <EstoraInput
                    label="Phone"
                    {...apptForm.register('client_phone')}
                    error={apptForm.formState.errors.client_phone?.message}
                  />
                  <EstoraInput
                    label="Preferred Date & Time"
                    type="datetime-local"
                    {...apptForm.register('scheduled_at')}
                    error={apptForm.formState.errors.scheduled_at?.message}
                  />
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5F5E5A]">
                      Viewing Format
                    </label>
                    <select
                      {...apptForm.register('viewing_type')}
                      className="w-full border border-border-sand px-3 py-2 text-sm"
                    >
                      <option value="in_person">Private On-Site Viewing</option>
                      <option value="video">Live Architectural Video Tour</option>
                    </select>
                  </div>
                  <EstoraButton
                    type="submit"
                    variant="gold"
                    className="w-full"
                    disabled={apptForm.formState.isSubmitting}
                  >
                    <Calendar className="h-4 w-4" />
                    Confirm Viewing Slot
                  </EstoraButton>
                </form>
              )}

              <Link
                href={`/ai-concierge?propertyId=${property.id}`}
                className="flex items-center justify-center gap-2 border border-border-sand bg-warm-ivory/60 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal hover:border-muted-gold"
              >
                <Sparkles className="h-3.5 w-3.5 text-muted-gold" />
                Ask AI About This Residence
              </Link>
            </div>
          </aside>
        </div>

        {/* Similar Residences */}
        {property.similar_properties && property.similar_properties.length > 0 && (
          <section className="mt-20 pt-14 border-t border-border-sand space-y-8">
            <h2 className="font-serif text-3xl text-charcoal">{t.property.similar}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
              {property.similar_properties.map((sim) => (
                <PropertyCard key={sim.id} property={sim} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Action Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-border-sand bg-soft-white/95 backdrop-blur-md px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-warm-gray">Price</p>
          <p className="font-serif text-lg text-charcoal tabular-nums">
            {formatEGP(property.price_egp, locale, true)}
          </p>
        </div>
        <div className="flex gap-2">
          <EstoraButton
            size="sm"
            variant="outline"
            onClick={() => {
              setPanelTab('viewing');
              window.scrollTo({ top: document.body.scrollHeight * 0.55, behavior: 'smooth' });
            }}
          >
            Book Viewing
          </EstoraButton>
          <EstoraButton
            size="sm"
            onClick={() => {
              setPanelTab('inquiry');
              window.scrollTo({ top: document.body.scrollHeight * 0.55, behavior: 'smooth' });
            }}
          >
            <Heart className="h-3.5 w-3.5" /> Inquire
          </EstoraButton>
        </div>
      </div>

      {/* Fullscreen Lightbox rendered via React Portal to escape stacking context */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {lightboxOpen && (
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Property image gallery lightbox"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setLightboxOpen(false)}
                className="fixed inset-0 z-[9999] bg-deep-black/95 flex flex-col items-center justify-center p-6"
              >
                <button
                  type="button"
                  aria-label="Close gallery"
                  onClick={() => setLightboxOpen(false)}
                  className="absolute top-6 end-6 text-warm-ivory hover:text-muted-gold"
                >
                  <X className="h-7 w-7" />
                </button>
                <div
                  onClick={(e) => e.stopPropagation()}
                  onContextMenu={(e) => e.preventDefault()}
                  className="relative w-full max-w-5xl aspect-[16/10] select-none"
                >
                  <Image
                    src={media[activeIdx]?.url || property.primary_image_url}
                    alt={title}
                    fill
                    draggable={false}
                    className="object-contain pointer-events-none"
                  />
                </div>
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="mt-6 flex items-center gap-6 text-warm-ivory"
                >
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() => setActiveIdx((i) => (i - 1 + media.length) % media.length)}
                    className="border border-[#31302D] p-2 hover:border-muted-gold"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <span className="text-xs tracking-widest uppercase">
                    {activeIdx + 1} / {media.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => setActiveIdx((i) => (i + 1) % media.length)}
                    className="border border-[#31302D] p-2 hover:border-muted-gold"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
