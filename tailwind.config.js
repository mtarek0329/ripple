/** @type {import('tailwindcss').Config} */
// Every color is a CSS variable from src/styles/globals.css, wrapped in color-mix so
// opacity modifiers (bg-primary/10) keep working and light/dark themes switch for free.
const token = (name) => `color-mix(in srgb, var(--color-${name}) calc(<alpha-value> * 100%), transparent)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      colors: {
        background: token('surface-page'),
        foreground: token('text-primary'),
        card: { DEFAULT: token('surface-card'), foreground: token('text-primary') },
        popover: { DEFAULT: token('surface-card'), foreground: token('text-primary') },
        border: token('border'),
        input: token('border'),
        ring: token('primary'),
        primary: { DEFAULT: token('primary'), foreground: token('text-inverse') },
        secondary: { DEFAULT: token('surface-hover'), foreground: token('text-primary') },
        muted: { DEFAULT: token('surface-hover'), foreground: token('text-muted') },
        accent: { DEFAULT: token('surface-hover'), foreground: token('text-primary') },
        destructive: { DEFAULT: token('error'), foreground: token('text-inverse') },
        success: token('success'),
        warning: token('warning'),
        error: { DEFAULT: token('error'), foreground: token('text-inverse') },
        info: token('info'),
        violet: { DEFAULT: token('accent-violet'), light: token('accent-violet-light') },
        tan: token('accent-tan'),
        severity: {
          low: token('severity-low'),
          medium: token('severity-medium'),
          high: token('severity-high'),
          critical: token('severity-critical'),
        },
      },
    },
  },
  plugins: [],
};
