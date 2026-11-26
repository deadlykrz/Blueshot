/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#000000',
        card: '#080808',
        primary: {
          DEFAULT: '#00ffff',
          hover: '#33ffff',
        },
        secondary: '#0a0a0a',
        accent: '#00b3b3',
      },
      boxShadow: {
        'neon': '0 0 15px rgba(0, 255, 255, 0.4)',
        'neon-sm': '0 0 8px rgba(0, 255, 255, 0.25)',
        'glass': 'inset 0 0 0 1px rgba(255, 255, 255, 0.05)',
      },
      animation: {
        'gradient': 'gradient 8s linear infinite',
      },
      keyframes: {
        gradient: {
          '0%, 100%': { 'background-position': '0% 50%' },
          '50%': { 'background-position': '100% 50%' },
        }
      }
    },
  },
  plugins: [],
}
