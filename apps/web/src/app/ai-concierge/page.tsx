'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Calculator, CheckCircle2, MessageSquare, Search, Sparkles } from 'lucide-react';
import { formatEGP } from '@estora/design-system';
import type { AISearchResponse, ValuationResponse } from '@estora/shared-types';
import { estoraApi } from '@/lib/api';
import { useLocaleStore, useToastStore } from '@/lib/stores';
import { PropertyCard } from '@/components/properties/PropertyCard';
import { EstoraBadge, EstoraButton, EstoraInput, EstoraSelect } from '@/components/ui/DesignSystem';

function AIConciergeContent() {
  const searchParams = useSearchParams();
  const locale = useLocaleStore((s) => s.locale);
  const pushToast = useToastStore((s) => s.pushToast);

  const initialTab =
    searchParams.get('tab') === 'valuation'
      ? 'valuation'
      : searchParams.get('propertyId') || searchParams.get('compare')
        ? 'assistant'
        : 'search';

  const [tab, setTab] = useState<'search' | 'assistant' | 'valuation'>(initialTab);

  // Natural Language Search State
  const [nlQuery, setNlQuery] = useState(
    searchParams.get('q') ||
      'I need a 3-bedroom apartment in New Cairo under 7 million EGP, near international schools.',
  );
  const [searchStage, setSearchStage] = useState<'idle' | 'parsing' | 'ranking' | 'done'>('idle');
  const [searchResult, setSearchResult] = useState<AISearchResponse | null>(null);

  // Assistant State
  const [chatInput, setChatInput] = useState(
    searchParams.get('compare')
      ? 'Compare the selected residences on price per sqm, area, and installment terms.'
      : 'Explain the payment plan, delivery timeline, and key specifications.',
  );
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<
    { role: 'user' | 'assistant'; content: string; citations?: { property_id: string; slug: string; title: string; url: string }[] }[]
  >([]);
  const [chatLoading, setChatLoading] = useState(false);

  // Valuation State
  const [valCity, setValCity] = useState('New Cairo');
  const [valType, setValType] = useState('villa');
  const [valArea, setValArea] = useState(420);
  const [valBeds, setValBeds] = useState(4);
  const [valFinishing, setValFinishing] = useState('fully_finished');
  const [valAge, setValAge] = useState(0);
  const [valResult, setValResult] = useState<ValuationResponse | null>(null);
  const [valLoading, setValLoading] = useState(false);

  const runSearch = async (queryText: string) => {
    setSearchStage('parsing');
    try {
      setTimeout(() => setSearchStage((s) => (s === 'parsing' ? 'ranking' : s)), 150);
      const res = await estoraApi.aiSearch(queryText, locale);
      setSearchResult(res);
      setSearchStage('done');
    } catch {
      setSearchStage('idle');
      pushToast({ variant: 'error', title: 'AI Search unavailable' });
    }
  };

  useEffect(() => {
    if (searchParams.get('q')) {
      runSearch(searchParams.get('q')!);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const text = chatInput.trim();
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setChatInput('');
    setChatLoading(true);
    try {
      const compareParam = searchParams.get('compare');
      const res = await estoraApi.aiChat({
        message: text,
        conversation_id: conversationId,
        property_id: searchParams.get('propertyId') || undefined,
        compare_ids: compareParam ? compareParam.split(',').filter(Boolean) : undefined,
        locale,
      });
      setConversationId(res.conversation_id);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.reply, citations: res.citations },
      ]);
    } catch {
      pushToast({ variant: 'error', title: 'Assistant failed to respond' });
    } finally {
      setChatLoading(false);
    }
  };

  const handleValuation = async (e: React.FormEvent) => {
    e.preventDefault();
    setValLoading(true);
    try {
      const res = await estoraApi.aiValuation({
        city: valCity,
        property_type: valType,
        area_sqm: valArea,
        bedrooms: valBeds,
        finishing_status: valFinishing,
        building_age_years: valAge,
      });
      setValResult(res);
    } catch {
      pushToast({ variant: 'error', title: 'Valuation computation failed' });
    } finally {
      setValLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-deep-black text-warm-ivory py-12">
      <div className="mx-auto max-w-editorial px-5 md:px-16 space-y-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#31302D] pb-8">
          <div className="space-y-2">
            <EstoraBadge variant="dark" className="border border-muted-gold/50 text-muted-gold">
              <Sparkles className="h-3 w-3" /> ESTORA AI ENGINE
            </EstoraBadge>
            <h1 className="font-serif text-4xl md:text-5xl text-warm-ivory">
              Private AI Concierge & Valuation Desk
            </h1>
            <p className="text-sm text-[#ADABA6] max-w-2xl">
              Powered by LangGraph structured extraction, deterministic SQL constraint enforcement, and pgvector semantic matching. Every figure is grounded in live database records.
            </p>
          </div>

          <div className="flex border border-[#31302D] bg-charcoal">
            {[
              { id: 'search', label: 'AI Search', icon: Search },
              { id: 'assistant', label: 'Concierge Chat', icon: MessageSquare },
              { id: 'valuation', label: 'Valuation', icon: Calculator },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
                    tab === item.id
                      ? 'bg-muted-gold text-deep-black'
                      : 'text-[#ADABA6] hover:text-warm-ivory'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: NATURAL LANGUAGE SEARCH */}
        {tab === 'search' && (
          <div className="space-y-8">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runSearch(nlQuery);
              }}
              className="border border-[#31302D] bg-charcoal p-6 space-y-4"
            >
              <label className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-gold">
                Describe Your Residence Brief
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={nlQuery}
                  onChange={(e) => setNlQuery(e.target.value)}
                  className="flex-1 border border-[#474743] bg-deep-black px-4 py-3.5 text-sm text-warm-ivory focus:border-muted-gold focus:outline-none"
                />
                <EstoraButton type="submit" variant="gold" size="lg">
                  <Sparkles className="h-4 w-4" />
                  Run AI Match
                </EstoraButton>
              </div>
              {searchStage !== 'idle' && searchStage !== 'done' && (
                <p className="text-xs text-muted-gold animate-pulse">
                  {searchStage === 'parsing'
                    ? 'Extracting structured EGP budget, bedrooms, and Egyptian corridor constraints...'
                    : 'Executing SQL filters & pgvector semantic ranking...'}
                </p>
              )}
            </form>

            {searchResult && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="border border-[#31302D] bg-charcoal p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-[11px] uppercase tracking-[0.16em] text-muted-gold">
                      Verified Query Summary · {searchResult.latency_ms}ms
                    </p>
                    <p className="text-base text-warm-ivory">{searchResult.summary}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(searchResult.extracted_filters)
                      .filter(([, v]) => v !== null && v !== undefined && (!Array.isArray(v) || v.length > 0))
                      .map(([k, v]) => (
                        <span
                          key={k}
                          className="border border-[#474743] bg-deep-black px-3 py-1 text-[11px] text-[#E7E2D8]"
                        >
                          {k}: {Array.isArray(v) ? v.join(', ') : String(v)}
                        </span>
                      ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 text-charcoal">
                  {searchResult.recommendations.map((rec) => (
                    <div key={rec.property.id} className="space-y-3">
                      <PropertyCard property={rec.property} />
                      <div className="border border-[#31302D] bg-charcoal p-4 text-xs text-[#E7E2D8] space-y-1.5">
                        <p className="font-semibold text-muted-gold uppercase tracking-wider text-[10px]">
                          Match Score: {Math.round(rec.relevance_score * 100)}%
                        </p>
                        {rec.match_reasons.map((r) => (
                          <p key={r} className="flex items-start gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-muted-gold shrink-0 mt-0.5" />
                            <span>{r}</span>
                          </p>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </div>
        )}

        {/* TAB 2: AI ASSISTANT CHAT */}
        {tab === 'assistant' && (
          <div className="border border-[#31302D] bg-charcoal p-6 md:p-8 space-y-6">
            <div className="space-y-4 max-h-[460px] overflow-y-auto pr-2">
              {messages.length === 0 && (
                <div className="border border-[#31302D] bg-deep-black/60 p-6 text-sm text-[#ADABA6]">
                  Ask any question about ESTORA residences, payment schedules, installment comparisons, or compound specifications. All responses include verified property citations.
                </div>
              )}
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`p-4 border ${
                    m.role === 'user'
                      ? 'border-muted-gold/40 bg-deep-black ml-auto max-w-2xl'
                      : 'border-[#31302D] bg-[#1C1C19] mr-auto max-w-3xl'
                  }`}
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-gold mb-1.5">
                    {m.role === 'user' ? 'Your Inquiry' : 'ESTORA Concierge'}
                  </p>
                  <p className="text-sm text-warm-ivory whitespace-pre-line leading-relaxed">
                    {m.content}
                  </p>
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-[#31302D] flex flex-wrap gap-2">
                      {m.citations.map((c) => (
                        <Link
                          key={c.property_id}
                          href={c.url}
                          className="border border-muted-gold/40 px-2.5 py-1 text-[11px] text-muted-gold hover:bg-muted-gold hover:text-deep-black transition-colors"
                        >
                          View: {c.title}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleSendChat} className="flex flex-col sm:flex-row gap-3 pt-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask about payment plans, finishing, or compare selected residences..."
                className="flex-1 border border-[#474743] bg-deep-black px-4 py-3 text-sm text-warm-ivory focus:border-muted-gold focus:outline-none"
              />
              <EstoraButton type="submit" variant="gold" disabled={chatLoading}>
                {chatLoading ? 'Synthesizing...' : 'Send Message'}
              </EstoraButton>
            </form>
          </div>
        )}

        {/* TAB 3: VALUATION ENGINE */}
        {tab === 'valuation' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleValuation}
              className="lg:col-span-5 border border-[#31302D] bg-charcoal p-6 space-y-4 text-charcoal"
            >
              <h2 className="font-serif text-2xl text-warm-ivory">Comparable Valuation Parameters</h2>
              <EstoraSelect
                label="Egyptian City"
                value={valCity}
                onChange={(e) => setValCity(e.target.value)}
              >
                <option value="New Cairo">New Cairo</option>
                <option value="Zamalek">Zamalek</option>
                <option value="Sheikh Zayed">Sheikh Zayed</option>
                <option value="North Coast">North Coast</option>
                <option value="New Administrative Capital">New Administrative Capital</option>
                <option value="6th of October">6th of October</option>
              </EstoraSelect>
              <EstoraSelect
                label="Property Type"
                value={valType}
                onChange={(e) => setValType(e.target.value)}
              >
                <option value="villa">Villa</option>
                <option value="penthouse">Penthouse</option>
                <option value="apartment">Apartment</option>
                <option value="duplex">Duplex</option>
                <option value="chalet">Chalet</option>
              </EstoraSelect>
              <EstoraInput
                label="Built-up Area (sqm)"
                type="number"
                value={valArea}
                onChange={(e) => setValArea(Number(e.target.value))}
              />
              <EstoraInput
                label="Bedrooms"
                type="number"
                value={valBeds}
                onChange={(e) => setValBeds(Number(e.target.value))}
              />
              <EstoraSelect
                label="Finishing Status"
                value={valFinishing}
                onChange={(e) => setValFinishing(e.target.value)}
              >
                <option value="core_and_shell">Core & Shell</option>
                <option value="semi_finished">Semi-Finished</option>
                <option value="fully_finished">Fully Finished</option>
                <option value="furnished">Furnished</option>
              </EstoraSelect>
              <EstoraInput
                label="Building Age (Years)"
                type="number"
                value={valAge}
                onChange={(e) => setValAge(Number(e.target.value))}
              />
              <EstoraButton type="submit" variant="gold" className="w-full" disabled={valLoading}>
                {valLoading ? 'Calculating...' : 'Estimate Market Range'}
              </EstoraButton>
            </form>

            <div className="lg:col-span-7 space-y-6">
              {valResult ? (
                <div className="border border-[#31302D] bg-charcoal p-8 space-y-6">
                  <div className="flex items-center justify-between border-b border-[#31302D] pb-4">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.16em] text-muted-gold">
                        Estimated Valuation Range
                      </p>
                      <p className="font-serif text-3xl md:text-4xl text-warm-ivory tabular-nums mt-1">
                        {formatEGP(valResult.estimated_mid_egp, locale)}
                      </p>
                      <p className="text-xs text-[#ADABA6] tabular-nums mt-1">
                        Band: {formatEGP(valResult.estimated_min_egp, locale)} —{' '}
                        {formatEGP(valResult.estimated_max_egp, locale)}
                      </p>
                    </div>
                    <EstoraBadge variant="gold">
                      Confidence: {valResult.confidence_level}
                    </EstoraBadge>
                  </div>

                  <div className="space-y-2 text-sm text-[#E7E2D8]">
                    <p className="text-[11px] uppercase tracking-[0.16em] text-muted-gold">
                      Calibration Factors
                    </p>
                    {valResult.factors.map((f) => (
                      <p key={f}>• {f}</p>
                    ))}
                  </div>

                  <p className="border-t border-[#31302D] pt-4 text-xs text-warm-gray">
                    {valResult.disclaimer}
                  </p>
                </div>
              ) : (
                <div className="border border-[#31302D] bg-charcoal p-10 text-center text-sm text-[#ADABA6]">
                  Configure residence specifications on the left to compute a transparent comparable-listings valuation in EGP.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AIConciergePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-deep-black text-warm-ivory p-16">Loading AI Concierge...</div>}>
      <AIConciergeContent />
    </Suspense>
  );
}
