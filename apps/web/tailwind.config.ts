import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'warm-ivory': '#F6F3ED',
        'soft-white': '#FFFFFF',
        charcoal: '#22221F',
        'deep-black': '#141412',
        'muted-gold': '#B69A62',
        'warm-gray': '#89867F',
        'border-sand': '#E7E2D8',
        'gold-tint': '#FFEFD5',
        'gold-deep': '#725B29',
        'estora-success': '#3B5E49',
        'estora-error': '#BA1A1A',
      },
      fontFamily: {
        serif: ['var(--font-playfair)', 'Playfair Display', 'Georgia', 'serif'],
        sans: ['var(--font-inter)', 'Inter', 'system-ui', 'sans-serif'],
        arabic: ['var(--font-arabic)', 'IBM Plex Sans Arabic', 'system-ui', 'sans-serif'],
      },
      maxWidth: {
        editorial: '1360px',
      },
      boxShadow: {
        floating: '0 24px 64px -16px rgba(20, 20, 18, 0.12)',
      },
      borderRadius: {
        xs: '2px',
        sm: '4px',
      },
    },
  },
  plugins: [],
};

export default config;
