/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './apps/blazor-webassembly/**/*.razor',
    './apps/blazor-webassembly/**/*.html',
  ],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      black: '#000',
      white: '#fff',
      brand: {
        50: '#eef4ff',
        100: '#dbe7ff',
        200: '#b8ccff',
        300: '#8aa8ff',
        400: '#5a7dff',
        500: '#2f5bff',
        600: '#1e40ff',
        700: '#1e34c7',
        800: '#1d2c97',
        900: '#0d1b66',
      },
      electric: '#c6f24a',
      'electric-dark': '#a3d130',
      gray: {
        50: '#f9fafb',
        100: '#f3f4f6',
        200: '#e5e7eb',
        300: '#d1d5db',
        400: '#9ca3af',
        500: '#6b7280',
        600: '#4b5563',
        700: '#374151',
        800: '#1f2937',
        900: '#111827',
      },
    },
    fontFamily: {
      sans: "'Inter Tight', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      display: "'Bricolage Grotesque', 'Inter Tight', sans-serif",
      mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    },
    extend: {
      boxShadow: {
        glow: '0 10px 40px -10px rgb(30 64 255 / 0.35)',
        card: '0 1px 0 rgb(255 255 255 / 0.6) inset, 0 12px 32px -16px rgb(15 23 42 / 0.18), 0 4px 12px -4px rgb(15 23 42 / 0.08)',
      },
    },
  },
  plugins: [require('daisyui')],
  daisyui: {
    themes: ['dark'],
    darkTheme: 'dark',
  },
};

