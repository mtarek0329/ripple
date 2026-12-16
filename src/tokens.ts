// src/tokens.ts — CSS-variable design tokens (60-30-10 rule)
// Light theme by default; dark theme overrides applied via .dark class on <html>

export const lightTheme = {
  // ── 60% warm neutral surfaces ──
  '--color-surface-page': '#FAFAF9',        // page background
  '--color-surface-card': '#FFFFFF',        // card background
  '--color-surface-hover': '#F4F4F2',       // hover surface
  '--color-border': '#E7E5E4',              // borders

  // ── 30% primary blue ──
  '--color-primary': '#2563EB',             // core actions, links
  '--color-primary-hover': '#1D4ED8',
  '--color-primary-light': '#EFF6FF',
  '--color-primary-text': '#1E3A8A',

  // ── 10% accents ──
  '--color-accent-violet': '#6D5BD0',       // analysis views (Heatmap, Students)
  '--color-accent-violet-light': '#F3F0FF',
  '--color-accent-tan': '#F5E6D0',          // locked Spring features (dashed borders)

  // ── Semantic severity scale ──
  '--color-severity-low': '#2E9F6B',
  '--color-severity-medium': '#E0A100',
  '--color-severity-high': '#E8730C',
  '--color-severity-critical': '#D32F2F',

  // ── Semantic UI ──
  '--color-text-primary': '#18181B',
  '--color-text-secondary': '#57534E',
  '--color-text-muted': '#78716C',
  '--color-text-inverse': '#FFFFFF',

  '--color-success': '#2E9F6B',
  '--color-warning': '#E0A100',
  '--color-error': '#D32F2F',
  '--color-info': '#2563EB',

  // ── Shadows ──
  '--shadow-xs': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  '--shadow-sm': '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
  '--shadow-md': '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  '--shadow-lg': '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',

  // ── Radii ──
  '--radius-sm': '6px',
  '--radius-md': '8px',
  '--radius-lg': '12px',                    // cards
  '--radius-xl': '16px',

  // ── Spacing (8px grid) ──
  '--space-1': '4px',
  '--space-2': '8px',
  '--space-3': '12px',
  '--space-4': '16px',
  '--space-6': '24px',
  '--space-8': '32px',
  '--space-12': '48px',
  '--space-16': '64px',

  // ── Type scale ──
  '--type-xs': '0.75rem',
  '--type-sm': '0.875rem',
  '--type-base': '1rem',
  '--type-lg': '1.125rem',
  '--type-xl': '1.25rem',
  '--type-2xl': '1.5rem',
  '--type-3xl': '1.875rem',

  // ── Transitions ──
  '--transition-fast': '150ms ease-out',
  '--transition-base': '200ms ease-out',
  '--transition-slow': '250ms ease-out',

  // ── Z-index ──
  '--z-dropdown': '1000',
  '--z-sticky': '1100',
  '--z-drawer': '1200',
  '--z-modal': '1300',
  '--z-tooltip': '1400',
}

export const darkTheme = {
  '--color-surface-page': '#18181B',
  '--color-surface-card': '#27272A',
  '--color-surface-hover': '#3F3F46',
  '--color-border': '#525252',

  '--color-primary': '#3B82F6',
  '--color-primary-hover': '#60A5FA',
  '--color-primary-light': '#1E1B4B',
  '--color-primary-text': '#BFDBFE',

  '--color-accent-violet': '#8B5CF6',
  '--color-accent-violet-light': '#4C1D95',
  '--color-accent-tan': '#7C3AED',

  '--color-severity-low': '#4ADE80',
  '--color-severity-medium': '#FBBF24',
  '--color-severity-high': '#FB923C',
  '--color-severity-critical': '#F87171',

  '--color-text-primary': '#FAFAF9',
  '--color-text-secondary': '#A8A29E',
  '--color-text-muted': '#A1A1AA',
  '--color-text-inverse': '#000000',

  '--color-success': '#4ADE80',
  '--color-warning': '#FBBF24',
  '--color-error': '#F87171',
  '--color-info': '#60A5FA',

  '--shadow-xs': '0 0 0 1px rgb(0 0 0 / 0.2)',
  '--shadow-sm': '0 1px 3px 0 rgb(0 0 0 / 0.5)',
  '--shadow-md': '0 4px 6px -1px rgb(0 0 0 / 0.5)',
  '--shadow-lg': '0 20px 25px -5px rgb(0 0 0 / 0.5)',
}