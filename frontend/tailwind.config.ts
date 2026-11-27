import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // ── Role-aware Accent via CSS vars ──
        accent: {
          DEFAULT: 'rgb(var(--accent) / <alpha-value>)',
          hover: 'rgb(var(--accent-hover) / <alpha-value>)',
          foreground: 'rgb(var(--accent-foreground) / <alpha-value>)',
        },
        // ── Admin (Professional Indigo - Light) ──
        admin: {
          primary: '#4F46E5',
          hover: '#4338CA',
          bg: '#F8FAFC',
          surface: '#FFFFFF',
          sidebar: '#0F172A',
          text: '#0F172A',
          muted: '#64748B',
          border: '#E2E8F0',
        },
        // ── Customer (Midnight Violet - Dark) ──
        customer: {
          primary: '#8B5CF6',
          hover: '#7C3AED',
          bg: '#0B1120',
          surface: '#151E30',
          secondary: '#1E293B',
          text: '#F8FAFC',
          muted: '#94A3B8',
          border: '#293548',
        },
        // ── Status ──
        status: {
          active: 'rgb(var(--status-active) / <alpha-value>)',
          pending: 'rgb(var(--status-pending) / <alpha-value>)',
          rejected: 'rgb(var(--status-rejected) / <alpha-value>)',
          expired: 'rgb(var(--status-expired) / <alpha-value>)',
        },
      },
      borderRadius: {
        sm: '8px',
        md: '10px',
        lg: '12px',
        xl: '12px',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['var(--font-jetbrains)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
