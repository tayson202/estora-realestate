'use client';

import Link from 'next/link';
import { useLocaleStore } from '@/lib/stores';

export function Footer() {
  const locale = useLocaleStore((s) => s.locale);

  return (
    <footer className="bg-deep-black text-warm-ivory border-t border-[#31302D]">
      <div className="mx-auto max-w-editorial px-5 md:px-16 py-16 md:py-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
          <div className="md:col-span-5 space-y-4">
            <p className="font-serif text-3xl tracking-[0.22em]">ESTORA</p>
            <p className="text-sm text-[#ADABA6] max-w-md leading-relaxed">
              {locale === 'ar'
                ? 'منصة العقارات الفاخرة المدعومة بالذكاء الاصطناعي في مصر — نجمع بين التصميم المعماري الرفيع وشفافية البيانات.'
                : 'Egypt’s AI-native luxury real estate sanctuary—uniting architectural curation, verified developer masterplans, and grounded valuation intelligence.'}
            </p>
            <p className="text-[11px] uppercase tracking-[0.16em] text-muted-gold">
              New Cairo · Zamalek · Sheikh Zayed · North Coast
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-warm-gray">
              Portfolio
            </p>
            <ul className="space-y-2 text-sm text-[#ADABA6]">
              <li><Link href="/discover?purpose=buy" className="hover:text-warm-ivory">Private Residences</Link></li>
              <li><Link href="/discover?purpose=rent" className="hover:text-warm-ivory">Executive Leases</Link></li>
              <li><Link href="/projects" className="hover:text-warm-ivory">Masterplans</Link></li>
              <li><Link href="/developers" className="hover:text-warm-ivory">Developers</Link></li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-warm-gray">
              Intelligence
            </p>
            <ul className="space-y-2 text-sm text-[#ADABA6]">
              <li><Link href="/ai-concierge" className="hover:text-warm-ivory">AI Property Search</Link></li>
              <li><Link href="/ai-concierge?tab=valuation" className="hover:text-warm-ivory">Valuation Desk</Link></li>
              <li><Link href="/agents" className="hover:text-warm-ivory">Private Advisors</Link></li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-warm-gray">
              Portals
            </p>
            <ul className="space-y-2 text-sm text-[#ADABA6]">
              <li><Link href="/dashboard/buyer" className="hover:text-warm-ivory">Buyer Portfolio</Link></li>
              <li><Link href="/dashboard/agent" className="hover:text-warm-ivory">Agent & Agency Portal</Link></li>
              <li><Link href="/dashboard/developer" className="hover:text-warm-ivory">Developer Console</Link></li>
              <li><Link href="/auth/register" className="hover:text-muted-gold">Partner With ESTORA</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-14 pt-8 border-t border-[#31302D] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-warm-gray">
          <p>© {new Date().getFullYear()} ESTORA Egypt Real Estate Technology. All rights reserved.</p>
          <p className="uppercase tracking-[0.14em]">Editorial Architecture · Cairo & Mediterranean</p>
        </div>
      </div>
    </footer>
  );
}
