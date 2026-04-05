/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Semantic color tokens for consistent theming
        primary: {
          50: 'rgb(239 246 255)',
          100: 'rgb(219 234 254)',
          200: 'rgb(191 219 254)',
          300: 'rgb(147 197 253)',
          400: 'rgb(96 165 250)',
          500: 'rgb(59 130 246)',
          600: 'rgb(37 99 235)',
          700: 'rgb(29 78 216)',
          800: 'rgb(30 64 175)',
          900: 'rgb(30 58 138)',
          950: 'rgb(23 37 84)',
        },
        // Surface colors for cards, panels, etc.
        surface: {
          DEFAULT: 'var(--surface)',
          strong: 'var(--surface-strong)',
          soft: 'var(--surface-soft)',
        },
        // Text colors
        text: {
          primary: 'var(--text)',
          secondary: 'var(--muted)',
        },
        // Background colors
        bg: {
          primary: 'var(--bg)',
          secondary: 'var(--surface)',
        },
        // Border colors
        border: 'var(--border)',
        // Accent colors
        accent: {
          DEFAULT: 'var(--accent)',
          soft: 'var(--accent-soft)',
        },
        // Status colors
        success: 'var(--success)',
        danger: 'var(--danger)',
        warning: 'rgb(251 191 36)',
        info: 'rgb(147 197 253)',
      },
      boxShadow: {
        'professional': 'var(--shadow-sm)',
        'professional-lg': 'var(--shadow-md)',
      },
      borderRadius: {
        'card': '24px',
        'panel': '20px',
        'input': '16px',
      },
      backdropBlur: {
        'surface': '18px',
      },
    },
  },
  plugins: [],
}
