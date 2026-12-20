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
        display: ['"Space Grotesk"', 'sans-serif'],
        body: ['"Inter"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        soft: '0 18px 50px rgba(13, 148, 136, 0.10)',
        card: '0 10px 30px rgba(36, 50, 71, 0.06)',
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
      },
      animation: {
        float: 'float 5s ease-in-out infinite',
        'float-slow': 'float-slow 7s ease-in-out infinite',
        'spin-slow': 'spin-slow 18s linear infinite',
      },
    },
  },
  plugins: [],
};
