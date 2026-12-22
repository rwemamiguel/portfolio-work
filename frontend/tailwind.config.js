/** @type {import('tailwindcss').Config} */
// rgb(var(--name) / <alpha-value>) lets Tailwind build /10, /40 ... opacity variants from a variable.
// The visual system is fixed (black + white, dark only) and defined in src/index.css.
const channel = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Semantic aliases kept from the original component classes - mapped to the dark monochrome palette.
        slate: channel('c-slate'), // page background #09090B
        whitish: channel('c-whitish'), // main text #F4F4F5
        lightgrey: channel('c-lightgrey'), // secondary text #A1A1AA
        muted: channel('c-muted'), // muted text #71717A
        secondgrey: channel('c-secondgrey'), // borders #27272A
        'surface-0': channel('c-surface-0'), // deep panels / form fields #141416
        'surface-1': channel('c-surface-1'), // cards #18181B
        'surface-2': channel('c-surface-2'), // raised / hover #27272A
        // Legacy accent aliases - all monochrome now (no colour accent remains).
        orange: channel('c-orange'), // primary accent (white)
        'orange-deep': channel('c-orange-deep'), // secondary accent (light grey/white)
        'orange-yellow': channel('c-orange-yellow'), // readable small labels
        // Status colours (kept semantic, desaturated except destructive/error)
        success: channel('c-success'),
        warning: channel('c-warning'),
        error: channel('c-error'),
        // Direct palette names for new code
        teal: {
          DEFAULT: '#FFFFFF',
          deep: '#E4E4E7',
        },
        mint: {
          DEFAULT: '#27272A',
          soft: '#27272A',
        },
        ink: '#09090B',
        white: '#FFFFFF',
        black: '#000000',
      },
      fontFamily: {
        display: ['"Space Grotesk"', '"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        body: ['"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        // Moderate corners across the UI while keeping pills (rounded-full) intact.
        xl: '0.5rem',
        '2xl': '0.625rem',
        '3xl': '0.875rem',
        '4xl': '1.25rem',
      },
      boxShadow: {
        soft: '0 24px 60px -24px rgba(0, 0, 0, 0.9), 0 0 0 1px rgba(255, 255, 255, 0.04)',
        card: '0 1px 0 rgba(255, 255, 255, 0.03) inset, 0 16px 36px -24px rgba(0, 0, 0, 0.95)',
        lift: '0 28px 60px -24px rgba(0, 0, 0, 0.98), 0 0 0 1px rgba(255, 255, 255, 0.07)',
        glow: '0 0 0 1px rgba(255, 255, 255, 0.08), 0 18px 48px -18px rgba(255, 255, 255, 0.25)',
        inset: 'inset 0 1px 2px rgba(0, 0, 0, 0.35)',
      },
      transitionTimingFunction: {
        smooth: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0px) rotate(-3deg)' },
          '50%': { transform: 'translateY(-8px) rotate(-1deg)' },
        },
        'spin-slow': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(14px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'pop-in': {
          from: { opacity: '0', transform: 'scale(0.94)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        'orbit-spin': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
        'liquid-spin': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
        'gradient-pan': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        'dash-rise': {
          from: { opacity: '0', transform: 'translateY(16px) scale(0.99)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'dash-fade': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'bar-grow': {
          from: { transform: 'scaleY(0)' },
          to: { transform: 'scaleY(1)' },
        },
        'slide-right': {
          from: { opacity: '0', transform: 'translateX(-8px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.45' },
        },
      },
      animation: {
        float: 'float 5s ease-in-out infinite',
        'float-slow': 'float-slow 7s ease-in-out infinite',
        'spin-slow': 'spin-slow 18s linear infinite',
        'fade-up': 'fade-up 0.6s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fade-in 0.4s ease-out both',
        'pop-in': 'pop-in 0.35s cubic-bezier(0.22, 1, 0.36, 1) both',
        shimmer: 'shimmer 1.8s ease-in-out infinite',
        'gradient-pan': 'gradient-pan 10s ease infinite',
        'dash-rise': 'dash-rise 0.55s cubic-bezier(0.22, 1, 0.36, 1) both',
        'dash-fade': 'dash-fade 0.4s ease-out both',
        'slide-right': 'slide-right 0.35s cubic-bezier(0.22, 1, 0.36, 1) both',
        'pulse-soft': 'pulse-soft 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
