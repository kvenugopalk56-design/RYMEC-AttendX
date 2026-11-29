/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        midnight: '#060B18',
        graphite: '#0E1629',
        electric: '#3B82F6',
        violetAccent: '#8B5CF6',
        cyanAccent: '#06B6D4',
      },
      boxShadow: {
        glass: '0 8px 32px rgba(2, 6, 23, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
        'glass-light': '0 10px 30px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.85)',
        clay: '0 14px 28px -8px rgba(15, 23, 42, 0.38), inset 0 2px 4px rgba(255, 255, 255, 0.16), inset 0 -4px 8px rgba(2, 6, 23, 0.45)',
        'clay-light': '0 12px 24px -6px rgba(59, 130, 246, 0.14), inset 0 2px 6px rgba(255, 255, 255, 0.9), inset 0 -4px 8px rgba(148, 163, 184, 0.22)',
        neu: 'inset 3px 3px 8px rgba(2, 6, 23, 0.55), inset -2px -2px 6px rgba(255, 255, 255, 0.06)',
        'neu-light': 'inset 3px 3px 7px rgba(148, 163, 184, 0.28), inset -3px -3px 7px rgba(255, 255, 255, 0.9)',
      },
    },
  },
  plugins: [],
};
