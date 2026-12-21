/** @type {import('tailwindcss').Config} */
// rgb(var(--name) / <alpha-value>) lets Tailwind build /10, /40 ... opacity variants from a variable.
// The palette is fixed (White + Teal + Mint, light only) and defined in src/index.css.
const channel = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Semantic aliases kept from the original component classes - now mapped to the teal/mint palette.
        slate: channel('c-slate'), // page background #F7FCFB
        whitish: channel('c-whitish'), // main text #243247
        lightgrey: channel('c-lightgrey'), // secondary text #64748B
        muted: channel('c-muted'), // muted text #94A3B8
        secondgrey: channel('c-secondgrey'), // borders #E2E8F0
        'surface-0': channel('c-surface-0'), // deep panels / form fields #EEF8F6
        'surface-1': channel('c-surface-1'), // cards #FFFFFF
        'surface-2': channel('c-surface-2'), // raised / hover #D9F3EE
        // Legacy accent aliases - all teal now (no orange remains).
        orange: channel('c-orange'), // primary teal #0D9488
        'orange-deep': channel('c-orange-deep'), // deep teal #115E59
        'orange-yellow': channel('c-orange-yellow'), // readable small labels #115E59
        // Status colours
        success: channel('c-success'), // #16A34A
        warning: channel('c-warning'), // #D97706
        error: channel('c-error'), // #DC2626
        // Direct palette names for new code
        teal: {
          DEFAULT: '#0D9488',
          deep: '#115E59',
        },
        mint: {
          DEFAULT: '#D9F3EE',
          soft: '#EEF8F6',
        },
        ink: '#243247',
        white: '#FFFFFF',
        black: '#000000',
      },
      fontFamily: {
        display: ['"Space Grotesk"', '"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        body: ['"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        // Tighter corners across the whole UI while keeping pills (rounded-full) intact.
        xl: '0.625rem',
        '2xl': '0.75rem',
        '3xl': '1rem',
        '4xl': '1.5rem',
      },
      boxShadow: {
        soft: '0 24px 60px -24px rgba(13, 148, 136, 0.28), 0 8px 24px -14px rgba(36, 50, 71, 0.12)',
        card: '0 1px 2px rgba(36, 50, 71, 0.04), 0 14px 34px -18px rgba(36, 50, 71, 0.18)',
        lift: '0 28px 60px -24px rgba(13, 148, 136, 0.35), 0 10px 24px -16px rgba(36, 50, 71, 0.16)',
        glow: '0 0 0 1px rgba(13, 148, 136, 0.08), 0 18px 48px -18px rgba(13, 148, 136, 0.45)',
        inset: 'inset 0 1px 2px rgba(36, 50, 71, 0.06)',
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
      },
    },
  },
  plugins: [],
};
