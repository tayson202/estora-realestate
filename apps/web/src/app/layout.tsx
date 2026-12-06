import type { Metadata } from 'next';
import { Inter, Playfair_Display, IBM_Plex_Sans_Arabic } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { ScrollProgressBar } from '@/components/motion/ScrollReveal';
import { PageTransitionWrapper } from '@/components/motion/PageTransitionWrapper';
import { CompareFloatingBar } from '@/components/properties/CompareFloatingBar';

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-playfair',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
  display: 'swap',
});

const ibmArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600'],
  variable: '--font-arabic',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'ESTORA — AI-Native Luxury Real Estate in Egypt',
    template: '%s | ESTORA',
  },
  description:
    'Curated architectural residences, verified developer masterplans, and grounded AI property intelligence across New Cairo, Zamalek, Sheikh Zayed, and Egypt’s North Coast.',
  openGraph: {
    title: 'ESTORA — Curated Architecture Across Egypt',
    description:
      'Discover Egypt’s landmark villas, Nile penthouses, and Mediterranean coastal estates guided by grounded AI intelligence.',
    type: 'website',
    locale: 'en_US',
    siteName: 'ESTORA',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ESTORA — AI-Native Luxury Real Estate in Egypt',
    description:
      'Editorial luxury real estate marketplace connecting buyers, verified developers, and private advisors across Egypt.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      className={`${playfair.variable} ${inter.variable} ${ibmArabic.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var raw=localStorage.getItem('estora-locale');if(raw){var parsed=JSON.parse(raw);var l=parsed&&parsed.state&&parsed.state.locale;if(l==='ar'){document.documentElement.lang='ar';document.documentElement.dir='rtl';}}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col bg-warm-ivory text-charcoal font-sans selection:bg-muted-gold/30">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-[10001] focus:bg-deep-black focus:text-warm-ivory focus:px-4 focus:py-2 focus:text-xs"
        >
          Skip to content
        </a>
        <Providers>
          <ScrollProgressBar />
          <Navbar />
          <main id="main-content" className="flex-1">
            <PageTransitionWrapper>{children}</PageTransitionWrapper>
          </main>
          <CompareFloatingBar />
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
