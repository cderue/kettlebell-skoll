const baseConfig = require('../../tailwind.config');

const skollTheme = {
  'color-scheme': 'dark',
  primary: '#8b5cf6',
  'primary-content': '#ffffff',
  secondary: '#a855f7',
  'secondary-content': '#ffffff',
  accent: '#22c55e',
  'accent-content': '#09090b',
  neutral: '#18181b',
  'neutral-content': '#a1a1aa',
  'base-100': '#09090b',
  'base-200': '#121215',
  'base-300': '#1c1c21',
  'base-content': '#f4f4f5',
  info: '#38bdf8',
  'info-content': '#ffffff',
  success: '#22c55e',
  'success-content': '#09090b',
  warning: '#f59e0b',
  'warning-content': '#09090b',
  error: '#ef4444',
  'error-content': '#ffffff',
  '--rounded-box': '0.75rem',
  '--rounded-btn': '0.75rem',
  '--rounded-badge': '0.5rem',
  '--animation-btn': '0.15s',
  '--animation-input': '0.15s',
  '--btn-focus-scale': '0.98',
};

module.exports = {
  ...baseConfig,
  content: ['./apps/blazor-webassembly/**/*.razor', './apps/blazor-webassembly/**/*.html'],
  daisyui: {
    ...baseConfig.daisyui,
    themes: [{ skoll: skollTheme }, 'dark'],
  },
};