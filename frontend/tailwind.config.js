// File: frontend/tailwind.config.js

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          accent: '#6d28d9',
          hover: '#5b21b6',
          container: '#0f172a',
          canvas: '#fbfbfe',
          border: '#f1f5f9',
          activeBorder: '#ede9fe',
          textPrimary: '#1e293b',
          textMuted: '#64748b',
        },
        primary: {
          DEFAULT: '#6d28d9',
          50: '#f5f3ff',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#6d28d9',
          700: '#5b21b6',
          800: '#4c1d95',
          900: '#2e1065',
        }
      },
      fontFamily: {
        sans: [
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif'
        ],
        urdu: ['"Noto Nastaliq Urdu"', 'serif']
      }
    },
  },
  plugins: [],
}
