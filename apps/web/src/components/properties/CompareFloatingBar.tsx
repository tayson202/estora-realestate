'use client';

import Link from 'next/link';
import { ArrowLeftRight, X } from 'lucide-react';
import { useCompareStore, useLocaleStore } from '@/lib/stores';

export function CompareFloatingBar() {
  const { selectedIds, clearCompare } = useCompareStore();
  const locale = useLocaleStore((s) => s.locale);

  if (selectedIds.length === 0) return null;

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 border border-muted-gold/60 bg-deep-black text-warm-ivory px-5 py-3 shadow-floating flex items-center gap-5">
      <div className="flex items-center gap-2 text-xs">
        <ArrowLeftRight className="h-4 w-4 text-muted-gold" />
        <span>
          {locale === 'ar'
            ? `تم اختيار ${selectedIds.length} عقارات للمقارنة`
            : `${selectedIds.length} residence${selectedIds.length > 1 ? 's' : ''} selected for comparison`}
        </span>
      </div>
      <Link
        href={`/ai-concierge?compare=${selectedIds.join(',')}`}
        className="bg-muted-gold px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-deep-black hover:bg-[#a68a53]"
      >
        {locale === 'ar' ? 'مقارنة ذكية' : 'Compare With AI'}
      </Link>
      <button
        type="button"
        onClick={clearCompare}
        aria-label="Clear comparison"
        className="text-warm-gray hover:text-warm-ivory"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
