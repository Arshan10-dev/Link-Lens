const c = (v) => `rgb(var(--${v}) / <alpha-value>)`;
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { bg: c('bg'), surface: c('surface'), raised: c('raised'), ink: c('ink'), muted: c('muted'), accent: c('accent'), violet: c('violet'), cyan: c('cyan'), ok: c('ok'), warn: c('warn'), danger: c('danger') },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"Hanken Grotesk"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        float: '0 1px 0 rgb(255 255 255 / 0.04) inset, 0 12px 32px -12px rgb(0 0 0 / 0.55), 0 2px 6px rgb(0 0 0 / 0.25)',
        lift: '0 1px 0 rgb(255 255 255 / 0.06) inset, 0 28px 60px -20px rgb(0 0 0 / 0.65), 0 6px 14px rgb(0 0 0 / 0.3)',
      },
    },
  },
  plugins: [],
};
