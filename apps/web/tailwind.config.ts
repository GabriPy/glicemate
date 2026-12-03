import type { Config } from 'tailwindcss';

/**
 * Configurazione Tailwind (convenzione shadcn-vue: i colori passano da
 * variabili CSS definite in src/style.css, cosi' il tema chiaro/scuro si
 * cambia in un punto solo).
 *
 * Nota sui colori: il verde e il rosso NON sono usati come accento di brand,
 * perche' restano riservati allo stato glicemico (in range / fuori range).
 * L'accento di prodotto e' un indaco.
 */
const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{vue,ts}'],
  theme: {
    container: {
      center: true,
      padding: '1rem',
      screens: { '2xl': '1280px' },
    },
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        surface: {
          DEFAULT: 'hsl(var(--surface))',
          muted: 'hsl(var(--surface-muted))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        // Fascia glicemica (riservati allo stato glicemico).
        glucose: {
          inRange: '#34a853',
          low: '#f2b705',
          high: '#f2b705',
          veryLow: '#d93025',
          veryHigh: '#d93025',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in .3s ease-out',
      },
    },
  },
  plugins: [],
};

export default config;
