/** @type {import('tailwindcss').Config} */
// rgb(var(--name) / <alpha-value>) lets Tailwind build /10, /40 ... opacity variants from a variable.
// Public site and admin dashboard share one palette: near-black surfaces + acid lime (#C6F432).
const channel = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Semantic aliases kept from the original component classes.
        slate: channel('c-slate'), // page background
        whitish: channel('c-whitish'), // main text
        lightgrey: channel('c-lightgrey'), // secondary text
        muted: channel('c-muted'), // muted text
        secondgrey: channel('c-secondgrey'), // borders
        'surface-0': channel('c-surface-0'), // deep panels / form fields
        'surface-1': channel('c-surface-1'), // cards
        'surface-2': channel('c-surface-2'), // raised / hover
        // Public acid-lime accent (reference portfolio).
        acid: {
          DEFAULT: '#C6F432',
          dim: '#A3D11B',
          ink: '#0A0C07',
        },
        // Legacy accent aliases used by older dashboard panels -> acid lime.
        teal: {
          DEFAULT: '#C6F432',
          deep: '#D4FF4D',
        },
        // Legacy tinted surface aliases -> near-black with a subtle acid tint.
        mint: {
          DEFAULT: '#1C2015',
          soft: '#14170D',
        },
        orange: channel('c-orange'),
        'orange-deep': channel('c-orange-deep'),
        'orange-yellow': channel('c-orange-yellow'),
        // Status colours (semantic).
        success: channel('c-success'),
        warning: channel('c-warning'),
        error: channel('c-error'),
        ink: '#08090C',
        white: '#FFFFFF',
        black: '#000000',
      },
      fontFamily: {
        display: ['"Space Grotesk"', '"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        body: ['"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        xl: '0.5rem',
        '2xl': '0.625rem',
        '3xl': '0.875rem',
        '4xl': '1.25rem',
      },
      boxShadow: {
        soft: '0 24px 60px -24px rgba(0, 0, 0, 0.9), 0 0 0 1px rgba(255, 255, 255, 0.04)',
        card: '0 1px 0 rgba(255, 255, 255, 0.03) inset, 0 16px 36px -24px rgba(0, 0, 0, 0.95)',
        lift: '0 28px 60px -24px rgba(0, 0, 0, 0.98), 0 0 0 1px rgba(255, 255, 255, 0.07)',
        glow: '0 0 0 1px rgba(198, 244, 50, 0.25), 0 18px 48px -18px rgba(198, 244, 50, 0.45)',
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
        'globe-turn': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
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
