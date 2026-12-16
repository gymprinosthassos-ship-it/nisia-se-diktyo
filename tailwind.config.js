/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"EB Garamond"', 'Literata', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      colors: {
        aegean: {
          50: '#eef4fa',
          100: '#d7e5f2',
          200: '#b0cae6',
          600: '#1c4678',
          700: '#15355c',
          800: '#102A4C',
          900: '#0B1D3A',
          950: '#08162C',
        },
        brass: {
          100: '#f8eed8',
          200: '#efd9ad',
          300: '#e5c17b',
          400: '#d4a853',
          500: '#c8963e',
          600: '#a9792b',
          700: '#855c1f',
        },
        parchment: {
          50: '#fdfcf9',
          100: '#faf7f2',
          200: '#f3ece0',
          300: '#e5dac7',
          400: '#d4c3a7',
        },
        history: {
          50: '#faf7f2',
          100: '#f3ece0',
          500: '#1c4678',
          800: '#102A4C',
          900: '#0B1D3A',
        }
      }
    },
  },
  plugins: [],
}
