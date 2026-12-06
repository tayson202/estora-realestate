'use client';

import Link from 'next/link';
import { Globe, Heart } from 'lucide-react';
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
              <li><Link href="/dashboard/agent" className="hover:text-warm-ivory">Agent &amp; Agency Portal</Link></li>
              <li><Link href="/dashboard/developer" className="hover:text-warm-ivory">Developer Console</Link></li>
              <li><Link href="/auth/register" className="hover:text-muted-gold">Partner With ESTORA</Link></li>
            </ul>
          </div>
        </div>

        {/* Developer Spotlight Card — Youssef Tamer */}
        <div className="my-12 p-6 md:p-7 bg-charcoal border border-muted-gold/30">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 shrink-0 border border-muted-gold/60 bg-deep-black flex items-center justify-center font-serif text-lg text-muted-gold tracking-wider">
                YT
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="font-serif text-lg md:text-xl text-warm-ivory">
                    Youssef Tamer
                  </h3>
                  <span className="px-2.5 py-0.5 border border-muted-gold/40 bg-deep-black text-[10px] tracking-[0.16em] uppercase text-muted-gold">
                    Lead Developer &amp; Architect
                  </span>
                </div>
                <p className="text-xs text-[#ADABA6] max-w-xl mt-1 leading-relaxed">
                  {locale === 'ar'
                    ? 'مطور برمجيات وتطبيقات ذكاء اصطناعي متخصص في الأنظمة المتكاملة وتطبيقات الويب والموبايل الحديثة.'
                    : 'Software & AI-Native Developer specializing in intelligent full-stack systems, Kotlin, Flutter, and modern web architectures.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href="https://tayson202.github.io/portfolio/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-muted-gold/35 bg-deep-black hover:border-muted-gold hover:bg-muted-gold/10 text-[10px] font-semibold tracking-[0.16em] uppercase text-warm-ivory transition-colors"
              >
                <Globe className="w-3.5 h-3.5 text-muted-gold" />
                <span>Portfolio</span>
              </a>

              <a
                href="https://wa.me/201203598649"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-muted-gold/35 bg-deep-black hover:border-muted-gold hover:bg-muted-gold/10 text-[10px] font-semibold tracking-[0.16em] uppercase text-warm-ivory transition-colors"
              >
                <svg className="w-3.5 h-3.5 fill-muted-gold" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.771-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.311.045-.698.059-1.146-.073-.309-.091-.71-.247-1.215-.466-2.136-.925-3.528-3.111-3.635-3.253-.106-.143-.867-1.154-.867-2.199 0-1.045.548-1.56.744-1.774.195-.214.425-.268.566-.268.14 0 .283.003.407.01.13.007.304-.049.475.362.177.427.606 1.48.659 1.589.054.108.09.236.018.379-.072.144-.108.233-.216.357-.107.125-.226.279-.323.375-.108.107-.221.224-.095.44.127.216.565.932 1.213 1.509.833.742 1.535.972 1.751 1.08.216.107.344.09.472-.054.129-.144.551-.643.699-.863.147-.221.295-.184.496-.11.201.074 1.275.601 1.494.71.219.11.365.163.418.255.053.093.053.539-.091.944z" />
                </svg>
                <span>WhatsApp</span>
              </a>

              <a
                href="https://instagram.com/yousseftamer951?xtok=MThsOWU4ZnpoYnBtNQ%3D%3D"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-muted-gold/35 bg-deep-black hover:border-muted-gold hover:bg-muted-gold/10 text-[10px] font-semibold tracking-[0.16em] uppercase text-warm-ivory transition-colors"
              >
                <svg className="w-3.5 h-3.5 fill-muted-gold" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
                <span>Instagram</span>
              </a>

              <a
                href="https://www.linkedin.com/in/youssef-tamer-169827248"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-muted-gold/35 bg-deep-black hover:border-muted-gold hover:bg-muted-gold/10 text-[10px] font-semibold tracking-[0.16em] uppercase text-warm-ivory transition-colors"
              >
                <svg className="w-3.5 h-3.5 fill-muted-gold" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                </svg>
                <span>LinkedIn</span>
              </a>
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-[#31302D] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-warm-gray">
          <div className="flex flex-wrap items-center gap-1.5">
            <span>
              © {new Date().getFullYear()} ESTORA Egypt Real Estate Technology. Built &amp; engineered by
            </span>
            <a
              href="https://tayson202.github.io/portfolio/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-gold hover:text-warm-ivory underline decoration-muted-gold/50 underline-offset-4 transition-colors inline-flex items-center gap-1"
            >
              <span>Youssef Tamer</span>
              <Heart className="w-3 h-3 text-muted-gold fill-muted-gold inline" />
            </a>
          </div>
          <p className="uppercase tracking-[0.14em]">Editorial Architecture · Cairo &amp; Mediterranean</p>
        </div>
      </div>
    </footer>
  );
}
