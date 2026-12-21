/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Newsreader"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        obsidian: '#0D0908',
        charcoal: '#120F0D',
        ivory: '#F5F1EA',
        parchment: '#DDD6CC',
        stonewarm: '#B8AFA3',
        champagne: '#FFD9A0',
      },
    },
  },
  plugins: [],
};
